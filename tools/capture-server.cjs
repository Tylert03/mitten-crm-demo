// Receives the screens captured from the CRM running on this computer and saves them under tools/raw/.
//
//   node tools/capture-server.cjs
//
// Then, in the browser tab that shows the local CRM, run:
//   await (await fetch('http://localhost:5192/snippet.js')).text().then(eval); await capture('dashboard')
// See tools/README.md for the list of screens. Nothing here talks to the live CRM or to the internet.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const raw = path.join(__dirname, 'raw');
fs.mkdirSync(raw, { recursive: true });
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  if (req.method === 'GET' && url.pathname === '/snippet.js') {
    res.writeHead(200, { ...cors, 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
    return res.end(fs.readFileSync(path.join(__dirname, 'capture-snippet.js')));
  }
  if (req.method === 'POST' && url.pathname === '/save') {
    const name = (url.searchParams.get('name') || '').replace(/[^a-z0-9._-]/gi, '');
    if (!name) { res.writeHead(400, cors); return res.end('name?'); }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      fs.writeFileSync(path.join(raw, name), body);
      console.log(`saved ${name} · ${body.length} bytes`);
      res.writeHead(200, cors); res.end(String(body.length));
    });
    return;
  }
  res.writeHead(404, cors); res.end();
}).listen(5192, '127.0.0.1', () => console.log('capture receiver on http://localhost:5192'));
