// Talks to OBS through its built-in WebSocket server and forwards events to the overlay page.
// Chat windows ping every 20 seconds, which also keeps this worker alive.

chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }); // keep the password away from web pages

let connection = null; // promise of an identified socket
let failure = null;    // { at, message }
let nextId = 0;
const waiting = new Map();

const sha = async text => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
};

function connect() {
  if (connection) return connection;
  if (failure && Date.now() - failure.at < 3000) return Promise.reject(new Error(failure.message));

  const attempt = (async () => {
    const { port = 4455, password = '' } = await chrome.storage.local.get(['port', 'password']);
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}`);
      const timer = setTimeout(() => ws.close(), 5000);
      ws.onmessage = async ({ data }) => {
        const { op, d } = JSON.parse(data);
        if (op === 0) {
          const hello = { rpcVersion: 1, eventSubscriptions: 0 };
          if (d.authentication) {
            const { salt, challenge } = d.authentication;
            hello.authentication = await sha(await sha(password + salt) + challenge);
          }
          ws.send(JSON.stringify({ op: 1, d: hello }));
        } else if (op === 2) {
          clearTimeout(timer);
          failure = null;
          resolve(ws);
        } else if (op === 7) {
          const { result, comment } = d.requestStatus;
          const call = waiting.get(d.requestId);
          waiting.delete(d.requestId);
          result ? call?.resolve() : call?.reject(new Error(comment || 'OBS refused the message'));
        }
      };
      ws.onclose = ({ code }) => {
        clearTimeout(timer);
        if (connection === attempt) connection = null;
        const message = code === 4009 ? 'Wrong OBS password' : 'Not connected to OBS';
        failure = { at: Date.now(), message };
        for (const call of waiting.values()) call.reject(new Error(message));
        waiting.clear();
        reject(new Error(message));
      };
    });
  })();
  connection = attempt;
  return attempt;
}

async function send(event) {
  const ws = await connect();
  const requestId = String(++nextId);
  await new Promise((resolve, reject) => {
    waiting.set(requestId, { resolve, reject });
    ws.send(JSON.stringify({ op: 6, d: {
      requestId,
      requestType: 'CallVendorRequest',
      requestData: {
        vendorName: 'obs-browser',
        requestType: 'emit_event',
        // OBS drops lists of plain strings, so the event travels as one JSON string
        requestData: { event_name: 'livechat', event_data: { json: JSON.stringify(event) } },
      },
    } }));
  });
}

/* ---------- test without going live ---------- */
const TEST = [
  { name: '@sara.codes', text: 'سلام، خسته نباشید 👋' },
  { name: '@OliverGrant', text: 'Hello from Berlin! First time catching you live 🎉' },
  { name: '@nima_dev', text: 'برای شروع React بهتره یا Vue؟' },
  { name: '@pouya.builds', text: 'به نظرتون با وجود هوش مصنوعی هنوز ارزش داره برنامه‌نویسی رو از صفر یاد بگیریم؟ من تازه شروع کردم و راستش یکم نگرانم که تا چند سال دیگه بازار کار برای جونیورها خیلی سخت‌تر بشه' },
  { name: '@roya.design', text: 'ممنون بابت ویدیوهات، خیلی کمکم کرد ☕', amount: '€10.00' },
  { name: '@kaveh_h', text: 'دمت گرم 🔥🔥🔥' },
].map((msg, i) => ({ ...msg, id: `test-${i}` }));

let testing = false;
async function playTest() {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  try {
    for (const msg of TEST) { await send({ type: 'add', msg }); await wait(1300); }
    for (const [i, ms] of [[2, 5500], [3, 8000], [4, 5500]]) { await send({ type: 'feature', msg: TEST[i] }); await wait(ms); }
    await send({ type: 'clear' });
    await wait(1500);
    for (const { id } of TEST) await send({ type: 'remove', id });
  } finally { testing = false; }
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === 'reconnect') { // settings changed
    const old = connection;
    connection = failure = null;
    old?.then(ws => ws.close(), () => {});
  }
  if (msg.type === 'test') { // keeps playing after the popup closes
    connect().then(() => {
      if (!testing) { testing = true; playTest().catch(() => {}); }
      reply({ ok: true });
    }, e => reply({ ok: false, error: e.message }));
    return true;
  }
  const work = msg.type === 'ping' || msg.type === 'reconnect' ? connect() : send(msg);
  work.then(() => reply({ ok: true }), e => reply({ ok: false, error: e.message }));
  return true;
});
