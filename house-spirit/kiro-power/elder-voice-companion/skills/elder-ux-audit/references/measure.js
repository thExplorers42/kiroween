() => {
  const out = { small: [], text: [] };
  const els = document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="radio"], [role="tab"]');
  for (const el of els) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 40);
    if (r.width < 64 || r.height < 64) out.small.push({ name, w: Math.round(r.width), h: Math.round(r.height) });
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode;
    const t = n.textContent.trim();
    if (!t || !n.parentElement) continue;
    const cs = getComputedStyle(n.parentElement);
    const r = n.parentElement.getBoundingClientRect();
    if (r.width === 0 || cs.visibility === 'hidden') continue;
    const px = parseFloat(cs.fontSize);
    if (px < 22) out.text.push({ text: t.slice(0, 40), px });
  }
  return out;
}
