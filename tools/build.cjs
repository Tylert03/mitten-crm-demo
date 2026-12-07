// Turns the screens saved under tools/raw/ into the demo's pages at the top of this repository.
//
//   node tools/build.cjs
//
// It keeps each screen's markup exactly as the CRM drew it, points the links that the demo carries at each other,
// marks every other link as a locked feature (demo.js explains it), and refuses to write a page that still holds
// anything from the computer it was captured on.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const raw = path.join(__dirname, 'raw');
const SITE = 'https://tylert03.github.io/mitten-crm-demo/';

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
<title>${title} · Mitten CRM demo</title>
<meta name="description" content="Mitten CRM: the job board a roofing company built for itself. Real screens, sample data. Look around, then ask for a walkthrough.">
<meta property="og:title" content="Mitten CRM demo">
<meta property="og:description" content="The job board a roofing company built for itself. Real screens, sample data.">
<meta property="og:image" content="${SITE}preview.jpg">
<meta property="og:url" content="${SITE}${file === 'index.html' ? '' : file}">
<meta name="theme-color" content="#212121">
<link rel="icon" href="img/favicon-mitten.svg"><link rel="apple-touch-icon" href="img/apple-touch-icon.png">
<link rel="stylesheet" href="css/crm.css"><link rel="stylesheet" href="css/demo.css">
<script src="demo.js" defer></script>
</head>`;

// Nothing from the computer the screens were captured on may reach a page: its address, its sign-in name, or any
// email address other than the made-up ones.
const FORBIDDEN = [/localhost/i, /127\.0\.0\.1/, /Seedy/, /sites\.test/, /\/api\//, /[\w.+-]+@(?!example\.(?:com|test)\b)[\w-]+(?:\.[\w-]+)+/];

for (const [name, file, title, step] of PAGES) {
  let html = fs.readFileSync(path.join(raw, name + '.html'), 'utf8');
  html = html.replace(/<head>[\s\S]*?<\/head>/, head(title, file));
  html = html.replace(/<html ([^>]*)>/, `<html $1 data-demo-page="${name}" data-demo-step="${step}">`);
  // the person signed in
  html = html.replace('<span class="nav-user-avatar">S</span><span class="nav-user-name">Seedy</span>', '<span class="nav-user-avatar">A</span><span class="nav-user-name">Alex Morgan</span>');
  html = html.replace(/Welcome back, (<!-- -->)?Seedy/g, 'Welcome back, Alex').replace(/Seedy/g, 'Alex Morgan');
  // pictures
  html = html.replace(/src="\/mitten-logo\.png"/g, 'src="img/mitten-logo.png"');
  // links
  html = html.replace(/<a ([^>]*?)href="([^"]*)"/g, (all, before, href) => {
    // Nothing in the demo leaves the demo.
    if (/^(https?:)?\/\//.test(href) && !/localhost/.test(href)) return `<a ${before}href="#" data-demo="${/eagleview/.test(href) ? 'measurements' : 'more'}"`;
    const [to, locked] = link(href);
    return `<a ${before}href="${to}"${locked ? ` data-demo="${locked}"` : ''}`;
  });
  // anything else that names the computer, or a real mailbox in the wording of a form
  html = html.replace(/https?:\/\/localhost:\d+/g, 'https://crm.example.com').replace(/ \([\w.+-]+@(?!example\.)[\w.-]+\)/g, '').replace(/ target="_blank"/g, '');
  for (const bad of FORBIDDEN) { const m = html.match(bad); if (m) throw new Error(`${file}: still contains "${m[0]}" near "${html.slice(Math.max(0, m.index - 60), m.index + 60)}"`); }
  fs.writeFileSync(path.join(root, file), html);
  console.log(`${file} · ${html.length} bytes`);
}

fs.mkdirSync(path.join(root, 'css'), { recursive: true });
fs.mkdirSync(path.join(root, 'img'), { recursive: true });
// The CRM's own style rules, less the December decorations (they only draw on the staff CRM).
let css = fs.readFileSync(path.join(raw, 'crm.css'), 'utf8').split('\n').filter((rule) => !/data-holiday|holiday-/.test(rule)).join('\n');
css = css.replace(/url\((["']?)\/(?!\/)/g, 'url($1../img/');
for (const bad of FORBIDDEN.slice(0, 4)) if (bad.test(css)) throw new Error('crm.css still contains ' + bad);
fs.writeFileSync(path.join(root, 'css/crm.css'), css);
for (const [from, to] of [['asset__mitten-logo.png', 'mitten-logo.png'], ['asset__favicon-mitten.svg', 'favicon-mitten.svg'], ['asset__icons__apple-touch-icon.png', 'apple-touch-icon.png']]) fs.copyFileSync(path.join(raw, from), path.join(root, 'img', to));
console.log(`css/crm.css · ${css.length} bytes · sample job ${show}`);
