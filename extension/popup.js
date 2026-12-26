const port = document.querySelector('#port'), password = document.querySelector('#password');
const status = document.querySelector('[role=status]');

async function check(type, done = '✓ Connected to OBS') {
  status.textContent = 'Connecting…';
  const { ok, error } = await chrome.runtime.sendMessage({ type });
  status.textContent = ok ? done : `${error}. Check that OBS is open and its WebSocket server is on.`;
}

document.querySelector('form').onsubmit = async e => {
  e.preventDefault();
  await chrome.storage.local.set({ port: port.valueAsNumber, password: password.value });
  check('reconnect');
};

document.querySelector('#test').onclick = () => check('test', '✓ Playing in OBS for about 30 seconds');

chrome.storage.local.get(['port', 'password']).then(s => {
  port.value = s.port ?? 4455;
  password.value = s.password ?? '';
  check('ping');
});
