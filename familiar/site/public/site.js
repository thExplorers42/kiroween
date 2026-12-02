(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- hero: a real form; its errors are spec'd in site/.kiro/specs/landing, so the ghost rewrites them ----------
  const form = $('#hero-form');
  const pc = $('#hero-postcode');
  const err = $('#hero-postcode-error');
  const ok = $('#hero-ok');
  const stage = $('#stage');
  const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i;
  let helpTimer = 0;

  const clear = () => {
    err.hidden = true; err.textContent = ''; pc.removeAttribute('aria-invalid');
    stage.classList.remove('scared', 'helped');
  };
  pc.addEventListener('input', () => { clear(); ok.hidden = true; });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = pc.value.trim();
    clearTimeout(helpTimer);
    const msg = !v ? 'PC-00: Required field missing' : POSTCODE.test(v) ? '' : 'PC-01: Postcode failed validation';
    if (!msg) {
      clear();
      const tidy = v.toUpperCase().replace(/\s+/g, '').replace(/(\w{3})$/, ' $1');
      pc.value = tidy;
      ok.hidden = false;
      ok.textContent = `${tidy} found. On to step 3.`;
      stage.classList.add('helped');
      setTimeout(() => stage.classList.remove('helped'), 1400);
      return;
    }
    ok.hidden = true;
    // The raw error shows first (the ghost lets it sit for a beat), the card flinches, then the ghost rises with the fix.
    err.textContent = msg;
    err.hidden = false;
    pc.setAttribute('aria-invalid', 'true');
    stage.classList.remove('helped');
    stage.classList.add('scared');
    if (!reduced()) { form.classList.remove('crumple'); void form.offsetWidth; form.classList.add('crumple'); }
    helpTimer = setTimeout(() => { stage.classList.remove('scared'); stage.classList.add('helped'); }, reduced() ? 0 : 750);
  });

  // "Type a wrong postcode": types a postcode one letter short, then submits.
  $('#break-it').addEventListener('click', async () => {
    const btn = $('#break-it');
    btn.disabled = true;
    stage.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    pc.focus({ preventScroll: true });
    pc.value = '';
    clear(); ok.hidden = true;
    for (const ch of 'SW1A1A') { pc.value += ch; if (!reduced()) await wait(90); }
    await wait(reduced() ? 0 : 250);
    form.requestSubmit();
    btn.disabled = false;
  });

  // Hide the corner ghost while the hero's ghost is on screen, so there is only ever one in view.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => document.documentElement.classList.toggle('hero-in', es[0].isIntersecting), { threshold: 0.25 });
    io.observe(stage);
  }

  // ---------- numbers from site/build.mjs ----------
  fetch('data.json').then((r) => r.json()).then((data) => {
    const apps = data.apps || [];
    if (!apps.length) return;
    const n = apps.reduce((s, a) => s + a.errors, 0);
    const avg = (k) => Math.round(apps.reduce((s, a) => s + a.audit[k] * a.errors, 0) / n);
    $('#stats').innerHTML = [
      [`${avg('actionableBefore')}% → ${avg('actionableAfter')}%`, 'say what to do next', `Across all ${n} spec'd errors in both apps.`],
      [`${avg('codeLedBefore')}% → ${avg('codeLedAfter')}%`, 'lead with a code', 'The code is still there, one tap away.'],
      [`${avg('easeBefore')} → ${avg('easeAfter')}`, 'reading ease', 'Flesch score. 60 and up is plain English.'],
    ].map(([b, s, p]) => `<div class="stat"><b>${esc(b)}</b><small>${esc(s)}</small><p>${esc(p)}</p></div>`).join('');
  }).catch(() => { $('#stats').hidden = true; });

  // ---------- try it on your own error ----------
  const input = $('#try-input');
  const terr = $('#try-input-error');
  const out = $('#try-out');
  const setErr = (msg) => {
    if (!msg) { terr.hidden = true; terr.textContent = ''; input.removeAttribute('aria-invalid'); return; }
    terr.hidden = false; terr.textContent = msg; input.setAttribute('aria-invalid', 'true');
  };
  input.addEventListener('input', () => setErr(''));
  document.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.sample; setErr(''); $('#try-form').requestSubmit(); }));
  const render = (message, r, how) => {
    out.className = 'try-out';
    out.innerHTML = `<div class="col before"><span class="tag">Your app says</span>${esc(message)}</div>
      <div class="col after"><span class="tag">Your users read</span><b>${esc(r.quip)}</b>${esc(r.fix)}<span class="src">${esc(how)}</span></div>`;
  };
  $('#try-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = input.value.trim();
    if (!message) { out.hidden = true; setErr('TRY-01: Payload empty'); input.focus(); return; }
    if (message.length > 300) { out.hidden = true; setErr('TRY-02: Payload exceeds 300 chars'); input.focus(); return; }
    setErr('');
    out.hidden = false;
    out.className = 'try-out loading';
    out.innerHTML = `<div class="col after">Reading it…</div>`;
    const btn = $('#try-go');
    btn.disabled = true;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch('/api/familiar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message }), signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const r = await res.json();
      const how = { llm: 'Live rewrite', cache: 'Live rewrite (cached)', manifest: 'Known error, rewritten from the spec', offline: 'Offline rewrite' }[r.source] || 'Rewrite';
      render(message, r, how);
    } catch {
      const r = await (window.Familiar?.rewrite?.(message, { offline: true }) || Promise.resolve({ quip: 'The network wandered off.', fix: 'Check your connection and try again.' }));
      render(message, r, 'Offline rewrite');
    } finally { btn.disabled = false; }
  });

  // ---------- copy buttons ----------
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    const text = $(b.dataset.copy).innerText.trim() + '\n';
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; }
    catch {
      const r = document.createRange(); r.selectNodeContents($(b.dataset.copy));
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = 'Selected';
    }
    setTimeout(() => (b.textContent = 'Copy'), 1600);
  }));
})();
