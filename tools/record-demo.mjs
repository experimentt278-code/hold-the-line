// Records the running game from headless Chrome via the DevTools screencast protocol.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const URL_ = process.env.PAGE_URL || 'http://127.0.0.1:4173/';
const OUT = process.env.OUT_DIR || '/tmp/frames';
const STOP_ON_PHASE = process.env.STOP_ON_PHASE || '';
const MAX_SECONDS = Number(process.env.SECONDS || 45);
const TAIL = Number(process.env.TAIL || 0);
const marks = [];
mkdirSync(OUT, { recursive: true });

const chrome = spawn('google-chrome', [
  '--headless=new', '--remote-debugging-port=9222', '--no-sandbox', '--disable-dev-shm-usage',
  '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', ...(process.env.MUTE === '0' ? [] : ['--mute-audio']), '--force-device-scale-factor=1',
  '--window-size=1280,720', '--user-data-dir=/tmp/chrome-capture', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
chrome.stderr.on('data', () => {});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(path) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch('http://127.0.0.1:9222' + path);
      if (r.ok) return await r.json();
    } catch {}
    await sleep(250);
  }
  throw new Error('chrome devtools not reachable at ' + path);
}

const ver = await getJson('/json/version');
let tab = null;
for (let i = 0; i < 20 && !tab; i++) {
  try { const r = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(URL_), { method: 'PUT' }); if (r.ok) tab = await r.json(); }
  catch {}
  if (!tab) await sleep(250);
}
if (!tab) throw new Error('could not open a tab via /json/new');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });

const frames = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); return; }
  if (msg.method === 'Page.screencastFrame') {
    const { data, metadata, sessionId } = msg.params;
    const name = `f${String(frames.length).padStart(5, '0')}.jpg`;
    writeFileSync(`${OUT}/${name}`, Buffer.from(data, 'base64'));
    frames.push({ name, ts: metadata.timestamp, w: metadata.deviceWidth, h: metadata.deviceHeight });
    if (frames.length === 1) writeFileSync(`${OUT}/first-frame-wall.txt`, String(Date.now()));
    if (frames.length % 200 === 0) writeFileSync(`${OUT}/frames.json`, JSON.stringify({ url: URL_, seconds: MAX_SECONDS, chrome: 'partial', frames }, null, 0));
    ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId } }));
  }
});

await new Promise((r) => ws.addEventListener('open', r));
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL_ });
await sleep(1500);
// Optional: press a key to leave attract mode. Off by default so the bot plays.
if (process.env.START_KEY === '1') {
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
}
await sleep(300);
await send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });
// Stop at the screen the page reports, not at a guessed second: demo mode restarts itself, so the
// results screen is the only honest end of a run.
const t0 = Date.now();
const deadline = t0 + MAX_SECONDS * 1000;
while (Date.now() < deadline) {
  await sleep(400);
  if (!STOP_ON_PHASE) continue;
  const res = await send('Runtime.evaluate', { expression: "document.body.dataset.runEnded ? 'run-ended' : (document.body.dataset.game || document.body.dataset.phase || '')", returnByValue: true });
  const phase = res?.result?.value;
  const st = await send('Runtime.evaluate', { expression: "document.body.dataset.stage || ''", returnByValue: true });
  const stage = st?.result?.value ?? '';
  const tNow = Number(((Date.now() - t0) / 1000).toFixed(2));
  if (marks[marks.length - 1]?.stage !== stage || marks[marks.length - 1]?.phase !== phase) marks.push({ t: tNow, phase, stage });
  if (phase === STOP_ON_PHASE) { if (TAIL > 0) await sleep(TAIL * 1000); break; }
}
await send('Page.stopScreencast');
ws.close();
chrome.kill('SIGKILL');
writeFileSync(`${OUT}/frames.json`, JSON.stringify({ url: URL_, seconds: MAX_SECONDS, chrome: ver.Browser, marks, frames }, null, 0));
const span = frames.length ? frames[frames.length - 1].ts - frames[0].ts : 0;
console.log(`captured ${frames.length} frames over ${span.toFixed(1)}s -> ${(frames.length / Math.max(span, 1)).toFixed(1)} fps`);
