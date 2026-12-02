// Rentwise rent and council tax application: conditional sections, validation, mock address lookup.
// Every error string here appears word for word in .kiro/specs/*/requirements.md.
// That is how the ghost (Familiar) recognises it and knows the fix.
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const radio = (name) => $(`input[name="${name}"]:checked`)?.value || '';
  const show = (el, on) => { if (typeof el === 'string') el = $(el); if (el) el.hidden = !on; };
  const visible = (el) => !!el && !el.closest('[hidden]');

  const form = $('#claim');
  const metrics = { start: 0, errors: 0, fields: new Set() };
  const touch = () => { if (!metrics.start) metrics.start = Date.now(); };

  // ---------- errors ----------
  // Each error <p> is linked to its input with aria-describedby. Familiar reads the text and rewrites it.
  function setError(key, msg) {
    const el = $(`#${key}-error`);
    if (!el) return;
    const inputs = errorInputs(key);
    if (!msg) {
      el.textContent = '';
      el.hidden = true;
      inputs.forEach((i) => i.removeAttribute('aria-invalid'));
      return;
    }
    if (el.getAttribute('data-familiar-original') !== msg || el.hidden) { metrics.errors++; metrics.fields.add(key); }
    el.hidden = false;
    el.textContent = msg;
    inputs.forEach((i) => i.setAttribute('aria-invalid', 'true'));
  }
  function errorInputs(key) {
    if (key === 'dob') return $$('#dob-day, #dob-month, #dob-year');
    if (key === 'spa') return $$('input[name="spa"]');
    if (key === 'work') return $$('input[name="work"]');
    const el = $(`#${key}`);
    return el ? [el] : [];
  }

  // ---------- validators: return '' or the exact spec'd error ----------
  const NINO = /^[A-Z]{2}\d{6}[A-D]$/;
  const normNino = (v) => v.replace(/\s+/g, '').toUpperCase();
  const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i;
  // People type rent the way their agreement shows it: accept a £ sign, commas and spaces.
  const clean = (v) => v.replace(/[£,\s]/g, '');
  const money = (v) => /^\d+(\.\d{1,2})?$/.test(clean(v));
  // The number someone meant, even if they typed "725 pcm" around it.
  const amount = (v) => parseFloat(clean(v).replace(/[^\d.]/g, ''));

  const V = {
    'full-name': () => {
      const v = $('#full-name').value.trim();
      if (!v) return 'E1001: Mandatory field not populated';
      return v.split(/\s+/).length < 2 ? 'E1002: Surname token absent' : '';
    },
    nino: () => (NINO.test(normNino($('#nino').value)) ? '' : 'HB-VAL-0113: NINO fails checksum mask'),
    dob: () => {
      const d = $('#dob-day').value.trim(), m = $('#dob-month').value.trim(), y = $('#dob-year').value.trim();
      if (!/^\d{1,2}$/.test(d) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(y)) return 'DOB-01: Malformed date tuple';
      if (Number(m) < 1 || Number(m) > 12 || Number(y) < 1900) return 'DOB-01: Malformed date tuple';
      const dt = new Date(Number(y), Number(m) - 1, Number(d));
      if (dt.getMonth() !== Number(m) - 1 || dt.getDate() !== Number(d)) return 'DOB-03: Calendar date does not exist';
      const age = (Date.now() - dt.getTime()) / (365.25 * 864e5);
      if (age < 16) return 'DOB-02: Value outside permitted claimant range';
      return '';
    },
    spa: () => (radio('spa') ? '' : 'ELG-00: Routing attribute null'),
    'partner-nino': () => {
      if (!visible($('#s-partner'))) return '';
      const p = normNino($('#partner-nino').value);
      if (!NINO.test(p)) return 'HB-VAL-0113P: Partner NINO fails checksum mask';
      if (p === normNino($('#nino').value)) return 'HB-VAL-0119: Duplicate NINO in claim unit';
      return '';
    },
    children: () => (/^\d{1,2}$/.test($('#children').value.trim()) && Number($('#children').value) <= 15 ? '' : 'HH-CNT-3: Dependant count out of bounds'),
    'nd-age-1': () => {
      if (!visible($('#s-nondeps'))) return '';
      const a = Number($('#nd-age-1').value);
      return $('#nd-age-1').value.trim() && a < 18 ? 'HB-VAL-0224: ND age below threshold' : '';
    },
    'nd-income-1': () => (visible($('#s-nondeps')) && !$('#nd-income-1').value ? 'HB-VAL-0221: ND income band unresolved' : ''),
    postcode: () => (POSTCODE.test($('#postcode').value.trim()) ? '' : 'PC-01: Postcode failed BS7666 validation'),
    'address-select': () => ($('#address-select').value ? '' : 'ADR-02: UPRN not bound to claim'),
    'rent-amount': () => (!visible($('#s-rent')) || money($('#rent-amount').value) && Number(clean($('#rent-amount').value)) > 0 ? '' : 'RNT-01: Gross liability not numeric'),
    'rent-freq': () => (visible($('#s-rent')) && $('#rent-amount').value.trim() && !$('#rent-freq').value ? 'RNT-04: Periodicity mismatch' : ''),
    'service-amount': () => {
      if (!visible($('#service-field'))) return '';
      const s = Number(clean($('#service-amount').value)), r = amount($('#rent-amount').value);
      return money($('#service-amount').value) && amount($('#rent-amount').value) > 0 && s > r ? 'RNT-09: Service charge exceeds gross rent' : '';
    },
    'tenancy-start': () => {
      if (!visible($('#s-rent')) || !$('#tenancy-start').value) return '';
      return new Date($('#tenancy-start').value) > new Date() ? 'TEN-11: Liability start date post-dates claim' : '';
    },
    work: () => (radio('work') ? '' : 'INC-00: Employment status indeterminate'),
    'gross-pay': () => (visible($('#s-employment')) && !$('#gross-pay').value.trim() ? 'INC-02: Earnings figure absent for declared employment' : ''),
    savings: () => {
      const raw = $('#savings').value.replace(/[£,\s]/g, '');
      if (!raw || isNaN(Number(raw))) return 'CAP-00: Capital value null';
      return Number(raw) > 16000 ? 'CAP-16K: Capital exceeds upper limit (Reg 43)' : '';
    },
    evidence: () => {
      const files = [...$('#evidence').files];
      if (files.some((f) => !/\.(pdf|jpe?g|png)$/i.test(f.name) && !/^(application\/pdf|image\/(jpeg|png))$/.test(f.type))) return 'UPL-415: Unsupported media type';
      return files.some((f) => f.size > 10 * 1024 * 1024) ? 'UPL-413: Payload exceeds limit' : '';
    },
    declare: () => ($('#declare').checked ? '' : 'DEC-00: Declaration not affirmed'),
  };

  const SECTION_OF = {
    'full-name': 'about', nino: 'about', dob: 'about', spa: 'about',
    'partner-nino': 'household', children: 'household', 'nd-age-1': 'household', 'nd-income-1': 'household',
    postcode: 'home', 'address-select': 'home', 'rent-amount': 'home', 'rent-freq': 'home', 'service-amount': 'home', 'tenancy-start': 'home',
    work: 'money', 'gross-pay': 'money', savings: 'money', evidence: 'declare', declare: 'declare',
  };
  const LABELS = {
    'full-name': 'Full name', nino: 'National Insurance number', dob: 'Date of birth', spa: 'State Pension age',
    'partner-nino': "Partner's National Insurance number", children: 'Number of children', 'nd-age-1': 'Other adult: age', 'nd-income-1': 'Other adult: income band',
    postcode: 'Postcode', 'address-select': 'Address', 'rent-amount': 'Rent amount', 'rent-freq': 'How often you pay rent', 'service-amount': 'Service charges', 'tenancy-start': 'Tenancy start date',
    work: 'Paid work', 'gross-pay': 'Gross pay', savings: 'Savings', evidence: 'Documents', declare: 'Declaration',
  };

  function check(key) { const msg = V[key](); setError(key, msg); return msg; }

  // Validate on blur once the user has typed something; clear on input so a fresh error is counted again.
  const BLUR = { 'full-name': '#full-name', nino: '#nino', 'partner-nino': '#partner-nino', children: '#children', 'nd-age-1': '#nd-age-1', postcode: '#postcode', 'rent-amount': '#rent-amount', 'service-amount': '#service-amount', 'tenancy-start': '#tenancy-start', 'gross-pay': '#gross-pay', savings: '#savings' };
  for (const [key, sel] of Object.entries(BLUR)) {
    const el = $(sel);
    el.addEventListener('blur', () => { if (el.value.trim()) check(key); });
    el.addEventListener('input', () => { touch(); setError(key, ''); });
  }
  $('#dob-year').addEventListener('blur', () => { if ($('#dob-year').value.trim()) check('dob'); });
  $$('#dob-day, #dob-month, #dob-year').forEach((el) => el.addEventListener('input', () => { touch(); setError('dob', ''); }));
  $('#nd-income-1').addEventListener('change', () => check('nd-income-1'));
  $('#rent-freq').addEventListener('change', () => setError('rent-freq', ''));
  $('#declare').addEventListener('change', () => setError('declare', ''));

  // ---------- conditional sections ----------
  function route() {
    const spa = radio('spa');
    const ucRoute = spa === 'no' && radio('uc') === 'yes';
    show('#uc-q', spa === 'no');
    const msg = $('#uc-msg');
    if (ucRoute) {
      if (msg.hidden) { msg.hidden = false; msg.textContent = 'HB-ELIG-07: UC housing element supersedes HB claim (route: CTR only)'; }
    } else { msg.hidden = true; msg.textContent = ''; }
    $('#claim-type').textContent = ucRoute ? 'Council Tax Reduction only' : 'Housing Benefit and Council Tax Reduction';
    show('#s-partner', radio('partner') === 'yes');
    show('#s-nondeps', radio('nondeps') === 'yes');
    const tenure = radio('tenure');
    show('#s-rent', !!tenure && tenure !== 'owner' && !ucRoute);
    show('#service-field', radio('services') === 'yes');
    show('#s-employment', radio('work') === 'yes');
    if (radio('spa')) setError('spa', '');
    if (radio('work')) setError('work', '');
    evidence();
  }
  form.addEventListener('change', (e) => { touch(); if (e.target.type === 'radio' || e.target.type === 'checkbox') route(); progress(); });

  function evidence() {
    const items = ['Proof of identity, like a passport or driving licence'];
    if (!$('#s-rent').hidden) items.push('Your tenancy agreement or a rent book showing your rent');
    if (radio('work') === 'yes') items.push('Your last 2 monthly or 5 weekly payslips');
    if (radio('partner') === 'yes') items.push("Your partner's proof of identity");
    if (radio('nondeps') === 'yes') items.push('Proof of income for each other adult, if they will share it');
    items.push('Bank statements for the last 2 months');
    $('#evidence-list').innerHTML = items.map((t) => `<li>${t}</li>`).join('');
  }

  // ---------- mock address lookup ----------
  // Any valid UK postcode finds a short list of addresses. Two lookups fail on purpose: their errors are
  // not in the specs, so the ghost rewrites them live through the serverless endpoint.
  const STREETS = ['Station Road', 'Church Street', 'Victoria Road', 'Park Avenue', 'Mill Lane', 'Queens Road', 'Grange Close', 'Elm Grove'];
  const TOWNS = { E: 'London', EC: 'London', N: 'London', NW: 'London', SE: 'London', SW: 'London', W: 'London', WC: 'London', M: 'Manchester', B: 'Birmingham', L: 'Liverpool', LS: 'Leeds', S: 'Sheffield', BS: 'Bristol', NG: 'Nottingham', NE: 'Newcastle upon Tyne', CF: 'Cardiff', G: 'Glasgow', EH: 'Edinburgh', LE: 'Leicester', CB: 'Cambridge', OX: 'Oxford', BN: 'Brighton' };
  $('#find-address').addEventListener('click', async () => {
    touch();
    const btn = $('#find-address');
    const sel = $('#address-select');
    const pc = $('#postcode').value.trim().toUpperCase();
    setError('address-select', '');
    if (check('postcode')) { $('#postcode').focus(); return; }
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = 'Searching…';
    sel.innerHTML = '<option value="">Searching…</option>';
    await new Promise((r) => setTimeout(r, 650));
    btn.removeAttribute('aria-busy');
    btn.textContent = 'Find address';
    const tidy = pc.replace(/\s+/g, '').replace(/(\w{3})$/, ' $1');
    const area = tidy.match(/^[A-Z]+/)[0];
    if (area === 'ZZ') {
      sel.innerHTML = '<option value="">No addresses</option>'; sel.disabled = true;
      setError('address-select', 'GAZ-503: Gazetteer service timeout (upstream LLPG)');
      return;
    }
    if (['BT', 'JE', 'GY', 'IM'].includes(area)) {
      // Northern Ireland, the Channel Islands and the Isle of Man run their own housing help.
      sel.innerHTML = '<option value="">No addresses</option>'; sel.disabled = true;
      setError('address-select', 'LLPG-0042: UPRN not resolvable within authority boundary');
      return;
    }
    let h = 0; for (const c of tidy) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const street = STREETS[h % STREETS.length];
    const town = TOWNS[area] ? `${TOWNS[area]} ` : '';
    const n = 4 + (h % 4);
    sel.innerHTML = `<option value="">${n} addresses found</option>` + Array.from({ length: n }, (_, i) => `<option>${(i + 1) * 2 + (h % 3)} ${street}, ${town}${tidy}</option>`).join('');
    sel.disabled = false;
    sel.focus();
  });
  $('#address-select').addEventListener('change', () => setError('address-select', ''));

  // ---------- evidence upload ----------
  $('#evidence').addEventListener('change', (e) => {
    touch();
    const files = [...e.target.files];
    $('#file-list').innerHTML = files.map((f) => `<li>${f.name.replace(/[<>&]/g, '')} · ${(f.size / 1024).toFixed(0)} KB</li>`).join('');
    check('evidence');
  });

  // ---------- progress: side nav on desktop, step bar on phones ----------
  const SECS = { about: '#s-about', household: '#s-household', home: '#s-home', money: '#s-money', declare: '#s-evidence' };
  const NAMES = { about: 'About you', household: 'Your household', home: 'Your home', money: 'Money', declare: 'Documents and send' };
  const touched = new Set();
  form.addEventListener('input', (e) => markTouched(e.target), true);
  form.addEventListener('change', (e) => markTouched(e.target), true);
  function markTouched(el) {
    const sec = el.closest('#s-about, #s-eligibility, #s-household, #s-home, #s-money, #s-evidence, #s-declare');
    if (sec) touched.add({ 's-eligibility': 'about', 's-about': 'about', 's-household': 'household', 's-home': 'home', 's-money': 'money', 's-evidence': 'declare', 's-declare': 'declare' }[sec.id]);
  }
  function progress() {
    for (const sec of Object.keys(SECS)) {
      const keys = Object.keys(V).filter((k) => SECTION_OF[k] === sec);
      const ok = touched.has(sec) && keys.every((k) => !V[k]());
      $(`.progress a[data-sec="${sec}"]`)?.classList.toggle('done', ok);
      $(`.segs i[data-sec="${sec}"]`)?.classList.toggle('on', ok);
    }
  }
  function setCurrent(sec) {
    $$('.progress a').forEach((a) => { if (a.dataset.sec === sec) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
    $$('.segs i').forEach((i) => i.classList.toggle('now', i.dataset.sec === sec));
    const keys = Object.keys(SECS);
    $('#stepbar-count').textContent = `Step ${keys.indexOf(sec) + 1} of ${keys.length}`;
    $('#stepbar-name').textContent = NAMES[sec];
  }
  // The current step is the last section whose top has passed a line a third of the way down the screen.
  // Worked out from positions on every scroll, so a fast jump (the error summary, a link) can't leave it stale.
  let lastSec = '';
  function syncCurrent() {
    const line = window.innerHeight * 0.35;
    let cur = 'about';
    for (const [k, sel] of Object.entries(SECS)) {
      const el = $(sel);
      if (el && !el.closest('[hidden]') && el.getBoundingClientRect().top <= line) cur = k;
    }
    if (cur !== lastSec) { lastSec = cur; setCurrent(cur); }
  }
  let scrollRaf = 0;
  window.addEventListener('scroll', () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; syncCurrent(); }); }, { passive: true });
  window.addEventListener('resize', syncCurrent);
  syncCurrent();

  // ---------- draft: answers survive a refresh in this tab ----------
  const DRAFT = 'rentwise.draft.v1';
  const draftFields = () => $$('#claim input, #claim select, #claim textarea').filter((el) => el.type !== 'file' && (el.id || el.name));
  function saveDraft() {
    const data = {};
    for (const el of draftFields()) {
      if (el.type === 'radio') { if (el.checked) data['r:' + el.name] = el.value; }
      else data['f:' + el.id] = el.type === 'checkbox' ? el.checked : el.value;
    }
    try { sessionStorage.setItem(DRAFT, JSON.stringify(data)); } catch { /* storage blocked: the form still works */ }
  }
  function loadDraft() {
    let data;
    try { data = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); } catch { data = null; }
    if (!data) return false;
    for (const el of draftFields()) {
      if (el.type === 'radio') { if (data['r:' + el.name] !== undefined) el.checked = data['r:' + el.name] === el.value; continue; }
      const v = data['f:' + el.id];
      if (v === undefined) continue;
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
      markTouched(el);
    }
    return true;
  }
  const clearDraft = () => { try { sessionStorage.setItem(DRAFT, 'null'); } catch { /* ignore */ } };
  let draftTimer = 0;
  const queueDraft = () => { clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 250); };
  form.addEventListener('input', queueDraft);
  form.addEventListener('change', queueDraft);

  // ---------- submit ----------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    touch();
    route();
    const problems = [];
    for (const key of Object.keys(V)) if (check(key)) problems.push(key);
    const summary = $('#error-summary');
    if (problems.length) {
      $('#error-summary-list').innerHTML = problems.map((k) => `<li><a href="#${firstInput(k)}">${LABELS[k]}</a></li>`).join('');
      summary.hidden = false;
      summary.focus();
      summary.scrollIntoView({ block: 'start' });
      progress();
      return;
    }
    summary.hidden = true;
    finish();
  });
  function firstInput(k) {
    return { dob: 'dob-day', spa: 'spa-yes', work: 'work-yes' }[k] || k;
  }
  $('#error-summary-list').addEventListener('click', (e) => {
    const a = e.target.closest('a'); if (!a) return;
    e.preventDefault();
    const el = $(a.getAttribute('href'));
    el?.focus(); el?.scrollIntoView({ block: 'center' });
  });

  function finish() {
    $('#submit').disabled = true;
    clearDraft();
    const secs = Math.max(1, Math.round((Date.now() - (metrics.start || Date.now())) / 1000));
    const rewritten = document.querySelectorAll('[data-familiar-original]').length;
    $('#ref').textContent = 'RW-' + String(Math.floor(1000 + Math.random() * 8999)) + '-' + String(Math.floor(1000 + Math.random() * 8999));
    $('#claim-date').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    form.hidden = true;
    document.body.classList.add('is-done');
    $('#done').hidden = false;
    $('#demo-fill').hidden = true;
    $('#demo-reset').hidden = false;
    $('#done').focus();
    window.scrollTo(0, 0);
    window.Familiar?.tell?.('Sent. Nicely done.', 'Keep your reference somewhere safe. Your council will write to you next.');
    document.dispatchEvent(new CustomEvent('claim:submitted', { detail: { seconds: secs, errors: metrics.errors, rewritten } }));
  }
  const startOver = () => { clearDraft(); window.Familiar?.reset?.(); location.href = location.pathname; };
  $('#again').addEventListener('click', startOver);
  $('#demo-reset').addEventListener('click', startOver);

  // ---------- fill with common mistakes ----------
  // Fills every field the way people really get it wrong, then sends, so every error shows at once.
  $('#demo-fill').addEventListener('click', () => {
    touch();
    const set = (sel, v) => { const el = $(sel); el.value = v; markTouched(el); };
    const pick = (sel) => { const el = $(sel); el.checked = true; markTouched(el); route(); };
    const ymd = (d) => d.toISOString().slice(0, 10);
    set('#full-name', 'ana');                                  // E1002: first name only
    set('#dob-day', '31'); set('#dob-month', '02'); set('#dob-year', '1988'); // DOB-03: no 31 February
    set('#nino', 'QQ 12 34 56');                               // HB-VAL-0113: final letter missing
    pick('#spa-no'); pick('#uc-no');
    pick('#partner-yes');
    set('#partner-name', 'Sam Reed');
    set('#partner-nino', 'QQ 65 43 21 E');                     // HB-VAL-0113P: E is not a valid last letter
    set('#children', 'two');                                   // HH-CNT-3: a word, not a number
    pick('#nd-yes');
    set('#nd-name-1', 'Jordan Reed'); set('#nd-age-1', '17');  // HB-VAL-0224
    set('#nd-income-1', '');                                   // HB-VAL-0221
    set('#postcode', 'SW1A 1A');                               // PC-01: one letter short, so no address (ADR-02)
    pick('input[name="tenure"][value="private"]');
    set('#rent-amount', '725 pcm'); set('#rent-freq', '');     // RNT-01 and RNT-04
    pick('#svc-yes');
    set('#service-amount', '780');                             // RNT-09: bigger than the rent
    const soon = new Date(); soon.setMonth(soon.getMonth() + 1);
    set('#tenancy-start', ymd(soon));                          // TEN-11: in the future
    pick('#work-yes');
    set('#employer', 'Greenway Care'); set('#pay-freq', 'Monthly');
    set('#gross-pay', '');                                     // INC-02: pay left blank
    $$('input[name="ben"]').forEach((b) => { b.checked = b.value === 'cb'; });
    set('#savings', '16,500');                                 // CAP-16K
    try {
      const dt = new DataTransfer();
      dt.items.add(new File(['Tenancy agreement'], 'tenancy-agreement.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
      $('#evidence').files = dt.files;                         // UPL-415: Word file
      $('#evidence').dispatchEvent(new Event('change', { bubbles: true }));
    } catch { /* very old browsers cannot build a FileList */ }
    $('#declare').checked = false;                             // DEC-00
    route();
    $('#demo-reset').hidden = false;
    saveDraft();
    form.requestSubmit();
  });

  if (loadDraft()) $('#demo-reset').hidden = false;
  route();
  progress();
})();
