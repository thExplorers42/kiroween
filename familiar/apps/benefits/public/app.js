// Hollowmere housing benefit claim: conditional sections, validation, mock address lookup.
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

  const V = {
    'full-name': () => ($('#full-name').value.trim() ? '' : 'E1001: Mandatory field not populated'),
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
      const s = Number(clean($('#service-amount').value)), r = Number(clean($('#rent-amount').value));
      return money($('#service-amount').value) && money($('#rent-amount').value) && s > r ? 'RNT-09: Service charge exceeds gross rent' : '';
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
    declare: () => ($('#declare').checked ? '' : 'DEC-00: Declaration not affirmed'),
  };

  const SECTION_OF = {
    'full-name': 'about', nino: 'about', dob: 'about', spa: 'about',
    'partner-nino': 'household', children: 'household', 'nd-age-1': 'household', 'nd-income-1': 'household',
    postcode: 'home', 'address-select': 'home', 'rent-amount': 'home', 'rent-freq': 'home', 'service-amount': 'home', 'tenancy-start': 'home',
    work: 'money', 'gross-pay': 'money', savings: 'money', declare: 'declare',
  };
  const LABELS = {
    'full-name': 'Full name', nino: 'National Insurance number', dob: 'Date of birth', spa: 'State Pension age',
    'partner-nino': "Partner's National Insurance number", children: 'Number of children', 'nd-age-1': 'Other adult: age', 'nd-income-1': 'Other adult: income band',
    postcode: 'Postcode', 'address-select': 'Address', 'rent-amount': 'Rent amount', 'rent-freq': 'How often you pay rent', 'service-amount': 'Service charges', 'tenancy-start': 'Tenancy start date',
    work: 'Paid work', 'gross-pay': 'Gross pay', savings: 'Savings', declare: 'Declaration',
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
  const STREETS = ['Lantern Row', 'Old Mill Lane', 'Wychwood Court', 'Candlemas Street', 'Heron Walk', 'Bellfounders Yard', 'St Brannoc Road'];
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
    if (/^HM9/.test(pc)) {
      // Not in the specs on purpose: the ghost rewrites this one live, through the serverless endpoint.
      sel.innerHTML = '<option value="">No addresses</option>'; sel.disabled = true;
      setError('address-select', 'GAZ-503: Gazetteer service timeout (upstream LLPG)');
      return;
    }
    if (!/^HM\d/.test(pc)) {
      sel.innerHTML = '<option value="">No addresses</option>'; sel.disabled = true;
      setError('address-select', 'LLPG-0042: UPRN not resolvable within authority boundary');
      return;
    }
    let h = 0; for (const c of tidy) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const street = STREETS[h % STREETS.length];
    const n = 4 + (h % 4);
    sel.innerHTML = `<option value="">${n} addresses found</option>` + Array.from({ length: n }, (_, i) => `<option>${(i + 1) * 2 + (h % 3)} ${street}, Hollowmere ${tidy}</option>`).join('');
    sel.disabled = false;
    sel.focus();
  });
  $('#address-select').addEventListener('change', () => setError('address-select', ''));

  // ---------- evidence upload ----------
  $('#evidence').addEventListener('change', (e) => {
    touch();
    const files = [...e.target.files];
    const bad = files.find((f) => !/\.(pdf|jpe?g|png)$/i.test(f.name) && !/^(application\/pdf|image\/(jpeg|png))$/.test(f.type));
    const big = files.find((f) => f.size > 10 * 1024 * 1024);
    $('#file-list').innerHTML = files.map((f) => `<li>${f.name.replace(/[<>&]/g, '')} · ${(f.size / 1024).toFixed(0)} KB</li>`).join('');
    setError('evidence', bad ? 'UPL-415: Unsupported media type' : big ? 'UPL-413: Payload exceeds limit' : '');
  });

  // ---------- progress nav ----------
  const touched = new Set();
  form.addEventListener('input', (e) => markTouched(e.target), true);
  form.addEventListener('change', (e) => markTouched(e.target), true);
  function markTouched(el) {
    const sec = el.closest('#s-about, #s-eligibility, #s-household, #s-home, #s-money, #s-evidence, #s-declare');
    if (sec) touched.add({ 's-eligibility': 'about', 's-about': 'about', 's-household': 'household', 's-home': 'home', 's-money': 'money', 's-evidence': 'declare', 's-declare': 'declare' }[sec.id]);
  }
  function progress() {
    const secs = { about: '#s-about', household: '#s-household', home: '#s-home', money: '#s-money', declare: '#s-evidence' };
    for (const [sec] of Object.entries(secs)) {
      const keys = Object.keys(V).filter((k) => SECTION_OF[k] === sec);
      const ok = touched.has(sec) && keys.every((k) => !V[k]());
      $(`.progress a[data-sec="${sec}"]`)?.classList.toggle('done', ok);
    }
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) {
        const id = en.target.id;
        $$('.progress a').forEach((a) => a.removeAttribute('aria-current'));
        $(`.progress a[href="#${id}"]`)?.setAttribute('aria-current', 'step');
      }
    }, { rootMargin: '-40% 0px -55% 0px' });
    ['#s-about', '#s-household', '#s-home', '#s-money', '#s-evidence'].forEach((s) => io.observe($(s)));
  }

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
    const secs = Math.max(1, Math.round((Date.now() - (metrics.start || Date.now())) / 1000));
    const rewritten = document.querySelectorAll('[data-familiar-original]').length;
    $('#ref').textContent = 'HBC-' + new Date().getFullYear() + '-' + String(Math.floor(100000 + Math.random() * 899999));
    $('#claim-date').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    $('#stats').innerHTML = [
      [`${Math.floor(secs / 60)}m ${secs % 60}s`, 'to complete'],
      [String(metrics.errors), metrics.errors === 1 ? 'error met' : 'errors met'],
      [String(metrics.fields.size), 'fields that pushed back'],
    ].map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join('');
    $('.layout').hidden = true;
    $('.intro').hidden = true;
    $('#done').hidden = false;
    $('#done').focus();
    window.scrollTo(0, 0);
    window.Familiar?.tell?.('Sent. I’ll file it myself.', `That's your claim in. Keep the reference handy. If anyone asks, tell them Edith helped.`);
    document.dispatchEvent(new CustomEvent('claim:submitted', { detail: { seconds: secs, errors: metrics.errors, rewritten } }));
  }
  $('#again').addEventListener('click', () => { location.href = location.pathname; });

  // ---------- demo controls ----------
  $('#demo-fill').addEventListener('click', () => {
    const set = (sel, v) => { const el = $(sel); el.value = v; };
    const pick = (sel) => { const el = $(sel); el.checked = true; };
    set('#full-name', '');
    set('#dob-day', '31'); set('#dob-month', '02'); set('#dob-year', '1988');
    set('#nino', 'QQ 12 34 56');
    pick('#spa-no'); pick('#uc-no');
    pick('#partner-yes'); set('#partner-name', 'Sam Reed'); set('#partner-nino', 'QQ123456C');
    set('#children', '2');
    pick('#nd-yes'); set('#nd-name-1', 'Jordan Reed'); set('#nd-age-1', '17'); set('#nd-income-1', '');
    set('#postcode', 'HM1 4Q');
    pick('input[name="tenure"][value="private"]');
    route();
    set('#rent-amount', '725 pcm'); set('#rent-freq', '');
    pick('#svc-no');
    pick('#work-yes'); route();
    set('#employer', 'Hollowmere Library'); set('#gross-pay', '');
    set('#savings', '16,500');
    $('#declare').checked = false;
    route();
    form.requestSubmit();
  });

  const setMode = (after) => {
    $('#demo-before').setAttribute('aria-pressed', String(!after));
    $('#demo-after').setAttribute('aria-pressed', String(after));
    window.Familiar?.plain?.(!after);
  };
  $('#demo-before').addEventListener('click', () => setMode(false));
  $('#demo-after').addEventListener('click', () => setMode(true));
  document.addEventListener('familiar:ready', () => {
    const plain = window.Familiar?.isPlain?.();
    $('#demo-before').setAttribute('aria-pressed', String(!!plain));
    $('#demo-after').setAttribute('aria-pressed', String(!plain));
  });
  $('#demo-reset').addEventListener('click', () => { window.Familiar?.reset?.(); location.href = location.pathname; });

  route();
  progress();
})();
