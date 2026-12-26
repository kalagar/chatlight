// Runs in the YouTube live chat window. Sends new messages to OBS and lets you click one to feature it.

const MESSAGE = 'yt-live-chat-text-message-renderer, yt-live-chat-paid-message-renderer';
const seen = new Set();
let pending = [];
let live = null; // { id, name } of the message that is big on stream
let error = '';

function read(el) {
  const emoji = [];
  let text = '';
  (function walk(node) {
    for (const n of node?.childNodes ?? []) {
      if (n.nodeType === Node.TEXT_NODE) text += n.data.replace(/[\uE000-\uF8FF]/g, '');
      else if (n.tagName !== 'IMG') walk(n);
      else if (n.classList.contains('small-emoji') || !n.src.startsWith('https:')) text += n.alt;
      else text += String.fromCharCode(0xE000 + emoji.push(n.src.replace(/=w\d+-h\d+-/, '=w96-h96-')) - 1); // channel emoji: a placeholder letter per image
    }
  })(el.querySelector('#message'));

  const pick = s => el.querySelector(s)?.textContent.trim();
  const photo = el.querySelector('#author-photo img')?.src ?? '';
  return {
    id: el.id,
    name: pick('#author-name') || '?',
    text: text.trim() || '💛', // Super Chats can come without text
    amount: pick('#purchase-amount') || undefined,
    photo: photo.startsWith('https:') ? photo.replace(/=s\d+-/, '=s176-') : undefined,
    emoji,
  };
}

async function send(event) {
  let result;
  try { result = await chrome.runtime.sendMessage(event); }
  catch { result = { ok: false, error: 'Extension was updated. Reload this window' }; }
  error = result.ok ? '' : result.error;
  draw();
  return result.ok;
}

/* ---------- new and deleted messages ---------- */
function flush() {
  const fresh = pending.filter(el => el.isConnected && el.id && !seen.has(el.id) && !el.hasAttribute('is-deleted'));
  pending = [];
  fresh.forEach(el => seen.add(el.id));
  // only the newest fit on screen; this also skips the old history when the window opens
  for (const el of fresh.slice(-8)) send({ type: 'add', msg: read(el) });
}

function remove(id) {
  if (!seen.has(id)) return;
  if (live?.id === id) live = null;
  send({ type: 'remove', id });
}

const find = n => n.nodeType !== Node.ELEMENT_NODE ? [] : n.matches(MESSAGE) ? [n] : [...n.querySelectorAll(MESSAGE)];

new MutationObserver(changes => {
  for (const c of changes) {
    if (c.type === 'attributes') {
      if (c.target.matches(MESSAGE) && c.target.hasAttribute('is-deleted')) remove(c.target.id);
      continue;
    }
    for (const n of c.addedNodes) {
      const found = find(n);
      if (found.length && !pending.length) setTimeout(flush, 250); // YouTube fills in the id and photo a moment later
      pending.push(...found);
    }
    // YouTube trims old messages from the top of the list; one that vanishes from the middle was deleted
    if (c.previousSibling) for (const n of c.removedNodes) if (n.nodeType === Node.ELEMENT_NODE && n.matches(MESSAGE)) remove(n.id);
  }
}).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['is-deleted'] });

/* ---------- click to feature ---------- */
async function clear() {
  if (await send({ type: 'clear' })) { live = null; draw(); }
}

document.addEventListener('click', async e => {
  const el = e.target.closest?.(MESSAGE);
  if (!el || e.target.closest('#menu, a, button')) return; // the ⋮ menu and links keep working
  e.preventDefault();
  e.stopImmediatePropagation();
  if (live?.id === el.id) return clear();
  const msg = read(el);
  if (await send({ type: 'feature', msg })) { live = { id: msg.id, name: msg.name }; draw(); }
}, true);

/* ---------- status line ---------- */
const style = document.createElement('style');
style.textContent = `
  :is(${MESSAGE}) { cursor: pointer; }
  :is(${MESSAGE})[data-on-stream] { outline: 2px solid #3ea6ff; outline-offset: -2px; border-radius: 8px; }`;
const host = document.createElement('div');
host.style.cssText = 'position:fixed;left:50%;top:56px;translate:-50% 0;z-index:9999';
const bar = host.attachShadow({ mode: 'closed' });
bar.innerHTML = `<style>
  div { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 99px; white-space: nowrap;
        font: 500 12px Roboto, sans-serif; color: #fff; background: #212121; box-shadow: 0 2px 10px #0006; }
  i { width: 8px; height: 8px; border-radius: 50%; background: #2ba640; }
  .bad i { background: #ff4e45; }
  button { font: inherit; color: #0f0f0f; background: #fff; border: 0; border-radius: 99px; padding: 4px 10px; cursor: pointer; }
</style><div role="status"><i></i><span></span><button hidden>Clear</button></div>`;
bar.querySelector('button').onclick = clear;

function draw() {
  bar.querySelector('div').className = error ? 'bad' : '';
  bar.querySelector('span').textContent = error || (live ? `On stream: ${live.name}` : 'OBS connected');
  bar.querySelector('button').hidden = !live;
  document.querySelectorAll('[data-on-stream]').forEach(el => el.removeAttribute('data-on-stream'));
  if (live) document.getElementById(live.id)?.setAttribute('data-on-stream', '');
}

document.documentElement.append(style, host);
send({ type: 'clear' }); // a reloaded window must not leave an old message stuck on stream
pending.push(...find(document.documentElement)); // messages that loaded before this script
setTimeout(flush, 250);
setInterval(() => send({ type: 'ping' }), 20000);
