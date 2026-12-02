// Shared hero demo for the variant mockups: type a wrong postcode, the card crumples, the ghost steps out with the fix.
// States live on the card as data-state: idle | crumple | helped | ok. ?state=helped renders the end state (screenshots).
(() => {
  const card = document.querySelector('[data-demo-card]');
  if (!card) return;
  const input = card.querySelector('[data-demo-input]');
  const form = card.closest('form') || card.querySelector('form');
  const orig = card.querySelector('[data-demo-orig]');
  const raw = card.querySelector('[data-demo-raw]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VALID = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;
  const set = (s) => { card.dataset.state = s; document.documentElement.dataset.demo = s; };

  const check = () => {
    const v = input.value.trim();
    if (!v) { input.focus(); return; }
    if (VALID.test(v)) { input.setAttribute('aria-invalid', 'false'); set('ok'); return; }
    input.setAttribute('aria-invalid', 'true');
    if (reduce) { set('helped'); return; }
    set('crumple'); // the raw error shows for a beat while the card crumples
    setTimeout(() => set('helped'), 900);
  };
  form?.addEventListener('submit', (e) => { e.preventDefault(); check(); });
  document.querySelectorAll('[data-demo-start]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); input.focus(); input.select(); }));
  orig?.addEventListener('click', () => { const open = raw.hidden; raw.hidden = !open; orig.setAttribute('aria-expanded', String(open)); });
  input.addEventListener('input', () => { if (card.dataset.state !== 'idle') set('idle'); });

  if (new URLSearchParams(location.search).get('state') === 'helped') { input.value = 'SW1A1A'; input.setAttribute('aria-invalid', 'true'); set('helped'); }
  else set('idle');
})();
