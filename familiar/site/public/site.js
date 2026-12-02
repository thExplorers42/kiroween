(async function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let data;
  try { data = await (await fetch('data.json')).json(); } catch { return; }

  // ---------- hero carousel: spec criterion -> what the ghost shows ----------
  const samples = data.samples;
  let i = 0, timer;
  const label = (f) => (f || '#field').replace('#', '').replace(/-/g, ' ').replace(/\b(nino)\b/i, 'NINO').replace(/^\w/, (c) => c.toUpperCase());
  function render(k) {
    const s = samples[(k + samples.length) % samples.length];
    const cause = (s.cause || '').replace(/\.$/, '');
    const sys = s.app === 'shop' ? 'Checkout' : 'Form';
    $('#spec-path').textContent = s.file;
    $('#spec-text').innerHTML =
      `<span class="k">IF</span> ${esc(cause.charAt(0).toLowerCase() + cause.slice(1))}, <span class="k">THEN THE</span> ${sys} <span class="k">SHALL</span> show the error\n<span class="s">"${esc(s.original)}"</span>\n  <span class="f">- Fix:</span> ${esc(s.authorFix)}\n  <span class="f">- Field:</span> ${esc(s.field)}`;
    $('#ui-label').textContent = label(s.field);
    $('#ui-before').textContent = s.original;
    $('#ui-ghost').textContent = s.ghost;
    $('#ui-quip').textContent = s.quip;
    $('#ui-fix').textContent = s.fix;
    $('#counter').textContent = `${((k % samples.length) + samples.length) % samples.length + 1} of ${samples.length}`;
    for (const el of [$('.err-after'), $('#spec-text')]) { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }
  }
  const go = (d) => { i += d; render(i); restart(); };
  const restart = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => { i++; render(i); }, 5200); };
  $('#prev').addEventListener('click', () => go(-1));
  $('#next').addEventListener('click', () => go(1));
  $('.compile').addEventListener('mouseenter', () => clearInterval(timer));
  $('.compile').addEventListener('mouseleave', restart);
  $('.compile').addEventListener('focusin', () => clearInterval(timer));
  render(0); restart();

  // ---------- numbers ----------
  $('#stats').innerHTML = data.apps.map((a) => {
    const m = a.audit;
    const metric = (name, before, after, unit = '%', max = 100) => `
      <div class="metric"><span>${name}</span><b><span class="from">${before}${unit}</span> → <span class="to">${after}${unit}</span></b>
      <div class="bar" aria-hidden="true"><i class="b" style="width:${Math.max(2, (before / max) * 100)}%"></i></div>
      <div class="bar" aria-hidden="true"><i style="width:${Math.max(2, (after / max) * 100)}%"></i></div></div>`;
    return `<article class="stat-card"><h3>${esc(a.ghost)} <small>${esc(a.label)} · ${a.errors} errors</small></h3>
      ${metric('Tell you what to do next', m.actionableBefore, m.actionableAfter)}
      ${metric('Lead with a validator code', m.codeLedBefore, m.codeLedAfter)}
      ${metric('Reading ease (Flesch)', m.easeBefore, m.easeAfter, '', 100)}
    </article>`;
  }).join('');

  // ---------- app cards ----------
  const blurbs = {
    benefits: 'Conditional sections, council jargon and validator codes like HB-VAL-0113. Edith, a retired benefits officer, walks you through it.',
    shop: 'Cart, delivery and test-mode payment with declines, expired cards and bad postcodes. Wick haunts the stockroom.',
  };
  $('#app-grid').innerHTML = data.apps.map((a) => `
    <a class="app-card" href="${a.url}">
      <span class="who">${esc(a.ghost)} · ${esc(a.tagline || '')}</span>
      <h3>${esc(a.name)}</h3>
      <p>${esc(blurbs[a.key] || '')}</p>
      <div class="chips"><span>${a.tour} tour stops</span><span>${a.hints - a.tour} hint-only requirements</span><span>${a.errors} spec'd errors</span><span>${a.glossary} glossary terms</span></div>
      <span class="go">Open the ${a.key === 'shop' ? 'checkout' : 'form'} →</span>
    </a>`).join('');

  // ---------- copy ----------
  $('#copy').addEventListener('click', async () => {
    const text = $('#install-code').innerText;
    try { await navigator.clipboard.writeText(text); $('#copy').textContent = 'Copied'; } catch { $('#copy').textContent = 'Select and copy'; }
    setTimeout(() => ($('#copy').textContent = 'Copy'), 1600);
  });
})();
