// Fills the Mitten CRM's LOCAL test database with a made-up roofing company, so the demo pages can be captured from the
// real CRM running on this computer. Every person, address, phone number and claim number here is invented.
//
//   node tools/seed-demo.cjs "<path to the CRM checkout>" --wipe-local
//
// It empties the local job tables first, so back the local database up before running it (tools/README.md).
// It never touches the live CRM: it writes only to the .wrangler folder of the checkout it is pointed at.
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const root = process.argv[2];
if (!root || !process.argv.includes('--wipe-local')) { console.error('usage: node tools/seed-demo.cjs "<CRM checkout>" --wipe-local'); process.exit(1); }
const dir = path.join(root, '.wrangler/state/v3/d1/miniflare-D1DatabaseObject');
const file = fs.readdirSync(dir).filter((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite')
  .map((f) => ({ f, s: fs.statSync(path.join(dir, f)).size })).sort((a, b) => b.s - a.s)[0].f;
const db = new DatabaseSync(path.join(dir, file), { enableForeignKeyConstraints: false });

// ---------- helpers ----------
let seed = 41207;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (a) => a[Math.floor(rnd() * a.length)];
const NOW = new Date();
const at = (days, hour = 15, min = 0) => { const d = new Date(NOW.getTime() + days * 864e5); d.setUTCHours(hour, min, ri(0, 59), 0); return d; };
const iso = (days, hour, min) => at(days, hour, min).toISOString();
const day = (days) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(NOW.getTime() + days * 864e5));
const money = (c) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// The CRM only opens jobs whose id is shaped like its own (a UUID).
const hex = (len) => Array.from({ length: len }, () => '0123456789abcdef'[ri(0, 15)]).join('');
const id = () => `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[ri(0, 3)]}${hex(3)}-${hex(12)}`;
const cols = (t) => db.prepare(`PRAGMA table_info(\`${t}\`)`).all().map((c) => c.name);
const insert = (t, row) => { const k = Object.keys(row); db.prepare(`INSERT INTO \`${t}\` (${k.map((c) => '`' + c + '`').join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(...k.map((c) => row[c])); };

// ---------- empty the local job data ----------
db.exec('BEGIN');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name)
  .filter((t) => !/^(sqlite_|_cf_|d1_|activity_fts)/.test(t));
for (const t of tables) if (t !== 'jobs' && cols(t).includes('job_id')) db.exec(`DELETE FROM \`${t}\``);
for (const t of ['tasks', 'mentions', 'mention_posts', 'notifications', 'doors', 'door_visits', 'call_leads', 'call_appointments', 'call_logs', 'storm_reports', 'storm_days', 'jobs']) if (tables.includes(t)) db.exec(`DELETE FROM \`${t}\``);
db.exec("DELETE FROM sqlite_sequence WHERE name='job_numbers'");

// ---------- the team ----------
const ME = 'Alex Morgan';
const REPS = [
  { name: 'Jake Corbin', office: 'Oklahoma', phone: '(918) 555-0141' },
  { name: 'Maria Soto', office: 'Oklahoma', phone: '(918) 555-0152' },
  { name: 'Tanner Boyd', office: 'Oklahoma', phone: '(918) 555-0163' },
  { name: 'Kyle Lindqvist', office: 'Iowa', phone: '(563) 555-0174' },
  { name: 'Ashley Hahn', office: 'Iowa', phone: '(563) 555-0185' },
];
const mail = (name) => name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.test';
const signedIn = db.prepare("SELECT email FROM crm_access WHERE name='Seedy' OR name=?").get(ME);
db.prepare("DELETE FROM crm_access WHERE email<>? AND role<>'crew'").run(signedIn ? signedIn.email : '');
if (signedIn) db.prepare('UPDATE crm_access SET name=?, role=? WHERE email=?').run(ME, 'management', signedIn.email);
db.exec("DELETE FROM email_signatures");
if (signedIn) insert('email_signatures', { email: signedIn.email, title: 'General Manager', phone: '(918) 555-0100', office: 'Oklahoma', updated: iso(-30) });
for (const r of REPS) {
  insert('crm_access', { email: mail(r.name), name: r.name, role: 'sales', updated: iso(-40) });
  insert('email_signatures', { email: mail(r.name), title: 'Sales Representative', phone: r.phone, office: r.office, updated: iso(-40) });
}
insert('crm_access', { email: 'kendra.wells@example.test', name: 'Kendra Wells', role: 'management', updated: iso(-40) });
insert('email_signatures', { email: 'kendra.wells@example.test', title: 'Office Manager', phone: '(918) 555-0109', office: 'Oklahoma', updated: iso(-40) });
db.exec("UPDATE crm_access SET name='Hernandez Roofing' WHERE role='crew'");
// The roofing crew on the calendar: a made-up company whose insurance is current.
db.exec("UPDATE contractors SET company='Hernandez Roofing', contact='Luis Hernandez', email='luis@example.test' WHERE trades LIKE '%\"R\"%'");
db.prepare('UPDATE contractor_insurance SET expires=?').run(day(210));

// ---------- the customers ----------
const TOWNS = {
  Oklahoma: [['Owasso', '74055'], ['Claremore', '74017'], ['Collinsville', '74021'], ['Bartlesville', '74006'], ['Pryor', '74361'], ['Skiatook', '74070']],
  Iowa: [['Davenport', '52806'], ['Bettendorf', '52722'], ['Eldridge', '52748'], ['Le Claire', '52753'], ['DeWitt', '52742']],
};
const FIRST = ['Dale & Karen', 'Marcus', 'Linda', 'Ray & Jo', 'Travis', 'Shelby', 'Glen & Patty', 'Monica', 'Curtis', 'Brenda', 'Wade & Lisa', 'Owen', 'Tammy', 'Russell', 'Darla', 'Kent & Amy', 'Heather', 'Doug', 'Rhonda', 'Cody & Jess', 'Pam', 'Lyle', 'Trina', 'Hank & Deb', 'Nora', 'Vince & Carol', 'Brett', 'Elaine', 'Gary & Sue', 'Jolene', 'Mitch', 'Tess & Aaron', 'Wyatt', 'Bonnie', 'Clay & Dana', 'Irene', 'Roy', 'Stacy & Paul', 'Dennis', 'Marcy', 'Leland', 'June & Earl'];
const LAST = ['Whitfield', 'Harlan', 'Pruitt', 'Dobbins', 'Kessler', 'Yates', 'McAlister', 'Fenwick', 'Garrity', 'Holloway', 'Ingram', 'Jessup', 'Lockett', 'Marlow', 'Nesbitt', 'Ostrander', 'Pickens', 'Quarles', 'Rasmussen', 'Stroud', 'Tillman', 'Underwood', 'Vickers', 'Wendt', 'Abernathy', 'Brockman', 'Calloway', 'Deering', 'Eastman', 'Farrow', 'Gentry', 'Hollis', 'Iverson', 'Kirkland', 'Landry', 'Mercer', 'Norwood', 'Odell', 'Prescott', 'Renner', 'Sutter', 'Thornberry'];
const STREETS = ['Oak Hollow Dr', 'Meadowlark Ln', 'Prairie View Rd', 'Hickory St', 'Cherry Hill Ct', 'Timber Ridge Rd', 'Willow Bend Dr', 'Quail Run', 'Redbud Ln', 'Stonegate Ct', 'Bluestem Ave', 'Cedar Crest Dr', 'Pheasant Ridge Rd', 'Sycamore Ln'];
const CARRIERS = ['State Farm', 'Allstate', 'Farmers', 'USAA', 'Travelers', 'Liberty Mutual', 'American Family', 'Shelter'];
const SOURCES = ['Door Knocking', 'Door Knocking', 'Referral', 'Referral', 'Call Center', 'Website', 'Previous Customer', 'Yard Sign'];
const TRADE = { R: 'Roof', G: 'Gutters', W: 'Windows', S: 'Siding', F: 'Framing', FS: 'Fascia / Soffit' };
const ORDER = ['Lead', 'Prospect', 'Approved', 'Completed', 'Invoiced', 'Closed'];

const jobs = [];
const mix = { Lead: 8, Prospect: 9, Approved: 8, Completed: 4, Invoiced: 6, Closed: 7 };
const invoiceDue = [12, 4, -6, -19, -41, -72];
const invoicePaid = [0.5, 0.5, 0.6, 0, 0.35, 0.5];
const number = { Oklahoma: 396, Iowa: 131 };
let person = 0;
for (const [stage, count] of Object.entries(mix)) for (let i = 0; i < count; i++) {
  const office = rnd() < 0.66 ? 'Oklahoma' : 'Iowa';
  const rep = pick(REPS.filter((r) => r.office === office));
  const [town, zip] = pick(TOWNS[office]);
  const st = office === 'Oklahoma' ? 'OK' : 'IA';
  const customer = FIRST[person % FIRST.length] + ' ' + LAST[(person * 5 + 3) % LAST.length]; person++;
  const insured = rnd() < 0.8;
  const squares = ri(21, 46);
  const trades = ['R']; if (rnd() < 0.5) trades.push('G'); if (rnd() < 0.16) trades.push('S'); if (rnd() < 0.14) trades.push('W'); if (rnd() < 0.1) trades.push('FS');
  let value = squares * ri(51000, 63000) + (trades.includes('G') ? ri(140000, 260000) : 0) + (trades.includes('S') ? ri(600000, 1300000) : 0) + (trades.includes('W') ? ri(300000, 800000) : 0) + (trades.includes('FS') ? ri(90000, 180000) : 0) + ri(0, 99);
  const age = { Lead: ri(0, 8), Prospect: ri(2, 22), Approved: ri(1, 16), Completed: ri(1, 7), Invoiced: 14 - invoiceDue[i], Closed: ri(3, 38) }[stage];
  if (stage === 'Lead') value = 0;
  const paid = stage === 'Closed' ? value : stage === 'Invoiced' ? Math.round(value * invoicePaid[i]) : stage === 'Completed' ? Math.round(value * 0.5) : stage === 'Approved' && i % 2 === 0 ? Math.round(value * 0.5) : 0;
  const code = stage === 'Lead' ? null : `${st}-${++number[office]}`;
  jobs.push({
    id: id(), code, customer, office, st, town, zip, rep, stage, age, insured, squares, trades, value, paid,
    street: `${ri(102, 4980)} ${pick(STREETS)}`, carrier: insured ? pick(CARRIERS) : '', claim: insured ? `${ri(10, 99)}-${ri(10, 99)}K${ri(1, 9)}-${ri(100, 999)}` : '',
    source: pick(SOURCES), phone: `(${office === 'Oklahoma' ? '918' : '563'}) 555-01${String(ri(0, 99)).padStart(2, '0')}`,
    due: stage === 'Invoiced' ? day(invoiceDue[i]) : '', created: age + ({ Lead: 0, Prospect: ri(3, 9), Approved: ri(12, 30), Completed: ri(25, 45), Invoiced: ri(30, 50), Closed: ri(45, 80) }[stage]),
  });
}

// The job the demo opens: a finished insurance roof waiting on its final invoice.
const show = jobs.find((j) => j.stage === 'Completed');
const taken = jobs.find((j) => j.code === 'OK-412'); if (taken) taken.code = show.code;
Object.assign(show, { customer: 'Dale & Karen Whitfield', office: 'Oklahoma', st: 'OK', town: 'Owasso', zip: '74055', street: '4127 Meadowlark Ln', rep: REPS[0], insured: true, carrier: 'State Farm', claim: '36-58K2-914', source: 'Door Knocking', phone: '(918) 555-0127', squares: 31, trades: ['R', 'G'], value: 1864250, paid: 932125, age: 2, created: 34, code: 'OK-412' });

const NEXT = { Lead: ['Roof inspection', 'Call back about the hail date', 'Knock again after 5 PM'], Prospect: ['Meet the adjuster', 'Get the contract signed', 'Send the estimate', 'Order measurements'], Approved: ['Order materials', 'Confirm the build date', 'Collect the first check'], Completed: ['Send the final invoice', 'Upload completion photos'], Invoiced: ['Collect the balance', 'Call about the depreciation check'], Closed: [''] };
const note = (job, body, actor, days, hour = 16, min = 0) => { const row = { id: id('act'), job_id: job.id, body, actor, created: iso(days, hour, min) }; insert('activity', row); return row; };

for (const j of jobs) {
  const next = pick(NEXT[j.stage]);
  const nextDue = next && j.stage !== 'Closed' ? day(ri(-2, 6)) : '';
  insert('jobs', {
    id: j.id, name: j.code ? `${j.code}: ${j.customer}` : j.customer, address: `${j.street}, ${j.town}, ${j.st} ${j.zip}`, city: '', office: j.office, stage: j.stage, owner: j.rep.name,
    phone: j.phone, email: j.customer.split(' ').pop().toLowerCase() + '@example.com', carrier: j.carrier, claim: j.claim, source: j.source,
    supplement: j.insured && ['Approved', 'Completed', 'Invoiced'].includes(j.stage) ? pick(['Not submitted', 'Under review', 'Approved', 'Resolved']) : 'Not submitted',
    value: j.value, paid: j.paid, task: next, due: nextDue, created: iso(-j.created), updated: iso(-Math.min(j.age, ri(0, 3)), ri(14, 22)),
    billTo: j.customer, billingAddress: `${j.street}, ${j.town}, ${j.st} ${j.zip}`, invoiceNumber: j.stage === 'Invoiced' ? `${j.code}-1` : '', invoiceDue: j.due,
    dateOfLoss: j.insured ? day(-j.created - ri(6, 40)) : '', deskAdjusterName: j.insured && j.stage !== 'Lead' ? pick(['Renee Paulson', 'Mark Delgado', 'Sam Whitaker', 'Priya Nair']) : '',
    statusSince: day(-j.age),
  });
  if (j.code) insert('job_numbers', { job_id: j.id, code: j.code });

  // how the job got here
  const reached = ORDER.slice(0, ORDER.indexOf(j.stage) + 1);
  reached.forEach((stage, k) => {
    const days = -Math.round(j.created - (j.created - j.age) * (k / Math.max(1, reached.length - 1)));
    const a = k === 0 ? note(j, `Job created · Source: ${j.source}`, j.rep.name, -j.created, 15) : note(j, `Stage: ${reached[k - 1]} → ${stage}`, k === 2 ? ME : j.rep.name, k === reached.length - 1 ? -j.age : days, 17);
    insert('workflow_events', { id: id('wf'), job_id: j.id, activity_id: a.id, stage: k === 0 ? 'Lead' : stage, kind: k === 0 ? 'created' : 'stage', created: a.created });
  });

  // money in
  if (j.paid) {
    const parts = j.stage === 'Closed' ? [0.5, 0.5] : [1];
    let left = j.paid;
    parts.forEach((p, k) => {
      const amount = k === parts.length - 1 ? left : Math.round(j.paid * p); left -= amount;
      const when = -Math.max(0, j.age + (parts.length - 1 - k) * ri(6, 14) + (j.stage === 'Closed' ? 0 : ri(0, 3)));
      const purpose = k === 0 ? (j.insured ? 'Insurance check' : 'Deposit') : 'Final payment', payer = k === 0 && j.insured ? 'Insurance carrier' : 'Homeowner';
      const a = note(j, `Payment received: ${money(amount)} · For: ${purpose} · From: ${payer} · Check`, 'Kendra Wells', when, 18);
      insert('payment_changes', { id: id('pay'), job_id: j.id, activity_id: a.id, amount, effective_date: day(when), created: a.created, method: 'Check', reference: String(ri(1041, 9870)), purpose, payer });
    });
  }

  // production
  if (ORDER.indexOf(j.stage) >= 2) for (const t of j.trades) {
    const done = j.stage !== 'Approved';
    insert('production_trades', { id: id('tr'), job_id: j.id, trade: t, status: done ? 'Completed' : 'Pending', added_by: j.rep.name, created: iso(-j.created + 12), updated: iso(-j.age), completed_at: done ? iso(-j.age - 1, 22) : '', completed_by: done ? ME : '', note: t === 'G' ? '6" seamless, match the downspouts' : t === 'W' ? '3 screens, bronze frames' : '' });
  }

  // the roof report
  if (ORDER.indexOf(j.stage) >= 2 && j !== show) insert('job_measurements', { id: id(), job_id: j.id, source: 'EagleView', report_number: String(ri(60000000, 61999999)), data: JSON.stringify({ area: j.squares * 100 + ri(0, 90), pitch: ri(5, 9), waste: ri(10, 15), ridges: ri(48, 96), hips: ri(0, 70), valleys: ri(12, 60), rakes: ri(80, 160), eaves: ri(150, 260), step: ri(0, 30), wall: 0, stories: ri(1, 2), layers: 1 }), created_by: j.rep.name, created: day(-j.created + 4), updated: day(-j.created + 4) });

  // what the job cost
  if (ORDER.indexOf(j.stage) >= 3) {
    const material = Math.round(j.value * (0.31 + rnd() * 0.05)), labor = Math.round(j.value * (0.19 + rnd() * 0.04));
    insert('job_costs', { id: id('cost'), job_id: j.id, category: 'Material', description: 'Shingles, underlayment and accessories', actual: material, date: day(-j.age - 4), created: iso(-j.age - 4), updated: iso(-j.age - 4), payee: 'ABC Supply', method: 'Check' });
    insert('job_costs', { id: id('cost'), job_id: j.id, category: 'Labor', description: `Tear off and install · ${j.squares} squares`, actual: labor, date: day(-j.age - 1), created: iso(-j.age - 1), updated: iso(-j.age - 1), payee: 'Hernandez Roofing', method: 'Check' });
  }
}

// ---------- the roofs on the calendar ----------
const SKY = ['Sunny', 'Mostly Sunny', 'Partly Cloudy', 'Mostly Clear'];
const forecast = (days, windy, address) => {
  const periods = days.map((date, d) => ({ date, forecast: windy && d === 0 ? 'Breezy, Chance Showers' : pick(SKY), rain: windy && d === 0 ? 40 : ri(0, 10), wind: windy && d === 0 ? '20 to 30 mph' : `${ri(4, 9)} to ${ri(10, 14)} mph`, temperature: ri(44, 58), temperatureUnit: 'F' }));
  const reasons = windy ? [`${days[0]}: 40% precipitation chance`, `${days[0]}: wind 20 to 30 mph`] : [];
  return { status: windy ? 'review' : 'clear', summary: windy ? 'Weather review needed' : 'No configured weather flags', reasons, periods, matchedAddress: address.toUpperCase(), checked: new Date(NOW.getTime() - 6 * 60000).toISOString() };
};
const approved = jobs.filter((j) => j.stage === 'Approved');
[[0, 2], [1, 1], [2, 2], [3, 1], [7, 2], [9, 1]].forEach(([start, duration], k) => {
  const j = approved[k]; if (!j) return;
  const days = Array.from({ length: duration }, (_, d) => day(start + d));
  insert('production_schedule', { job_id: j.id, crew: (k % 2) + 1, start_date: days[0], duration, days: JSON.stringify(days), rep_name: j.rep.name, rep_email: mail(j.rep.name), location: `${j.street}, ${j.town}, ${j.st} ${j.zip}`, weather: JSON.stringify(forecast(days, k === 4, `${j.street}, ${j.town}, ${j.st} ${j.zip}`)), weather_checked: new Date(NOW.getTime() - 6 * 60000).toISOString(), updated: iso(-1) });
  if (start === 0) {
    db.prepare("UPDATE production_trades SET status='In progress' WHERE job_id=? AND trade='R'").run(j.id);
    note(j, 'Production trade updated: Roof · Pending → In progress', ME, 0, 13, 5);
    note(j, 'Crew update · In progress: Tear-off done, drying in before lunch', 'Hernandez Roofing', 0, 16, 40);
  }
});

// ---------- the job the demo opens ----------
insert('portal_links', { id: id('portal'), job_id: show.id, token: 'demo-portal-link-not-real-000000', created_by: show.rep.name, created: iso(-20), expires: iso(345), last_opened: iso(-1, 19), opens: 6 });
insert('job_measurements', { id: id('meas'), job_id: show.id, source: 'EagleView', report_number: '61204477', data: JSON.stringify({ area: 3108, pitch: 7, waste: 12, ridges: 74, hips: 52, valleys: 38, rakes: 126, eaves: 204, step: 18, wall: 0, stories: 1, layers: 1 }), created_by: show.rep.name, created: day(-30), updated: day(-30) });
db.prepare('UPDATE jobs SET workOrder=?, deskAdjusterName=?, deskAdjusterPhone=?, dateOfLoss=?, supplement=?, task=?, due=? WHERE id=?').run(JSON.stringify({
  sections: [
    { id: 's1', name: 'Roofing', items: [
      { id: 'i1', description: 'Remove and replace laminated shingles, Malarkey Vista', qty: 31000, unit: 'SQ', rate: 41250, taxable: false, status: 'Completed' },
      { id: 'i2', description: 'Synthetic underlayment', qty: 31000, unit: 'SQ', rate: 3900, taxable: false, status: 'Completed' },
      { id: 'i3', description: 'Ice and water shield, valleys and eaves', qty: 242000, unit: 'LF', rate: 185, taxable: false, status: 'Completed' },
      { id: 'i4', description: 'Ridge cap, high profile', qty: 126000, unit: 'LF', rate: 695, taxable: false, status: 'Completed' },
      { id: 'i5', description: 'Drip edge, pipe jacks and roof vents', qty: 1000, unit: 'LS', rate: 96400, taxable: false, status: 'Completed' },
    ] },
    { id: 's2', name: 'Gutters', items: [
      { id: 'i6', description: '6" seamless aluminum gutter', qty: 204000, unit: 'LF', rate: 1050, taxable: false, status: 'Completed' },
      { id: 'i7', description: 'Downspouts, 3x4', qty: 6000, unit: 'EA', rate: 3610, taxable: false, status: 'Completed' },
    ] },
  ], notes: 'Color: Midnight Black. Satellite dish stays. Dog in the back yard, call ahead.', taxRate: 0, discount: 0,
}), 'Renee Paulson', '(800) 555-0144', day(-51), 'Approved', 'Send the final invoice', day(1), show.id);
[
  [`MR/HO generated by ${show.rep.name} · estimated out of pocket $1,000.00`, show.rep.name, -28],
  ['Signed in the CRM: Contract for Services (Dale Whitfield and Jake Corbin)', show.rep.name, -27],
  ['The homeowner opened the customer portal for the first time', 'Customer portal', -20],
  ['Stage: Prospect → Approved · Job approved automatically by Ask Mitten: the file is complete and the job meets the 40% margin', 'Ask Mitten', -19],
  ['MR-PO-00118 · Approved · ABC Supply · $5,964.20 · delivery set', ME, -9],
  ['Supplement approved by State Farm: +$1,212.50 for ice and water shield and the high-profile ridge', 'Kendra Wells', -6],
  ['Crew update · Completed: Roof and gutters done, yard magnet-swept twice', 'Hernandez Roofing', -2],
  ['Walked the roof with Dale. He wants to leave a review. Sent him the link from the portal.', show.rep.name, -1],
].forEach(([body, actor, d], k) => note(show, body, actor, d, 15 + (k % 6)));

const talk = (body, actor, days, hour, parent) => { const row = { id: id(), job_id: show.id, body, actor, created: iso(days, hour), kind: 'message', parent_id: parent || '' }; insert('activity', row); return row.id; };
const first = talk('State Farm approved the full roof and the gutters. Deductible is $1,000. They picked Midnight Black.', show.rep.name, -21, 20);
talk('Got it. The material order is drafted from the work order. It goes to ABC as soon as Alex approves it.', 'Kendra Wells', -21, 21, first);
talk('Crew 2 has this one Thursday. Dale asked for a call before the dumpster shows up.', ME, -4, 15);
[
  ['Contract for Services - signed.pdf', 'Contract Meeting Paperwork', 'Contract', -27], ['Work Order & Product Selections - signed.pdf', 'Colors Meeting Paperwork', '', -26],
  ['State Farm Estimate 36-58K2-914.pdf', 'Insurance', 'Insurance Estimate', -33], ['EagleView Report 61204477.pdf', 'Roof Report', '', -30],
  ['MR-PO-00118 ABC Supply.pdf', 'Material Orders', '', -9], ['Photo Report - OK-412 Whitfield.pdf', 'Roof Report', '', -31], ['Certificate of Completion - signed.pdf', 'Other', '', -1],
].forEach(([name, folder, label, d]) => insert('files', { id: id(), job_id: show.id, name, kind: 'document', mime: 'application/pdf', size: ri(40000, 380000), object_key: `demo/${id()}`, actor: show.rep.name, created: iso(d), label, folder, taken: '' }));

// ---------- a job waiting on management ----------
const waiting = jobs.find((j) => j.stage === 'Prospect' && j.insured);
insert('job_approvals', { id: id('appr'), job_id: waiting.id, status: 'pending', note: 'Contract and work order are signed. First check is in hand.', submitted_by: waiting.rep.name, submitted_email: mail(waiting.rep.name), submitted_at: iso(0, 14, 20) });
note(waiting, `Submitted for approval by ${waiting.rep.name}`, waiting.rep.name, 0, 14, 20);

// ---------- today's feed ----------
const busy = jobs.filter((j) => j !== show && j.stage !== 'Closed');
[
  (j) => ['Uploaded photo: front-slope-04.jpg', j.rep.name], (j) => [`Signed in the CRM: Work Order & Product Selections (${j.customer.split(' ').pop()} and ${j.rep.name})`, j.rep.name],
  (j) => ['Adjuster meeting set for Thursday at 10 AM. He wants photos of the soft metals.', j.rep.name], (j) => ['Estimate created: Estimate 1', j.rep.name],
  (j) => ['The homeowner opened the customer portal for the first time', 'Customer portal'], (j) => ['On My Way text sent to the homeowner', j.rep.name],
  (j) => ['Material order drafted from the signed work order · ABC Supply', 'Ask Mitten'], (j) => ['Uploaded document: Carrier Estimate.pdf', j.rep.name],
  (j) => ['Storm Scout: 1.75" hail reported 0.4 miles from this address', 'Storm Scout'], (j) => ['Invoice emailed to the homeowner with a Pay Now link', 'Kendra Wells'],
].forEach((make, k) => { const j = busy[(k * 5 + 2) % busy.length]; const [body, actor] = make(j); note(j, body, actor, k < 6 ? 0 : -1, 21 - k, ri(0, 59)); });

// ---------- tasks ----------
[
  ['Call the adjuster about the supplement', ME, -1, 'High'], ['Approve the material order for Thursday', ME, 0, 'High'], ['Review the commission statements', ME, 2, 'Normal'],
  ['Collect the deductible', 'Jake Corbin', 0, 'Normal'], ['Walk the roof with the homeowner', 'Maria Soto', 0, 'Normal'], ['Order the dumpster', 'Kendra Wells', 1, 'Normal'],
  ['Upload completion photos', 'Tanner Boyd', -3, 'Normal'], ['Send the lien notice before the deadline', 'Kendra Wells', 4, 'High'], ['Follow up on the depreciation check', 'Kyle Lindqvist', 3, 'Normal'],
  ['Get the city permit', 'Ashley Hahn', 1, 'Normal'],
].forEach(([title, assignee, due, priority], k) => insert('tasks', { id: id('task'), job_id: busy[(k * 3 + 1) % busy.length].id, title, assignee, due: day(due), priority, created: iso(-ri(1, 6)), updated: iso(-1), created_by: 'demo' }));

db.exec('COMMIT');
const count = (t) => db.prepare(`SELECT count(*) n FROM \`${t}\``).get().n;
console.log(`Seeded ${count('jobs')} jobs, ${count('activity')} activity lines, ${count('payment_changes')} payments, ${count('tasks')} tasks, ${count('production_schedule')} scheduled roofs.`);
console.log(`The demo opens job ${show.id} (${show.code}: ${show.customer}). Waiting on management: ${waiting.id}.`);
db.close();
