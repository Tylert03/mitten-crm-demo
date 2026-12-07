// The demo's own layer over the captured CRM screens: the tour bar, the links between the screens the demo carries,
// and a short card for everything that only opens on a live walkthrough. No data is sent anywhere.
(() => {
  const WALKTHROUGH = 'mailto:info@gomitten.com?subject=Mitten%20CRM%20walkthrough&body=I%20looked%20at%20the%20Mitten%20CRM%20demo%20and%20would%20like%20a%20walkthrough.%0A%0ACompany%3A%20%0AName%3A%20%0APhone%3A%20';
  const STEPS = [['index.html', 'Dashboard'], ['jobs.html', 'Job Pipeline'], ['job.html', 'A Job File'], ['production.html', 'Production']];
  const step = Number(document.documentElement.dataset.demoStep) || 1;

  // What each locked part does in the real CRM. One or two plain sentences: enough to ask about.
  const LOCKED = {
    contacts: ['Contacts', 'Every homeowner in one list, with their jobs, phone and email one click away.'],
    leads: ['Leads', 'Website forms, door knocks and call-center appointments land in one list, each with an owner and a next step. Spam is held back before it reaches your reps.'],
    'door-knocking': ['Door Knocking', 'Canvassers work from a live map: who answered, who to go back to, no-knock addresses flagged, and a gold house on every roof you have already finished.'],
    'call-center': ['Call Center', 'Call lists, scripts and appointment setting for your callers, with every call logged to the lead.'],
    photos: ['Photos', 'Every job photo, by job and folder, loading fast on a phone. Pick the ones you want and the CRM builds a branded photo report for the adjuster.'],
    reports: ['Reports', 'Storm Scout matches new hail and wind reports to your past customers. Also here: commissions, collections, lien deadlines by state, sales quotas and duplicate clean-up.'],
    tasks: ['Tasks', 'Each person sees their own list. A 7 AM punch list goes to every phone and inbox.'],
    notifications: ['Notifications and @ Me', 'Type @name in any job note and that person gets it on their phone. A job’s notices go to its salesman on their own.'],
    ask: ['Ask Mitten', 'An assistant that knows your jobs. Ask what is still owed on a job, have it draft the material order from the signed work order, or let it check a file and approve a job that meets your margin.'],
    search: ['Search', 'One box finds any job by customer, address, phone number or job number.'],
    messages: ['Messages', 'Team notes and the homeowner’s emails for this job in one thread. Reply from the CRM, attachments included.'],
    measurements: ['Measurements', 'Order a roof report, upload one, or enter the roof by hand. Estimates and material orders build from the numbers.'],
    documents: ['Documents', 'Contracts, carrier estimates, orders and invoices, filed by folder. Homeowners sign contracts and change orders on their phone.'],
    'job-photos': ['Job Photos', 'Inspection, progress and completion photos in folders, straight from the rep’s phone. They feed the photo report and the homeowner’s page.'],
    orders: ['Orders', 'Material orders drafted from the signed work order, and labor orders for the crew, each tied to the job’s costs.'],
    payments: ['Payments', 'Record checks, email an invoice with a Pay Now link, sync it to QuickBooks, and see profit after costs on every job.'],
    'job-menu': ['Job Menu', 'Permits, supplements, crew access, liens, commissions, the sales presentation and more, all on the job.'],
    portal: ['Customer Portal', 'Every homeowner gets a private page: status, schedule, photos, documents, invoices and a Pay Now button. You see each time they open it.'],
    call: ['Call or text from the job', 'On a phone, the number dials. One more tap sends the homeowner an On My Way text.'],
    advance: ['Moving a job forward', 'One button moves a job to its next stage. The file is checked first: the signed documents, the first check, your margin.'],
    'new-job': ['New Job', 'A new lead takes a name and an address. The CRM numbers the job, places it on the map and warns you if it looks like one you already have.'],
    'action-items': ['Job Action Items', 'Each count opens its list: jobs waiting on approval, overdue invoices, roofs approved but not yet on the calendar.'],
    schedule: ['Schedule a Roof', 'Pick the job and the crew. The CRM offers the next open date, checks the forecast for each workday and tells the rep.'],
    weather: ['Production Weather', 'Each scheduled roof gets a National Weather Service forecast for its workdays. Rain or wind flags the job for review.'],
    trade: ['Trade cards', 'Start, complete or cancel each trade. Crews update from their phones and the job’s file follows along.'],
    estimates: ['Estimates', 'Build an estimate from your price book or a template, or price the roof Good, Better, Best from the measurements. It saves as a branded PDF.'],
    list: ['List view', 'The same jobs as a sortable list, for when you want every column at once.'],
    more: ['More in the full CRM', 'This part is not in the demo. We will show it with real jobs on a walkthrough.'],
    mentions: ['Notifications and @ Me', 'Type @name in any job note and that person gets it on their phone. A job’s notices go to its salesman on their own.'],
    'other-job': ['One job is open in this demo', 'Every job has the same file: money, trades, measurements, messages, documents and photos. The Whitfield job shows you one.', ['job.html', 'Open the Sample Job']],
  };

  // Which locked card a button belongs to, from what it says.
  const GUESS = [
    [/ask mitten/i, 'ask'], [/search jobs, customers/i, 'search'], [/open tasks|^tasks/i, 'tasks'], [/@ ?me|notifications/i, 'notifications'],
    [/on my way/i, 'call'], [/advance to|job status/i, 'advance'], [/new job|add lead/i, 'new-job'],
    [/copy link|text it|email it|see what they see|turn off|homeowner.s link/i, 'portal'],
    [/new estimate|import from estimate/i, 'estimates'], [/measure roof|upload report|enter roof|enter siding|^order$/i, 'measurements'],
    [/post a message|open messages|new email/i, 'messages'], [/view payments/i, 'payments'], [/job menu/i, 'job-menu'],
    [/start work|complete|cancel|reopen|select trades/i, 'trade'], [/weather/i, 'weather'], [/schedule|next available|previous week|next week|this week/i, 'schedule'],
    [/overview photo|no photos/i, 'job-photos'], [/^list$/i, 'list'],
  ];
  const TABS = { overview: 'job.html', activity: 'job-activity.html', 'work-order': 'job-worksheet.html', messages: 'messages', measurements: 'measurements', documents: 'documents', photos: 'job-photos', materials: 'orders', billing: 'payments' };

  const h = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; };
  const cta = (cls) => { const a = h('a', cls, 'Request a Walkthrough'); a.href = WALKTHROUGH; return a; };

  // ---- the tour bar ----
  const bar = h('aside', 'demo-ui demo-bar'); bar.setAttribute('aria-label', 'About this demo');
  const about = h('div', 'demo-about');
  about.append(h('strong', '', 'Live demo'), h('span', '', 'Real Mitten CRM screens. Sample company.'));
  const tour = h('nav', 'demo-tour'); tour.setAttribute('aria-label', 'Demo tour');
  STEPS.forEach(([href, label], i) => { const a = h('a', i + 1 === step ? 'on' : ''); a.href = href; a.append(h('b', '', String(i + 1)), h('span', '', label)); if (i + 1 === step) a.setAttribute('aria-current', 'step'); tour.append(a); });
  const actions = h('div', 'demo-actions');
  const watch = h('button', 'demo-watch'); watch.type = 'button'; watch.setAttribute('aria-label', 'Watch the 90-second video tour'); watch.append(h('span', '', 'Watch the Video'));
  actions.append(watch);
  if (step < STEPS.length) { const next = h('a', 'demo-next'); next.href = STEPS[step][0]; next.append(h('small', '', 'Next'), h('span', '', STEPS[step][1])); actions.append(next); }
  actions.append(cta('demo-cta'));
  bar.append(about, tour, actions);

  // ---- the card for locked features, and the welcome ----
  const dialog = h('dialog', 'demo-ui demo-card');
  const card = (eyebrow, title, body, primary) => {
    dialog.replaceChildren();
    const row = h('div', 'demo-card-actions');
    if (primary) { const a = h('a', 'demo-cta', primary[1]); a.href = primary[0]; row.append(a); if (primary[0] === '#start') { const v = h('button', 'demo-quiet', 'Watch the 90-Second Video'); v.type = 'button'; v.addEventListener('click', () => { dialog.close(); play(); }); row.append(v); } row.append(cta('demo-quiet')); } else row.append(cta('demo-cta'));
    if (!primary || primary[0] !== '#start') { const close = h('button', 'demo-quiet', primary ? 'Close' : 'Keep Looking'); close.type = 'button'; close.addEventListener('click', () => dialog.close()); row.append(close); }
    dialog.append(h('p', 'demo-eyebrow', eyebrow), h('h2', '', title), h('p', 'demo-body', body), row);
    if (!dialog.open) dialog.showModal();
  };
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  const lock = (key) => { const [title, body, primary] = LOCKED[key] || LOCKED.more; card(primary ? 'In this demo' : 'In the full CRM', title, body, primary); };

  // ---- the video tour: the same screens as a 90-second film. It loads only when someone asks for it. ----
  const film = h('dialog', 'demo-ui demo-video'); film.setAttribute('aria-label', 'Mitten CRM video tour');
  let video = null;
  const play = () => {
    if (!video) {
      const head = h('div', 'demo-video-head'), name = h('div'); name.append(h('small', '', 'Mitten CRM'), h('strong', '', 'The 90-second tour'));
      const x = h('button', 'demo-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close the video'); x.addEventListener('click', () => film.close());
      head.append(name, x);
      const frame = h('div', 'demo-video-frame idle');
      video = h('video'); video.controls = true; video.playsInline = true; video.preload = 'none'; video.poster = 'video/poster.jpg'; video.src = 'video/mitten-crm-walkthrough.mp4';
      const start = h('button', 'demo-play'); start.type = 'button'; start.setAttribute('aria-label', 'Play the video');
      start.addEventListener('click', () => video.play());
      video.addEventListener('play', () => frame.classList.remove('idle'));
      frame.append(video, start);
      const foot = h('div', 'demo-video-foot'); foot.append(h('span', '', 'No sound. The captions tell the story.'), cta('demo-cta'));
      film.append(head, frame, foot);
    }
    if (!film.open) film.showModal();
  };
  film.addEventListener('close', () => { if (video) video.pause(); });
  film.addEventListener('click', (e) => { if (e.target === film) film.close(); });
  watch.addEventListener('click', play);

  const toast = h('div', 'demo-ui demo-toast'); toast.setAttribute('role', 'status'); let hide;
  const nudge = () => { toast.textContent = 'Sample data. That control works in the real CRM.'; toast.classList.add('on'); clearTimeout(hide); hide = setTimeout(() => toast.classList.remove('on'), 2600); };

  document.body.append(bar, dialog, film, toast);

  // ---- what a click does ----
  const says = (el) => ((el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('title') || '') + ' ' + el.textContent).replace(/\s+/g, ' ').trim();
  const route = (el) => {
    if (el.matches('[role=tab]')) { const key = (el.id.match(/-trigger-(.+)$/) || [])[1]; return TABS[key] || null; }
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (el.closest('.primary-navigation')) return /^jobs/i.test(text) ? 'jobs.html' : /^production/i.test(text) ? 'production.html' : null;
    if (el.matches('.job-card')) return /OK-412/.test(text) ? 'job.html' : 'other-job';
    if (text === 'Back') return 'jobs.html';
    if (text === 'Trade Board') return 'production.html';
    if (text === 'Roof Calendar') return 'production-calendar.html';
    if (text === 'Board') return 'jobs.html';
    if (/^production board/i.test(text)) return 'production.html';
    if (text === 'View All' && el.closest('.job-panel')) return 'job-activity.html';
    if (el.closest('.ops-action-grid')) return 'action-items';
    const hit = GUESS.find(([re]) => re.test(says(el)));
    return hit ? hit[1] : null;
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('.demo-ui')) return;
    const el = e.target.closest('a, button, [role=tab], [role=combobox], [role=button], input[type=checkbox], input[type=radio]');
    if (!el) return;
    if (el.tagName === 'A') {
      const key = el.dataset.demo; if (!key) return;            // a real link to another demo page
      e.preventDefault(); return lock(key);
    }
    e.preventDefault(); e.stopPropagation();
    const to = route(el);
    if (!to) return nudge();
    if (to.endsWith('.html')) { location.href = el.matches('[role=tab]') || /^View All/.test(el.textContent.trim()) ? to + '#tabs' : to; return; }
    lock(to);
  }, true);
  // Drop-downs and date boxes stay shut: there is nothing behind them here.
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('.demo-ui') && e.target.closest('select, input[type=date]')) { e.preventDefault(); nudge(); } }, true);
  document.addEventListener('keydown', (e) => { if (!e.target.closest('.demo-ui') && e.target.matches('select') && e.key !== 'Tab') { e.preventDefault(); nudge(); } }, true);

  // A job tab opens its own page: land on the tab, not back at the top of the job.
  const tabs = document.querySelector('[role=tablist]');
  if (location.hash === '#tabs' && tabs) { tabs.scrollIntoView(); history.replaceState(null, '', location.pathname); }
  // On the pipeline, mark the one job this demo opens.
  for (const c of document.querySelectorAll('.job-card')) if (/OK-412/.test(c.textContent)) { c.classList.add('demo-open-job'); c.append(h('span', 'demo-ui demo-open-tag', 'Open this job')); }

  // ---- the first visit ----
  let seen = false; try { seen = sessionStorage.getItem('mitten-demo-welcome') === '1'; sessionStorage.setItem('mitten-demo-welcome', '1'); } catch {}
  // A link that ends in #video opens straight on the video.
  if (location.hash === '#video') { history.replaceState(null, '', location.pathname); play(); }
  else if (!seen && step === 1) card('Mitten CRM', 'The job board a roofing company built for itself.', 'These are the real screens, filled with a made-up company. Look over the dashboard, open a job, check the production board. Anything locked, we will show you live with real jobs.', ['#start', 'Start Looking']);
  dialog.addEventListener('click', (e) => { const a = e.target.closest('a[href="#start"]'); if (a) { e.preventDefault(); dialog.close(); } });
})();
