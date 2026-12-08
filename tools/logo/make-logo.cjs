// Makes the demo's "Xpert CRM" logo files from the ClaimXperts logo, with nothing but Node and the Chrome already
// on this computer.
//
//   node tools/logo/make-logo.cjs
//
// It reads tools/raw/logo/claimxperts-logo.png (not committed), opens tools/logo/logo.html in a hidden Chrome window,
// which cuts the X and the letters "pert" out of that picture, draws "CRM" beside them and hands back the finished
// pictures. They are written to img/. Nothing is sent anywhere but 127.0.0.1.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, '..', '..');
const src = path.join(root, 'tools', 'raw', 'logo');
const PORT = 5195, DEBUG = 9335;
const MODE = process.env.MODE || 'make';
const OUT = process.env.OUT ? path.resolve(process.env.OUT) : path.join(root, 'img');
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const types = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.js': 'text/javascript' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}/`);
  if (req.method === 'POST' && url.pathname === '/save') {
    const name = (url.searchParams.get('name') || '').replace(/[^a-z0-9.-]/gi, ''); const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name), Buffer.concat(chunks)); console.log('wrote', path.join(OUT, name), Buffer.concat(chunks).length, 'bytes'); res.writeHead(200); res.end('ok'); });
    return;
  }
  const file = path.basename(decodeURIComponent(url.pathname));
  const full = file === 'logo.html' ? path.join(__dirname, 'logo.html') : path.join(src, file);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(full).pipe(res);
});

(async () => {
  if (!CHROME) throw new Error('Chrome was not found. Set CHROME to its path.');
  if (!fs.existsSync(path.join(src, 'claimxperts-logo.png'))) throw new Error('Put the ClaimXperts logo at tools/raw/logo/claimxperts-logo.png first.');
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const profile = path.join(root, 'tools', 'raw', 'logo', 'chrome-profile');
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  let ws;
  try {
    let info; for (let i = 0; i < 60; i++) { try { info = await (await fetch(`http://127.0.0.1:${DEBUG}/json/version`)).json(); break; } catch { await sleep(250); } }
    if (!info) throw new Error('Chrome did not start');
    ws = new WebSocket(info.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let nextId = 0; const waiting = new Map(), loads = [];
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.reject(new Error(m.error.message)); else w.resolve(m.result); } else if (m.method === 'Page.loadEventFired') loads.splice(0).forEach((f) => f()); };
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++nextId; waiting.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Page.enable', {}, sessionId); await send('Runtime.enable', {}, sessionId);
    const loaded = new Promise((r) => loads.push(r));
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/logo.html` }, sessionId); await loaded;
    const r = await send('Runtime.evaluate', { expression: `run(${JSON.stringify(MODE)})`, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error('in page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    console.log(typeof r.result.value === 'string' ? r.result.value : JSON.stringify(r.result.value, null, 1));
    try { await send('Browser.close'); } catch {}
  } finally { chrome.kill(); server.close(); }
})().catch((e) => { console.error('FAILED:', e.message); process.exitCode = 1; });
