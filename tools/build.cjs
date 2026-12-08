// Turns the screens saved under tools/raw/ into the demo's pages at the top of this repository.
//
//   node tools/build.cjs
//
// It keeps each screen's markup exactly as the CRM drew it, points the links that the demo carries at each other,
// marks every other link as a locked feature (demo.js explains it), gives the screens the demo's own name, logo and
// colour (Xpert CRM, blue), and refuses to write a page that still holds anything from the computer it was captured
// on or the name of the company whose CRM it was captured from.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const raw = path.join(__dirname, 'raw');
const SITE = 'https://tylert03.github.io/xpert-crm-demo/';

// raw screen -> page file, tab title, which tour step it belongs to
const PAGES = [
  ['dashboard', 'index.html', 'Dashboard', 1],
  ['jobs', 'jobs.html', 'Job Pipeline', 2],
  ['job', 'job.html', 'A Job File', 3],
  ['job-activity', 'job-activity.html', 'Job Activity', 3],
  ['job-worksheet', 'job-worksheet.html', 'Contract Worksheet', 3],
  ['production', 'production.html', 'Production Board', 4],
  ['production-calendar', 'production-calendar.html', 'Roof Calendar', 4],
];

// ---- the demo's name ----
// The screens are captured from a working CRM. The demo shows them as a made-up contractor, Xpert Roofing, running
// "Xpert CRM": every spelling of the real company's name is swapped, in the wording and in the style names alike.
const REAL = ['Mit', 'ten'].join('');
const rename = (s) => s
  .replace(new RegExp(REAL + ' Roofing (?:&amp;|&|and) Restoration(?: LLC)?', 'g'), 'Xpert Roofing')
  .replace(new RegExp(REAL, 'g'), 'Xpert').replace(new RegExp(REAL.toUpperCase(), 'g'), 'XPERT').replace(new RegExp(REAL.toLowerCase(), 'g'), 'xpert');
const LOGO = '<img class="demo-logo" src="img/xpert-crm-logo-dark.png" alt="Xpert CRM" width="1045" height="260">';
const LOGO_FRAME = new RegExp('<span class="' + REAL.toLowerCase() + '-logo-frame">[\\s\\S]*?</span>', 'g');

// ---- the demo's colour ----
// The captured CRM is black and gold. Every gold-family colour (the gold itself, its dark and cream shades) becomes
// the same shade of the logo's blue. Vivid yellows and ambers are stage and warning colours: they stay as they are.
const HUE = 208;
const blue = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return null;
  const l = (mx + mn) / 510, s = d / 255 / (1 - Math.abs(2 * l - 1));
  const h = ((mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  if (h < 36 || h > 56 || s < 0.2 || (d / mx >= 0.9 && mx >= 200)) return null;
  const s2 = d > 60 ? Math.min(1, s * 1.35) : s, c = (1 - Math.abs(2 * l - 1)) * s2, x = c * (1 - Math.abs(((HUE / 60) % 2) - 1)), m = l - c / 2;
  return [m, m + x, m + c].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)); // a hue between 180 and 240: red lowest, blue highest
};
const hex2 = (v) => v.toString(16).padStart(2, '0');
const recolor = (s) => s
  .replace(/#([0-9a-fA-F]{6})(?![0-9a-fA-F])/g, (all, h) => { const to = blue(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)); return to ? '#' + to.map(hex2).join('') : all; })
  .replace(/(rgba?\(\s*)(\d+)([\s,]+)(\d+)([\s,]+)(\d+)/g, (all, open, r, a, g, b2, b) => { const to = blue(+r, +g, +b); return to ? open + to[0] + a + to[1] + b2 + to[2] : all; });
// In a page, only colours inside style rules and drawing attributes are touched, never the wording.
const recolorPage = (html) => html
  .replace(/((?:style|fill|stroke|stop-color|color)=")([^"]*)(")/g, (all, a, v, z) => a + recolor(v) + z)
  .replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (all, a, v, z) => a + recolor(v) + z);

// The sample job the demo opens is the one the job screens were captured from.
const show = (fs.readFileSync(path.join(raw, 'dashboard.html'), 'utf8').match(/href="\/jobs\/([0-9a-f-]{36})[^"]*"[^>]*>(?:<[^>]*>)*OK-412:/) || [])[1];
if (!show) throw new Error('Could not find the sample job (OK-412) on the dashboard capture.');

const link = (href) => {
  href = href.replace(/&amp;/g, '&');
  if (href === '/workspace/dashboard') return ['index.html'];
  if (href === '/jobs' || href.startsWith('/jobs?')) return ['jobs.html'];
  if (href.startsWith('/workspace/production')) return [/calendar/.test(href) ? 'production-calendar.html' : 'production.html'];
  if (href.startsWith('/jobs/' + show)) return [/#activity|tab=activity/.test(href) ? 'job-activity.html' : /tab=work-order/.test(href) ? 'job-worksheet.html' : 'job.html'];
  if (href.startsWith('/jobs/')) return ['#', 'other-job'];
  if (href.startsWith('/api/portal-links') || href.startsWith('sms:') || href.startsWith('mailto:')) return ['#', 'portal'];
  if (href.startsWith('tel:')) return ['#', 'call'];
  const area = (href.match(/^\/workspace\/([a-z-]+)/) || [])[1];
  return ['#', area || 'more'];
};

const head = (title, file) => `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Xpert CRM demo</title>
<meta name="description" content="Xpert CRM: the job board a roofing company built for itself. Real screens, sample data. Look around, then ask for a walkthrough.">
<meta property="og:title" content="Xpert CRM demo">
<meta property="og:description" content="The job board a roofing company built for itself. Real screens, sample data.">
<meta property="og:image" content="${SITE}preview.jpg">
<meta property="og:url" content="${SITE}${file === 'index.html' ? '' : file}">
<meta name="theme-color" content="#111111">
<link rel="icon" type="image/png" href="img/favicon.png"><link rel="apple-touch-icon" href="img/apple-touch-icon.png">
<link rel="stylesheet" href="css/crm.css"><link rel="stylesheet" href="css/demo.css">
<script src="demo.js" defer></script>
</head>`;

// Nothing from the computer the screens were captured on may reach a page: its address, its sign-in name, or any
// email address other than the made-up ones. Nor may the real company's name, in any spelling.
const FORBIDDEN = [new RegExp(REAL, 'i'), /localhost/i, /127\.0\.0\.1/, /Seedy/, /sites\.test/, /\/api\//, /[\w.+-]+@(?!example\.(?:com|test)\b)[\w-]+(?:\.[\w-]+)+/];

for (const [name, file, title, step] of PAGES) {
  let html = fs.readFileSync(path.join(raw, name + '.html'), 'utf8');
  html = html.replace(/<head>[\s\S]*?<\/head>/, '<head></head>');
  html = html.replace(/<html ([^>]*)>/, `<html $1 data-demo-page="${name}" data-demo-step="${step}">`);
  // the person signed in
  html = html.replace('<span class="nav-user-avatar">S</span><span class="nav-user-name">Seedy</span>', '<span class="nav-user-avatar">A</span><span class="nav-user-name">Alex Morgan</span>');
  html = html.replace(/Welcome back, (<!-- -->)?Seedy/g, 'Welcome back, Alex').replace(/Seedy/g, 'Alex Morgan');
  // the logo in the top bar
  if (html.search(LOGO_FRAME) < 0) throw new Error(file + ': the logo in the top bar was not found');
  html = html.replace(LOGO_FRAME, LOGO);
  // links
  html = html.replace(/<a ([^>]*?)href="([^"]*)"/g, (all, before, href) => {
    // Nothing in the demo leaves the demo.
    if (/^(https?:)?\/\//.test(href) && !/localhost/.test(href)) return `<a ${before}href="#" data-demo="${/eagleview/.test(href) ? 'measurements' : 'more'}"`;
    const [to, locked] = link(href);
    return `<a ${before}href="${to}"${locked ? ` data-demo="${locked}"` : ''}`;
  });
  // anything else that names the computer, or a real mailbox in the wording of a form
  html = html.replace(/https?:\/\/localhost:\d+/g, 'https://crm.example.com').replace(/ \([\w.+-]+@(?!example\.)[\w.-]+\)/g, '').replace(/ target="_blank"/g, '');
  // the demo's name and colour, then its own head
  html = recolorPage(rename(html));
  for (const bad of FORBIDDEN) { const m = html.match(bad); if (m) throw new Error(`${file}: still contains "${m[0]}" near "${html.slice(Math.max(0, m.index - 60), m.index + 60)}"`); }
  html = html.replace('<head></head>', head(title, file));
  fs.writeFileSync(path.join(root, file), html);
  console.log(`${file} · ${html.length} bytes`);
}

fs.mkdirSync(path.join(root, 'css'), { recursive: true });
// The CRM's own style rules, less the December decorations (they only draw on the staff CRM).
let css = fs.readFileSync(path.join(raw, 'crm.css'), 'utf8').split('\n').filter((rule) => !/data-holiday|holiday-/.test(rule)).join('\n');
css = recolor(rename(css.replace(/url\((["']?)\/(?!\/)/g, 'url($1../img/')));
for (const bad of FORBIDDEN.slice(0, 5)) { const m = css.match(bad); if (m) throw new Error(`crm.css still contains "${m[0]}" near "${css.slice(Math.max(0, m.index - 60), m.index + 60)}"`); }
fs.writeFileSync(path.join(root, 'css/crm.css'), css);
// The logo and icons in img/ are made by tools/logo/make-logo.cjs.
for (const f of ['xpert-crm-logo-dark.png', 'xpert-crm-logo.png', 'favicon.png', 'apple-touch-icon.png']) if (!fs.existsSync(path.join(root, 'img', f))) throw new Error('img/' + f + ' is missing: run node tools/logo/make-logo.cjs');
const missing = [...new Set([...css.matchAll(/url\((["']?)\.\.\/img\/([^)"']+)/g)].map((m) => m[2]))].filter((f) => !fs.existsSync(path.join(root, 'img', f)));
if (missing.length) console.log('note: the styles name pictures the demo does not carry: ' + missing.join(', '));
console.log(`css/crm.css · ${css.length} bytes · sample job ${show}`);
