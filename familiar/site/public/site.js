(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const Art = window.FamiliarArt;

  // ---------- the fold: a printed spec page letter-folds, tips down, and the ghost rises from it ----------
  const stage = $('#stage');
  const tpl = $('#print');
  const offsets = { 'p-top': 0, 'p-mid': -130, 'p-bot': -260 };
  for (const [cls, top] of Object.entries(offsets)) {
    const print = tpl.content.firstElementChild.cloneNode(true);
    print.style.top = top + 'px';
    stage.querySelector(`.${cls} .front`).appendChild(print);
  }
  if (Art) {
    $('#g-stand').innerHTML = Art.ghost('hero');
    $('.logo-mark').innerHTML = Art.glyph();
  }
  // Scale the 340px stage down on narrow screens (a static transform, nothing animates on it).
  const fit = () => { const w = Math.min(340, stage.clientWidth || 340); $('#stage-inner').style.transform = `scale(${w / 340})`; stage.style.setProperty('--k', String(w / 340)); };
  fit();
  addEventListener('resize', fit);

  let timers = [];
  function play() {
    timers.forEach(clearTimeout);
    timers = [];
    stage.classList.remove('f1', 'f2', 'tip', 'up', 'talk');
    if (reduce()) { stage.classList.add('instant', 'f1', 'f2', 'tip', 'up', 'talk'); return; }
    stage.classList.add('instant');
    void stage.offsetWidth;
    stage.classList.remove('instant');
    const at = (ms, cls) => timers.push(setTimeout(() => stage.classList.add(cls), ms));
    at(250, 'f1');     // bottom third folds up over the middle
    at(850, 'f2');     // top third folds down over it
    at(1450, 'tip');   // the folded letter tips back onto the desk
    at(1600, 'up');    // and the ghost rises from the crease
    at(2300, 'talk');  // then unfolds its balloon with a rewritten error
  }
  $('#replay').addEventListener('click', play);
  // Start when the stage is on screen (it is, above the fold on desktop; below the copy on phones).
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); play(); } }, { threshold: 0.15 });
    io.observe(stage);
  } else play();

  // ---------- data: carousel, numbers, app cards ----------
  fetch('data.json').then((r) => r.json()).then((data) => {
    const samples = data.samples || [];
    let i = 0;
    const show = (k) => {
      if (!samples.length) return;
      i = (k + samples.length) % samples.length;
      const s = samples[i];
      $('#b-ghost').textContent = `${s.ghost} · ${s.app === 'shop' ? 'shop demo' : 'benefits demo'}`;
      $('#b-count').textContent = `${i + 1} of ${samples.length}`;
      $('#b-before').textContent = s.original;
      $('#b-quip').textContent = s.quip;
      $('#b-fix').textContent = s.fix;
      $('#b-src').textContent = `from .kiro/specs/${s.spec.split(':')[0]} · criterion ${s.spec.split(':')[1]}`;
    };
    $('#prev').addEventListener('click', () => show(i - 1));
    $('#next').addEventListener('click', () => show(i + 1));
    show(0);

    $('#stats').innerHTML = data.apps.map((a) => {
      const m = a.audit;
      const metric = (name, before, after, unit = '%', better = 'up') => `
        <div class="metric"><span>${name}</span><b><span class="from">${before}${unit}</span> → <span class="to">${after}${unit}</span></b>
        <div class="strip" aria-hidden="true"><i class="b" style="width:${Math.max(2, before)}%"></i><i style="width:${Math.max(2, after)}%"></i></div></div>`;
      return `<article class="card stat-card"><h3>${esc(a.ghost)} <small>${esc(a.label)} · ${a.errors} errors</small></h3>
        ${metric('Say what to do next', m.actionableBefore, m.actionableAfter)}
        ${metric('Lead with a validator code', m.codeLedBefore, m.codeLedAfter)}
        ${metric('Reading ease (Flesch)', m.easeBefore, m.easeAfter, '')}
      </article>`;
    }).join('');

    const blurbs = {
      benefits: 'Conditional sections, council jargon and validator codes like HB-VAL-0113. Edith, a retired benefits officer folded from paper, walks you through it.',
      shop: 'Cart, delivery and test-mode payment with declines, expired cards and bad postcodes. Wick haunts the stockroom.',
    };
    $('#app-grid').innerHTML = data.apps.map((a) => `
      <a class="card app-card" href="${a.url}">
        <p class="who"><span>${esc(a.ghost)}</span></p>
        <h3>${esc(a.name)}</h3>
        <p>${esc(blurbs[a.key] || '')}</p>
        <div class="chips"><span>${a.tour} tour stops</span><span>${a.hints - a.tour} hint-only requirements</span><span>${a.errors} spec'd errors</span><span>${a.glossary} glossary terms</span></div>
        <span class="go">Open the ${a.key === 'shop' ? 'checkout' : 'form'} →</span>
      </a>`).join('');
  }).catch(() => {});

  // ---------- try it: validation errors are spec'd (site/.kiro/specs/landing), so Wisp rewrites them too ----------
  const input = $('#try-input');
  const err = $('#try-input-error');
  const out = $('#try-out');
  const setErr = (msg) => {
    if (!msg) { err.hidden = true; err.textContent = ''; input.removeAttribute('aria-invalid'); return; }
    err.hidden = false; err.textContent = msg; input.setAttribute('aria-invalid', 'true');
  };
  input.addEventListener('input', () => setErr(''));
  document.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.sample; setErr(''); $('#try-form').requestSubmit(); }));
  $('#try-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = input.value.trim();
    if (!message) { setErr('TRY-01: Payload empty'); input.focus(); return; }
    if (message.length > 300) { setErr('TRY-02: Payload exceeds 300 chars'); input.focus(); return; }
    setErr('');
    out.hidden = false;
    out.className = 'try-out loading';
    out.innerHTML = `<p class="q">Wisp is reading it…</p>`;
    const btn = $('#try-go');
    btn.disabled = true;
    try {
      const res = await fetch('/api/familiar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message }) });
      const r = await res.json();
      const how = { llm: 'Live rewrite from the LLM', cache: 'Live rewrite (cached)', manifest: 'Known error: rewritten at build time from the spec', offline: 'Offline fallback (deterministic)' }[r.source] || r.source;
      const why = r.reason ? { 'rate-limited': ' because you hit the rate limit', cap: ' because the demo cap is reached', 'no-llm': ' because no model is configured', 'llm-error': ' because the model did not answer in time' }[r.reason] || '' : '';
      out.className = 'try-out';
      out.innerHTML = `<p class="q">${esc(r.quip)}</p><p class="f">${esc(r.fix)}</p><p class="m">${esc(how + why)}. Original: ${esc(message)}</p>`;
    } catch {
      out.className = 'try-out';
      const r = await (window.Familiar?.rewrite?.(message, { offline: true }) || Promise.resolve({ quip: 'The network wandered off.', fix: 'Check your connection and try again.' }));
      out.innerHTML = `<p class="q">${esc(r.quip)}</p><p class="f">${esc(r.fix)}</p><p class="m">Offline fallback: the endpoint could not be reached.</p>`;
    } finally { btn.disabled = false; }
  });

  // Wisp introduces itself once the fold is over and you reach the try-it box, so the two never talk over each other.
  if ('IntersectionObserver' in window) {
    let said = false;
    try { said = localStorage.getItem('familiar:familiar:seen') === '1'; } catch {}
    const io2 = new IntersectionObserver((es) => {
      if (said || !es.some((e) => e.isIntersecting)) return;
      said = true; io2.disconnect();
      setTimeout(() => window.Familiar?.intro?.(), 600);
    }, { threshold: 0.5 });
    io2.observe($('#try'));
  }

  // ---------- copy ----------
  $('#copy').addEventListener('click', async () => {
    const text = $('#install-code').innerText;
    try { await navigator.clipboard.writeText(text); $('#copy').textContent = 'Copied'; } catch { $('#copy').textContent = 'Select it'; }
    setTimeout(() => ($('#copy').textContent = 'Copy'), 1600);
  });
})();
