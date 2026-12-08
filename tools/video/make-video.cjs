// Makes the walkthrough video of the demo, with nothing but Node and the Chrome already on this computer.
//
//   node tools/video/make-video.cjs
//
// 1. Serves the demo from this folder's repository on http://127.0.0.1:5194.
// 2. Opens a hidden Chrome window (its own empty profile), drives the demo like a visitor and saves the frames.
// 3. Plays the frames back on a canvas with the pointer, the captions and the opening and closing cards drawn on
//    top, while Chrome's own recorder writes the video to tools/raw/video/walkthrough.mp4.
// Nothing is sent anywhere but 127.0.0.1.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, '..', '..');
const work = path.join(root, 'tools', 'raw', 'video');
const framesDir = path.join(work, 'frames');
const ENCODE_ONLY = process.env.ENCODE_ONLY === '1'; // record again from the frames already saved
if (!ENCODE_ONLY) fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });
const PORT = 5194, DEBUG = 9334, FPS = 30, W = 1440, H = 810, SCALE = 4 / 3, BAND = 92;
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- the words on screen ----------
const CAPTIONS = [
  ['Dashboard', 'Every job and every dollar on one screen.'],
  ['Dashboard', 'Who owes you, what is on the roof this week, what needs you today.'],
  ['Job Pipeline', 'Lead to closed. Every card has an owner and a next step.'],
  ['The Job File', 'Status, the homeowner’s portal and the money at the top of every job.'],
  ['The Job File', 'Paid, balance due and profit after costs. No spreadsheet.'],
  ['The Job File', 'Trades, roof measurements, messages and activity, all on the job.'],
  ['Activity', 'Every check, signature and crew update, time-stamped.'],
  ['Contract Worksheet', 'Line by line. The total is the job’s value.'],
  ['Production', 'One job, every trade, with the forecast for each roof day.'],
  ['Roof Calendar', 'Crews, dates and weather flags for the week.'],
  ['And there is more', 'Ask Xpert, door knocking, photos, payments, reports. We show those live.'],
];

// ---------- the local server: the demo, the frames, and where the finished video lands ----------
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };
let saved = null;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, BASE);
  if (req.method === 'POST' && url.pathname === '/__video/save') {
    const name = (url.searchParams.get('name') || 'walkthrough.mp4').replace(/[^a-z0-9.-]/gi, ''); const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => { fs.writeFileSync(path.join(work, name), Buffer.concat(chunks)); saved = name; res.writeHead(200); res.end('ok'); });
    return;
  }
  let file = decodeURIComponent(url.pathname);
  const full = file.startsWith('/__video/') ? (file === '/__video/encode.html' ? path.join(__dirname, 'encode.html') : path.join(work, file.slice(9))) : path.join(root, file.endsWith('/') ? file + 'index.html' : file);
  if ((!full.startsWith(root)) || file.startsWith('/.git') || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(full).pipe(res);
});

// ---------- talking to Chrome ----------
let ws, nextId = 0; const waiting = new Map(), listeners = [];
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++nextId; waiting.set(id, { resolve, reject, method }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const once = (method, sessionId, ms = 20000) => new Promise((resolve, reject) => { const t = setTimeout(() => reject(new Error('timed out waiting for ' + method)), ms); listeners.push({ method, sessionId, done: (p) => { clearTimeout(t); resolve(p); } }); });
async function connect() {
  let info; for (let i = 0; i < 60; i++) { try { info = await (await fetch(`http://127.0.0.1:${DEBUG}/json/version`)).json(); break; } catch { await sleep(250); } }
  if (!info) throw new Error('Chrome did not start');
  ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.reject(new Error(w.method + ': ' + m.error.message)); else w.resolve(m.result); return; }
    for (let i = listeners.length - 1; i >= 0; i--) if (listeners[i].method === m.method && (!listeners[i].sessionId || listeners[i].sessionId === m.sessionId)) listeners.splice(i, 1)[0].done(m.params);
  };
  return info.Browser;
}
async function tab(width, height, scale) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId); await send('Runtime.enable', {}, sessionId);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }, sessionId);
  return sessionId;
}

// What runs inside every demo page before it draws: no welcome card, no tour bar (the video has its own captions).
const IN_PAGE = `
try { sessionStorage.setItem('xpert-demo-welcome', '1'); } catch {}
addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{scroll-behavior:auto!important}:root{--demo-bar:${BAND}px!important}.demo-bar,.demo-toast,.demo-open-tag{display:none!important}.job-card.demo-open-job{outline:none!important}*{caret-color:transparent!important}'; document.head.append(s); });
window.__v = {
  el(sel, text) { const all = [...document.querySelectorAll(sel)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }); const hits = text ? all.filter((e) => e.textContent.replace(/\\s+/g, ' ').trim().toLowerCase().startsWith(text.toLowerCase())) : all; return hits.find((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight - ${BAND}; }) || hits[0]; },
  columnTop(sel) { let el = this.el(sel); while (el && el.parentElement && el.getBoundingClientRect().height < 900) el = el.parentElement; return el.getBoundingClientRect().top + scrollY; },
  rect(sel, text) { const el = this.el(sel, text); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, left: r.left, w: r.width, h: r.height }; },
  settle() { return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))); },
  maxY() { return document.documentElement.scrollHeight - innerHeight; },
  scroller(sel) { let el = this.el(sel); while (el && el !== document.body) { el = el.parentElement; const s = getComputedStyle(el); if (el.scrollWidth > el.clientWidth + 20 && /auto|scroll/.test(s.overflowX)) { window.__sx = el; return { max: el.scrollWidth - el.clientWidth, now: el.scrollLeft }; } } return null; },
};`;

(async () => {
  if (!CHROME) throw new Error('Chrome was not found. Set CHROME to its path.');
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${path.join(work, 'chrome-profile')}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
  try {
    console.log('browser:', await connect());
    const film = async () => {
    const S = await tab(W, H, SCALE);
    await send('Page.addScriptToEvaluateOnNewDocument', { source: IN_PAGE }, S);
    const js = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, S); if (r.exceptionDetails) throw new Error('in page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + ' <- ' + expression.slice(0, 120)); return r.result.value; };

    // ---------- the film: one entry per frame ----------
    const images = [], frames = [];
    const now = { img: -1, x: W * 0.62, y: H * 0.55, press: 0, cap: -1, capA: 0, from: -1, mix: 0, card: -1, cardA: 0 };
    const push = () => frames.push([now.img, Math.round(now.x * 10) / 10, Math.round(now.y * 10) / 10, now.press, now.cap, now.capA, now.from, now.mix, now.card, now.cardA]);
    const n = (sec) => Math.max(1, Math.round(sec * FPS));
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const DRY = process.env.DRY === '1';
    const shot = async () => { await js('__v.settle()'); if (DRY) { images.push('dry'); now.img = images.length - 1; return; } const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 }, S); const name = `f${String(images.length).padStart(5, '0')}.jpg`; fs.writeFileSync(path.join(framesDir, name), Buffer.from(data, 'base64')); images.push(name); now.img = images.length - 1; };
    const hold = (sec) => { for (let i = 0; i < n(sec); i++) push(); };
    const caption = (i) => { if (now.cap >= 0) for (let k = 5; k >= 0; k--) { now.capA = k / 6; push(); } now.cap = i; for (let k = 1; k <= 7; k++) { now.capA = k / 7; push(); } };
    const point = async (sel, text, sec = 0.9, dx = 0, dy = 0) => {
      const find = () => js(`__v.rect(${JSON.stringify(sel)}, ${JSON.stringify(text || '')})`);
      let r = await find(); if (!r) throw new Error('not on screen: ' + sel + ' ' + (text || ''));
      if (r.y < 8 || r.y > H - BAND - 30) { await scrollBy(r.y - (H - BAND) * 0.35, 1.0); r = await find(); }
      const x0 = now.x, y0 = now.y, x1 = r.x + dx, y1 = r.y + dy;
      for (let i = 1; i <= n(sec); i++) { const t = ease(i / n(sec)); now.x = x0 + (x1 - x0) * t; now.y = y0 + (y1 - y0) * t; push(); }
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1, y: y1 }, S); await sleep(260); await shot(); push();
    };
    const glide = async (x1, y1, sec = 0.7) => { const x0 = now.x, y0 = now.y; for (let i = 1; i <= n(sec); i++) { const t = ease(i / n(sec)); now.x = x0 + (x1 - x0) * t; now.y = y0 + (y1 - y0) * t; push(); } await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1, y: y1 }, S); await sleep(220); await shot(); push(); };
    const press = async () => { for (let k = 1; k <= 9; k++) { now.press = k / 9; push(); } now.press = 0; };
    const mouse = async () => { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: now.x, y: now.y, button: 'left', clickCount: 1 }, S); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: now.x, y: now.y, button: 'left', clickCount: 1 }, S); };
    const mixIn = async () => { const from = now.img; await shot(); now.from = from; for (let k = 1; k <= 9; k++) { now.mix = k / 9; push(); } now.from = -1; now.mix = 0; };
    const clickThrough = async (expect) => { await press(); const loaded = once('Page.loadEventFired', S); await mouse(); await loaded; await sleep(500); const at = await js('location.pathname'); if (!at.endsWith(expect)) throw new Error(`expected ${expect}, landed on ${at}`); await mixIn(); };
    const clickHere = async () => { await press(); await mouse(); await sleep(450); await mixIn(); };
    const scrollTo = async (y, sec) => { const y0 = await js('scrollY'), y1 = Math.max(0, Math.min(y, await js('__v.maxY()'))); if (Math.abs(y1 - y0) < 2) return; for (let i = 1; i <= n(sec); i++) { await js(`scrollTo(0, ${y0 + (y1 - y0) * ease(i / n(sec))})`); await shot(); push(); } };
    const scrollBy = async (dy, sec) => scrollTo((await js('scrollY')) + dy, sec);
    const reveal = async (sel, text, sec, room = 0.42) => { const r = await js(`__v.rect(${JSON.stringify(sel)}, ${JSON.stringify(text || '')})`); if (!r) throw new Error('not on the page: ' + sel + ' ' + (text || '')); await scrollBy(r.y - (H - BAND) * room, sec); };
    const open = async (file) => { const loaded = once('Page.loadEventFired', S); await send('Page.navigate', { url: BASE + file }, S); await loaded; await sleep(600); };

    // Opening card over the dashboard.
    await open('index.html'); await shot();
    now.card = 0; now.cardA = 1; hold(2.8);
    for (let k = 8; k >= 0; k--) { now.cardA = k / 9; push(); } now.card = -1;

    // Dashboard.
    caption(0); hold(1.0);
    await point('a[aria-label^="Approved"]', '', 1.0); hold(0.5);
    await point('a[aria-label^="Invoiced"]', '', 0.7); hold(0.5);
    await reveal('h2,h3', 'Accounts Receivable', 2.2, 0.3);
    caption(1); hold(2.2);
    await reveal('h2,h3', 'Activity Count', 1.8, 0.2); hold(1.6);
    await scrollTo(0, 0.9);
    await point('.primary-navigation button', 'Jobs', 0.8); hold(0.2);
    await clickThrough('jobs.html');

    // Job Pipeline.
    caption(2); hold(1.6);
    await scrollBy(300, 1.2); hold(0.9);
    await scrollTo((await js(`__v.columnTop('.demo-open-job')`)) - 150, 3.0); hold(1.0);
    await reveal('.demo-open-job', '', 1.3, 0.5); hold(0.3);
    await point('.demo-open-job h3', '', 0.9); hold(0.3);
    await clickThrough('job.html');

    // The job file.
    caption(3); hold(2.4);
    await reveal('strong', '$18,642.50', 1.3, 0.55);
    await point('strong', '$18,642.50', 0.8, 0, 4); hold(0.2);
    caption(4); hold(0.8);
    await point('strong', '$8,238.92', 0.9, 0, 4); hold(1.6);
    await reveal('h2,h3', 'Trades to Be Completed', 1.8, 0.2); hold(0.6);
    caption(5); hold(1.6);
    await reveal('h2,h3', 'Measurements', 1.8, 0.2); hold(1.2);
    await reveal('h2,h3', 'Latest Messages', 1.8, 0.2); hold(1.6);
    await point('[role=tab][id$="-trigger-activity"]', '', 0.9); hold(0.2);
    await clickThrough('job-activity.html');

    // Activity.
    caption(6); hold(0.8);
    await glide(W * 0.56, H * 0.42, 0.7); hold(0.4);
    await scrollBy(560, 2.6); hold(1.2);
    await point('[role=tab][id$="-trigger-work-order"]', '', 0.8); hold(0.2);
    await clickThrough('job-worksheet.html');

    // Contract worksheet.
    caption(7); hold(1.0);
    await point('strong', '$18,642.50', 0.9, 0, 4); hold(1.4);
    await scrollBy(260, 1.4); hold(1.2);
    await scrollTo(0, 0.9);
    await point('.primary-navigation button', 'Production', 0.8); hold(0.2);
    await clickThrough('production.html');

    // Production.
    caption(8); hold(1.0);
    await glide(W * 0.5, H * 0.45, 0.7); hold(0.3);
    await scrollBy(430, 2.2); hold(1.8);
    await scrollTo(0, 0.9);
    await point('button', 'Roof Calendar', 0.8); hold(0.2);
    await clickThrough('production-calendar.html');
    caption(9); hold(1.2);
    await glide(W * 0.45, H * 0.5, 0.7);
    await scrollBy(260, 1.5); hold(2.0);

    // What is held back.
    await point('.ask-xpert-button', '', 0.9); hold(0.2);
    await clickHere();
    caption(10); hold(3.4);

    // Closing card.
    now.card = 1; for (let k = 1; k <= 12; k++) { now.cardA = k / 12; push(); } hold(4.2);

    if (DRY) { console.log('dry run ok:', frames.length, 'frames,', (frames.length / FPS).toFixed(1), 's,', images.length, 'pictures'); return 0; }
    fs.writeFileSync(path.join(work, 'manifest.json'), JSON.stringify({ fps: FPS, width: Math.round(W * SCALE), height: Math.round(H * SCALE), scale: SCALE, band: BAND, captions: CAPTIONS, images, frames }));
    if (process.env.FRAMES_ONLY === '1') { console.log('frames saved:', frames.length, 'frames,', images.length, 'pictures'); return 0; }
    console.log(`${frames.length} frames (${(frames.length / FPS).toFixed(1)} s) from ${images.length} pictures. Recording…`);
    return frames.length;
    };
    // STILLS=1: the two still pictures the site uses, from the demo as it is now. preview.jpg is the picture a shared
    // link shows; video/poster.jpg is what the player shows before it starts (it needs the saved frames).
    if (process.env.STILLS === '1') {
      const ready = async (S, file) => { const loaded = once('Page.loadEventFired', S); await send('Page.navigate', { url: BASE + file }, S); await loaded; await sleep(800); };
      const P = await tab(1200, 630, 1);
      await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { sessionStorage.setItem('xpert-demo-welcome', '1'); } catch {}` }, P);
      await ready(P, 'index.html');
      fs.writeFileSync(path.join(root, 'preview.jpg'), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 }, P)).data, 'base64'));
      const E = await tab(W, H, SCALE);
      await ready(E, '__video/encode.html?still=' + (Number(process.env.POSTER_FRAME) || 170));
      for (let i = 0; i < 60; i++) { const r = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__done || window.__error || null)', returnByValue: true }, E); const v = JSON.parse(r.result.value); if (v && v.error) throw new Error('poster: ' + v.error); if (v) break; await sleep(250); }
      fs.writeFileSync(path.join(root, 'video', 'poster.jpg'), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }, E)).data, 'base64'));
      console.log('stills: preview.jpg, video/poster.jpg');
      return;
    }
    const total = ENCODE_ONLY ?JSON.parse(fs.readFileSync(path.join(work, 'manifest.json'), 'utf8')).frames.length : await film();
    if (!total) return;

    // ---------- the recording ----------
    const E = await tab(W, H, 1);
    await send('Page.navigate', { url: BASE + '__video/encode.html' }, E);
    const started = Date.now();
    for (;;) {
      await sleep(2000);
      const r = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__done || window.__error || null)', returnByValue: true }, E);
      const v = JSON.parse(r.result.value);
      if (v && v.error) throw new Error('recorder: ' + v.error);
      if (v && saved) { console.log('recorded', JSON.stringify(v)); break; }
      if (Date.now() - started > total / FPS * 1000 + 90000) throw new Error('the recording did not finish');
    }
    console.log('video:', path.join(work, saved), fs.statSync(path.join(work, saved)).size, 'bytes');
  } finally {
    try { await send('Browser.close'); } catch {}
    chrome.kill(); server.close();
  }
})().catch((e) => { console.error('FAILED:', e.message); process.exitCode = 1; });
