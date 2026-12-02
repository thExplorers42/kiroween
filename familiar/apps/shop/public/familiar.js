/* Familiar paper art: the origami ghost and the shapes it folds into.
 * Pure functions that return SVG strings. Shared by the runtime (inlined at build) and the look-target page.
 * Material laws (papercraft skill): flat facets in 3-4 value steps lit from the upper left, faint ink creases,
 * a thin dark-brown cut edge with a pale lip on the lit edges only, matte, no outline glow, cream not white.
 * Colours come from CSS custom properties so a host can match its brand:
 *   --familiar-sheet  base paper colour (default #efe7d8)
 *   --familiar-fold   the tone facets shade toward (default #6a5444)
 *   --familiar-cut    cut-edge ink (default #4a3426)
 *   --familiar-eye    printed eye ink (default #2a1d17)
 */
(function (root) {
  'use strict';
  const fmt = (n) => Math.round(n * 10) / 10;
  const pts = (p) => p.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join(' L');
  const path = (p) => `M${pts(p)}Z`;
  const shift = (p, dx, dy) => p.map(([x, y]) => [x + dx, y + dy]);
  const tone = (k) => (k === 0 ? 'var(--fs)' : k > 0 ? `color-mix(in srgb,var(--fs) ${100 - k}%,#fffaf2)` : `color-mix(in srgb,var(--fs) ${100 + k}%,var(--ff))`);
  const VARS = '--fs:var(--familiar-sheet,#efe7d8);--ff:var(--familiar-fold,#6a5444);--fc:var(--familiar-cut,#4a3426);--fe:var(--familiar-eye,#2a1d17)';

  /** One cut piece: facets, creases, the cut edge and the lit lip. */
  function piece(id, outline, facets, creases = [], extra = '') {
    const lip = `M-20 -20H160V180H-20Z ${path(shift(outline, 1.6, 1.8))}`;
    return `<clipPath id="${id}-c"><path d="${path(outline)}"/></clipPath>
<g clip-path="url(#${id}-c)">
  ${facets.map(([p, k]) => `<path d="${path(p)}" fill="${tone(k)}"/>`).join('')}
  <path d="${path(outline)}" fill="#7a5a3c" opacity=".06" filter="url(#${id}-fibre)"/>
  ${creases.map((c) => `<path d="M${pts(c)}" fill="none" stroke="var(--ff)" stroke-opacity=".28" stroke-width=".8" stroke-linecap="round"/>`).join('')}
  <path d="${lip}" fill-rule="evenodd" fill="#fffaf2" opacity=".8"/>
  ${extra}
</g>
<path d="${path(outline)}" fill="none" stroke="var(--fc)" stroke-width="1.5" stroke-linejoin="round"/>`;
  }

  const fibre = (id) => `<filter id="${id}-fibre" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9 .55" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.4 -.45"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;

  // ---------- the ghost, standing (viewBox 0 0 120 140) ----------
  const G = {
    outline: [[60, 6], [74, 8], [87, 16], [96, 29], [101, 46], [103, 70], [104, 92], [110, 128], [93, 115], [78, 132], [64, 117], [50, 132], [35, 115], [12, 128], [16, 92], [17, 70], [19, 46], [24, 29], [33, 16], [46, 8]],
    facets: [
      [[[60, 6], [46, 8], [33, 16], [24, 29]], 50],
      [[[60, 6], [24, 29], [19, 46], [60, 42]], 36],
      [[[60, 6], [74, 8], [87, 16], [96, 29]], 18],
      [[[60, 6], [96, 29], [101, 46], [60, 42]], 4],
      [[[19, 46], [60, 42], [60, 96], [16, 92], [17, 70]], 26],
      [[[101, 46], [60, 42], [60, 96], [104, 92], [103, 70]], -14],
      [[[16, 92], [60, 96], [64, 117], [50, 132], [35, 115], [12, 128]], 6],
      [[[104, 92], [60, 96], [64, 117], [78, 132], [93, 115], [110, 128]], -28],
    ],
    creases: [[[60, 7], [60, 96], [64, 117]], [[19, 46], [60, 42], [101, 46]], [[16, 92], [60, 96], [104, 92]], [[60, 6], [24, 29]], [[60, 6], [96, 29]]],
  };

  function eyes(cx1, cx2, cy, rx = 6, ry = 8) {
    const eye = (cx, side) => `<g class="fa-eye fa-eye-${side}">
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="var(--fe)"/>
      <ellipse cx="${cx + rx * 0.3}" cy="${cy - ry * 0.35}" rx="${rx * 0.34}" ry="${ry * 0.3}" fill="#fbf6ea"/>
      <rect class="fa-lid" x="${cx - rx - 1.5}" y="${cy - ry - 1.5}" width="${rx * 2 + 3}" height="${ry * 2 + 3}" fill="${tone(22)}" style="transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0)"/>
    </g>`;
    return `<g class="fa-look">${eye(cx1, 'l')}${eye(cx2, 'r')}</g>`;
  }

  function ghost(id = 'fg') {
    const arms = `<g class="fa-arm fa-arm-l" style="transform-box:fill-box;transform-origin:100% 0">${piece(id + 'al', [[22, 57], [5, 80], [20, 86]], [[[[22, 57], [5, 80], [20, 86]], -6]])}</g>
<g class="fa-arm fa-arm-r" style="transform-box:fill-box;transform-origin:0 0">${piece(id + 'ar', [[98, 57], [115, 78], [101, 86]], [[[[98, 57], [115, 78], [101, 86]], -28]])}</g>`;
    const face = `${eyes(46, 73, 60)}
<ellipse cx="37" cy="74" rx="5.5" ry="3.2" fill="#e8a49a" opacity=".75"/><ellipse cx="83" cy="74" rx="5.5" ry="3.2" fill="#d98f86" opacity=".6"/>
<path class="fa-mouth" d="M51 75q8 6.5 16-.5" fill="none" stroke="var(--fe)" stroke-width="2.6" stroke-linecap="round"/>
<ellipse class="fa-mouth-o" cx="59.5" cy="77.5" rx="3.6" ry="4.2" fill="var(--fe)" opacity="0"/>`;
    return `<svg class="fa fa-ghost" viewBox="0 0 120 140" style="${VARS}" aria-hidden="true" focusable="false"><defs>${fibre(id)}${fibre(id + 'al')}${fibre(id + 'ar')}</defs>${arms}${piece(id, G.outline, G.facets, G.creases, face)}</svg>`;
  }

  // ---------- the arrow it folds into (viewBox 0 0 100 56), pointing right ----------
  function arrow(id = 'fa') {
    const outline = [[98, 28], [64, 3], [64, 17], [16, 17], [6, 22], [13, 28], [5, 34], [16, 39], [64, 39], [64, 53]];
    const facets = [
      [[[98, 28], [64, 3], [64, 17], [16, 17], [6, 22], [13, 28]], 34],
      [[[98, 28], [64, 53], [64, 39], [16, 39], [5, 34], [13, 28]], -16],
    ];
    const face = `${eyes(33, 45, 28, 3.4, 4.6)}<path d="M37 34.5q3 2 6 0" fill="none" stroke="var(--fe)" stroke-width="1.5" stroke-linecap="round"/>`;
    return `<svg class="fa fa-arrow" viewBox="0 0 100 56" style="${VARS}" aria-hidden="true" focusable="false"><defs>${fibre(id)}</defs>${piece(id, outline, facets, [[[13, 28], [98, 28]], [[64, 17], [64, 39]]], face)}</svg>`;
  }

  // ---------- crumpled into a ball (viewBox 0 0 120 140, sits on the same base line) ----------
  function crumple(id = 'fc') {
    const o = [[30, 70], [50, 54], [74, 56], [94, 72], [102, 96], [92, 122], [66, 133], [38, 128], [20, 108], [21, 86]];
    const c = [58, 94];
    const fac = o.map((p, i) => [[c, p, o[(i + 1) % o.length]], [30, 6, -14, -26, -8, -30, -16, 4, 22, 36][i]]);
    const face = `${eyes(50, 68, 92, 4.6, 6)}<path d="M54 106q5 3.5 10-1" fill="none" stroke="var(--fe)" stroke-width="2.2" stroke-linecap="round"/>`;
    const creases = [[[50, 54], [58, 94], [92, 122]], [[21, 86], [58, 94], [102, 96]], [[38, 128], [58, 94], [74, 56]]];
    return `<svg class="fa fa-crumple" viewBox="0 0 120 140" style="${VARS}" aria-hidden="true" focusable="false"><defs>${fibre(id)}</defs>${piece(id, o, fac, creases, face)}</svg>`;
  }

  // ---------- the small ghost glyph printed beside a rewritten error (viewBox 0 0 24 26) ----------
  function glyph() {
    const o = [[12, 1.5], [18, 4.5], [20.5, 10], [21, 18], [22, 24.5], [18.5, 22], [15.5, 25], [12.5, 22.5], [9.5, 25], [6.5, 22], [2, 24.5], [3, 18], [3.5, 10], [6, 4.5]];
    return `<svg class="familiar-rw-glyph" viewBox="0 0 24 26" aria-hidden="true" focusable="false"><path d="${path(o)}" fill="#f6efe2" stroke="#4a3426" stroke-width="1.1" stroke-linejoin="round"/><path d="M12 2v20" stroke="#6a5444" stroke-opacity=".3" stroke-width=".7"/><path d="M3.5 10L12 9l8.5 1" fill="none" stroke="#6a5444" stroke-opacity=".3" stroke-width=".7"/><ellipse cx="9" cy="12" rx="1.5" ry="2" fill="#2a1d17"/><ellipse cx="15" cy="12" rx="1.5" ry="2" fill="#2a1d17"/></svg>`;
  }

  // ---------- a little paper bridge over a section that is not there yet (viewBox 0 0 64 30) ----------
  function bridge(id = 'fb') {
    const outline = [[2, 26], [2, 14], [62, 14], [62, 26], [52, 26], [50, 21], [44, 18], [38, 17], [32, 16.6], [26, 17], [20, 18], [14, 21], [12, 26]];
    const facets = [
      [[[2, 14], [62, 14], [62, 18], [2, 18]], 30],
      [[[2, 18], [62, 18], [62, 26], [52, 26], [50, 21], [44, 18], [38, 17], [32, 16.6], [26, 17], [20, 18], [14, 21], [12, 26], [2, 26]], -12],
    ];
    const rail = `<path d="M5 14V8M14 14V8M23 14V8M32 14V8M41 14V8M50 14V8M59 14V8M3 8H61" fill="none" stroke="var(--fc)" stroke-width="1.6" stroke-linecap="round"/>`;
    return `<svg class="fa fa-bridge" viewBox="0 0 64 30" style="${VARS}" aria-hidden="true" focusable="false"><defs>${fibre(id)}</defs>${rail}${piece(id, outline, facets, [[[2, 18], [62, 18]]])}</svg>`;
  }

  root.FamiliarArt = { ghost, arrow, crumple, glyph, bridge };
})(typeof window !== 'undefined' ? window : globalThis);

/*! Familiar v0.1.0 | a mischievous ghost guide compiled from your Kiro specs | MIT */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.customElements?.get('familiar-ghost')) return;

  // ---------- small utilities ----------
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };
  const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '');
  const sentence = (s) => { const t = String(s || '').trim().replace(/\s+/g, ' '); if (!t) return ''; const c = t[0].toUpperCase() + t.slice(1); return /[.!?]$/.test(c) ? c : c + '.'; };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const isVisible = (el) => !!el && el.isConnected && !el.closest('[hidden]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  /** The nearest fixed or sticky ancestor (or the element itself), if any. */
  const pinnedAncestor = (el) => { for (let a = el; a && a !== document.body; a = a.parentElement) { const p = getComputedStyle(a).position; if (p === 'fixed' || p === 'sticky') return a; } return null; };
  /** Bottom edge of fixed or sticky bars pinned to the top of the viewport (not the target's own). */
  const stickyHeaderBottom = (target) => {
    let bottom = 0;
    for (const x of [0.15, 0.5, 0.85]) for (const hit of document.elementsFromPoint(window.innerWidth * x, 2)) {
      if (hit.tagName === 'FAMILIAR-GHOST') continue;
      const pin = pinnedAncestor(hit);
      if (!pin || pin.contains(target)) continue;
      const r = pin.getBoundingClientRect();
      if (r.top <= 4 && r.bottom < window.innerHeight / 2) bottom = Math.max(bottom, r.bottom);
    }
    return bottom;
  };
  const DEFAULT_QUIPS = ['Boo. Small problem.', 'Even ghosts misfill forms.', 'A tiny haunting in this field.', 'Spooky, but fixable.'];

  function matchError(manifest, message) {
    const n = norm(message);
    const list = manifest?.errors || [];
    for (const e of list) if (e.match?.exact === n) return e;
    for (const e of list) if (e.match?.regex) { try { if (new RegExp(e.match.regex, 'i').test(String(message).trim())) return e; } catch {} }
    const code = /^([A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+):/.exec(String(message).trim())?.[1];
    if (code) for (const e of list) if (e.code === code) return e;
    return null;
  }

  function genericFix(message) {
    const raw = String(message);
    // Stack traces and exceptions are the system's fault: never guess a field-level fix from a class name.
    if (/exception|\bat [\w$.]+\(|\.java:\d|traceback|\bnull ?pointer|undefined is not/i.test(raw)) return 'Something went wrong on our side. Wait a moment and try again; nothing you typed is lost.';
    const m = raw.replace(/^\s*(?:error\s*)?[A-Z0-9_x-]{3,}\s*[:\-]\s*/i, '').trim();
    const l = m.toLowerCase();
    const has = (words) => new RegExp('\\b(' + words + ')\\b').test(l);
    if (has('required|mandatory|not populated|missing|empty|blank|cannot be blank|must be provided')) return 'Fill in this field, then continue.';
    if (has('declined?|insufficient|do not honou?r')) return 'Try a different card, or ask your bank to allow the payment.';
    if (has('expired?|expiry')) return 'Check the expiry date, or use a card that has not expired.';
    if (has('postcode|post code|zip|postal code')) return 'Enter the full postcode, like SW1A 1AA.';
    if (has('email|e-mail')) return 'Check the email address has an @ and a domain, like name@example.com.';
    if (has('too long|too many|exceeds?|maximum')) return 'Shorten it to fit the limit.';
    if (has('too short|too few|minimum|at least')) return 'Add a bit more; it is below the minimum.';
    if (has('date')) return 'Check the date, and use the DD/MM/YYYY format.';
    if (has('timeout|timed out|network|unavailable|try again|server') || /0x[0-9a-f]+/.test(l)) return 'Wait a few seconds and try again. Nothing you typed is lost.';
    if (has('invalid|format|not recogni[sz]ed|malformed|incorrect|must match|pattern|regex')) return 'Check the format of this field and try again.';
    return sentence(m) || 'Check this field and try again.';
  }

  // ---------- light DOM styles for rewritten errors and the spotlight ----------
  const LIGHT_CSS = `
.familiar-rw{display:inline;font:inherit;color:inherit}
.familiar-rw{display:inline;overflow-wrap:anywhere}
.familiar-rw-quip{font-style:italic;font-weight:500;color:var(--familiar-quip,#5b3a22)}
html[data-familiar-haunt="full"] .familiar-rw[data-possess]{display:block;transform-origin:50% 0;animation:familiar-unfold 900ms linear(0,0.024,0.087,0.18,0.297,0.431,0.574,0.72,0.861,0.993,1.091,1.124,1.095,1.032,0.971,0.936,0.936,0.964,1.003,1.033,1.043,1.032,1.009,0.986,0.974,0.975,0.987,1.002,1.013,1.016,1.011,1.003,0.995,0.992,0.993,0.996,1,1.002,1.003,1.002,1) both}
@keyframes familiar-unfold{from{transform:perspective(600px) rotateX(-88deg)}to{transform:none}}
.familiar-rw-quip::after{content:" "}
.familiar-rw-glyph{display:inline-block;width:1.05em;height:1.14em;vertical-align:-.2em;margin-inline-end:.32em;filter:drop-shadow(1px 1px 0 rgb(74 44 34/.35))}
.familiar-rw-fix{font-weight:600}
.familiar-rw-orig{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:.25em;margin-left:.4em;padding:.05em .45em;border-radius:999px;font-size:.78em;line-height:1.5;font-weight:500;letter-spacing:.01em;color:inherit;opacity:.72;border:1px solid currentColor;vertical-align:.08em;white-space:nowrap}
@media (max-width:640px){html{scroll-padding-bottom:104px;padding-bottom:var(--familiar-room,104px)}}
html[data-familiar-touring] body{padding-bottom:max(60vh,var(--familiar-tour-room,0px))}
.familiar-rw-orig{position:relative;min-height:26px;padding:.15em .6em;box-sizing:border-box}
.familiar-rw-orig::before{content:"";position:absolute;inset:-10px -6px}
.familiar-rw-orig:hover,.familiar-rw-orig:focus-visible{opacity:1}
.familiar-rw-orig:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.familiar-rw-original{display:block;overflow-wrap:anywhere;margin-top:.3em;font-size:.88em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;opacity:.8}
.familiar-rw-original[hidden]{display:none}
.familiar-rw[data-possess]{position:relative}
html[data-familiar-haunt="calm"] .familiar-rw[data-possess] .familiar-rw-quip{animation:familiar-fade 200ms ease-out both}
html[data-familiar-haunt="full"] .familiar-rw[data-possess] .familiar-rw-glyph{animation:familiar-pop 220ms linear(0,0.384,0.667,0.863,0.986,1.05,1.07,1.061,1.037,1.012,1) both;transform-origin:50% 90%}
@keyframes familiar-fade{from{opacity:0}to{opacity:1}}
@keyframes familiar-pop{from{transform:scale(0)}to{transform:none}}
`;
  function injectLightCss() {
    if (document.getElementById('familiar-light-css')) return;
    const s = document.createElement('style');
    s.id = 'familiar-light-css';
    s.textContent = LIGHT_CSS;
    document.head.appendChild(s);
  }

  // ---------- the paper ghost (art from paper-art.js, bundled ahead of this file) ----------
  const ART = window.FamiliarArt;
  // Papercraft paper springs sampled into linear() easings (papercraft references/web-2d.md section 6).
  const PAPER_UP = 'linear(0,0.024,0.087,0.18,0.297,0.431,0.574,0.72,0.861,0.993,1.091,1.124,1.095,1.032,0.971,0.936,0.936,0.964,1.003,1.033,1.043,1.032,1.009,0.986,0.974,0.975,0.987,1.002,1.013,1.016,1.011,1.003,0.995,0.992,0.993,0.996,1,1.002,1.003,1.002,1)';
  const PAPER_DOWN = 'linear(0,-0.02,-0.017,0.003,0.031,0.065,0.105,0.15,0.199,0.251,0.306,0.362,0.419,0.477,0.536,0.594,0.652,0.708,0.764,0.818,0.871,0.922,0.971,0.997,0.989,0.986,0.987,0.991,0.998,1,1,1,1)';
  const POP = 'linear(0,0.384,0.667,0.863,0.986,1.05,1.07,1.061,1.037,1.012,1)';

  const SHADOW_CSS = `
:host{all:initial;position:fixed;z-index:2147483000;inset:auto 0 0 auto;
  --page:var(--familiar-page,#f4ecdc);--ink:var(--familiar-ink,#3b2a1f);--cut:var(--familiar-cut,#4a3426);--muted:var(--familiar-muted,#755539);
  --accent:var(--familiar-accent,#a4512f);--accent-ink:var(--familiar-accent-ink,#fbf6ea);--sh:var(--familiar-shadow,74 44 34);
  --paper-up:${PAPER_UP};--paper-down:${PAPER_DOWN};--pop:${POP};--ease-out:cubic-bezier(0.23,1,0.32,1);
  --cut-edge:inset 1px 1px 0 rgb(251 246 234/.8),0 0 0 1px rgb(74 52 38/.85),1px 1px 0 1px rgb(74 52 38/.85);
  font-family:var(--familiar-font,Georgia,"Iowan Old Style","Times New Roman",serif);color:var(--ink)}
:host([position="bottom-left"]){inset:auto auto 0 0}
*{box-sizing:border-box}
.wrap{position:relative;padding:0 14px 10px;display:flex;flex-direction:column;align-items:flex-end;gap:12px;pointer-events:none}
:host([position="bottom-left"]) .wrap{align-items:flex-start}

/* ghost: a paper standee on the viewport's bottom edge */
.ghost{all:unset;pointer-events:auto;cursor:pointer;position:relative;width:84px;height:98px;display:block;-webkit-tap-highlight-color:transparent;border-radius:12px}
.ghost:focus-visible{outline:2px dashed var(--ink);outline-offset:4px}
.cast{position:absolute;inset:0;filter:drop-shadow(1px 2px 1px rgb(var(--sh)/.45)) drop-shadow(6px 10px 9px rgb(var(--sh)/.22))}
.stand{position:absolute;inset:0;transform-origin:50% 100%;transform:perspective(420px) rotateX(0deg);transition:transform 1000ms var(--paper-up),visibility 0s}
.turn{position:absolute;inset:0;transform-origin:50% 100%}
.fa{width:100%;height:100%;display:block;overflow:visible}
.ball{position:absolute;inset:0;transform-origin:50% 92%;transform:scale(0);visibility:hidden}
.ghost[data-pose="down"] .stand,.ghost[data-pose="ball"] .stand{transform:perspective(420px) rotateX(89deg);transition:transform 700ms var(--paper-down),visibility 0s 700ms;visibility:hidden}
.ghost[data-pose="ball"] .stand{transition-duration:250ms,0s;transition-delay:0s,250ms}
.ghost[data-pose="ball"] .ball{visibility:visible;transform:scale(1);transition:transform 220ms var(--pop) 200ms,visibility 0s 200ms}
.ghost .ball{transition:transform 200ms ease-in,visibility 0s 200ms}
.ghost.napping .stand{transform:perspective(420px) translate(10px,30px) rotate(-78deg)}
.zzz{position:absolute;top:10px;right:0;font:italic 600 13px/1 Georgia,serif;color:var(--muted);opacity:0;pointer-events:none}
.ghost.napping .zzz{opacity:1}
.fa-lid{transition:transform 90ms ease-out}
.blink .fa-lid,.ghost[data-mood="wink"] .fa-eye-r .fa-lid{transform:scaleY(1)!important}
.fa-look{transition:transform 160ms linear}
.ghost[data-mood="talk"] .fa-mouth{opacity:0}
.ghost[data-mood="talk"] .fa-mouth-o{opacity:1}
.badge{position:absolute;top:4px;left:0;min-width:20px;height:20px;padding:0 6px;border-radius:4px 6px 5px 7px;background:var(--accent);color:var(--accent-ink);font:700 11px/20px Georgia,serif;text-align:center;box-shadow:var(--cut-edge)}
.badge[hidden]{display:none}

/* motion: full */
:host([data-haunt="full"]) .turn{animation:turn 9s ease-in-out infinite}
:host([data-haunt="full"]) .ghost[data-mood="talk"] .fa-mouth-o{animation:talk 360ms steps(1,end) infinite}
:host([data-haunt="full"]) .ghost[data-mood="cheer"] .cast{animation:hop 900ms var(--paper-up)}
:host([data-haunt="full"]) .ghost[data-mood="alert"] .fa-arm-r,:host([data-haunt="full"]) .ghost[data-mood="wave"] .fa-arm-r{animation:flap 520ms ease-in-out 2}
:host([data-haunt="full"]) .ghost[data-mood="spin"] .turn{animation:spin 1100ms var(--paper-up)}
:host([data-haunt="full"]) .ghost.napping .zzz{animation:zzz 2.6s ease-in-out infinite}
@media (hover:hover) and (pointer:fine){:host([data-haunt="full"]) .ghost:not(.napping):hover .stand{transform:perspective(420px) rotateX(-8deg);transition:transform 600ms var(--paper-up)}}
/* motion: calm and off. No idle motion, no crumple; folds become fades (calm) or instant (off) */
:host([data-haunt="calm"]) .stand,:host([data-haunt="calm"]) .ball{transition:opacity 150ms ease!important}
:host([data-haunt="calm"]) .ghost[data-pose="down"] .stand{transform:none;opacity:0;visibility:hidden;transition:opacity 150ms ease,visibility 0s 150ms!important}
:host([data-haunt="off"]) .stand,:host([data-haunt="off"]) .ball,:host([data-haunt="off"]) .fa-lid,:host([data-haunt="off"]) .fa-look{transition:none!important}
:host([data-haunt="off"]) .ghost[data-pose="down"] .stand{transform:none;visibility:hidden}

/* the speech balloon: a cream card that unfolds from its bottom crease */
.bubble{pointer-events:auto;position:relative;overflow-wrap:anywhere;width:min(352px,calc(100vw - 28px));max-height:min(68vh,560px);overflow:auto;overscroll-behavior:contain;
  background:var(--page);color:var(--ink);border-radius:4px 7px 5px 8px;padding:14px 16px 14px;
  box-shadow:var(--cut-edge),2px 3px 2px rgb(var(--sh)/.4),10px 14px 22px rgb(var(--sh)/.22);transform-origin:80% 100%}
.bubble::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:.05;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9 .6' numOctaves='2' seed='7'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)'/%3E%3C/svg%3E")}
.tail{position:absolute;right:34px;bottom:-12px;width:22px;height:13px;pointer-events:none;filter:drop-shadow(0 1px 0 rgb(74 52 38/.85)) drop-shadow(2px 3px 2px rgb(var(--sh)/.3))}
.tail i{position:absolute;inset:0;background:linear-gradient(135deg,var(--page) 50%,color-mix(in srgb,var(--page) 86%,#6a5444) 50%);clip-path:polygon(0 0,100% 0,72% 100%)}
:host([position="bottom-left"]) .tail{right:auto;left:34px}
.wrap.touring .tail{display:none}
@media (max-width:640px){.wrap.touring .bubble{max-height:min(42vh,560px)}}
.bubble[hidden]{display:none}
.bubble.enter{animation:fade-in 150ms ease-out both}
:host([data-haunt="full"]) .bubble.enter{animation:unfold 700ms var(--paper-up) both}
.bubble.leave{animation:fade-out 140ms ease-out both}
:host([data-haunt="full"]) .bubble.leave{animation:fold 450ms var(--paper-down) both}
.bubble.instant,:host([data-haunt="off"]) .bubble.enter,:host([data-haunt="off"]) .bubble.leave{animation:none!important}
.head{display:flex;align-items:center;gap:10px;margin-bottom:4px}
.name{font:600 11px/1 Georgia,serif;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.meta{font:italic 400 13px/1 Georgia,serif;color:var(--muted);font-variant-numeric:tabular-nums}
.x{all:unset;cursor:pointer;margin-left:auto;width:40px;height:40px;margin:-10px -10px -10px auto;display:grid;place-items:center;border-radius:6px;color:var(--muted);font:400 24px/1 Georgia,serif;transition:color 150ms ease,background-color 150ms ease}
.x:hover{color:var(--ink);background:rgb(74 52 38/.07)}
.x:focus-visible{outline:2px dashed var(--ink);outline-offset:-4px}
h2{all:unset;display:block;font:600 18px/1.28 Georgia,serif;margin:6px 0 6px;outline:none;text-wrap:balance;color:var(--ink)}
p{margin:0 0 8px;font:400 15px/1.5 Georgia,serif;color:var(--ink);text-wrap:pretty}
p.why{color:var(--muted);font-style:italic}
.bridge{display:block;width:64px;height:30px;margin:0 0 6px;filter:drop-shadow(1px 2px 1px rgb(var(--sh)/.35))}
.bridge .fa{width:100%;height:100%}
p.cond{font-size:14px;background:color-mix(in srgb,var(--page) 82%,#c9a66b);border-radius:3px 5px 4px 6px;padding:8px 10px;box-shadow:inset 0 0 0 1px rgb(74 52 38/.25)}
ul{margin:4px 0 10px;padding:0 0 0 18px;font:400 14.5px/1.5 Georgia,serif}
li{margin:3px 0}
li::marker{color:var(--accent)}
dl{margin:6px 0 10px;font:400 14.5px/1.45 Georgia,serif}
dt{font-weight:600;margin-top:8px}
dd{margin:2px 0 0;color:var(--ink)}
.src{display:flex;align-items:center;gap:6px;margin:10px 0 0;font:500 12px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted)}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center;position:sticky;bottom:-14px;margin-bottom:-14px;padding:10px 0 14px;background:var(--page);z-index:1}
.btn{all:unset;cursor:pointer;font:600 12px/1 Georgia,serif;letter-spacing:.14em;text-transform:uppercase;padding:14px 14px;border-radius:3px 4px 3px 5px;
  background:color-mix(in srgb,var(--page) 90%,#c9a66b);color:var(--ink);box-shadow:var(--cut-edge),1px 2px 0 color-mix(in srgb,var(--page) 70%,#6a5444),2px 3px 2px rgb(var(--sh)/.3);
  transition:transform 80ms ease-out,box-shadow 80ms ease-out}
.btn:active{transform:translate(1px,2px);box-shadow:var(--cut-edge),0 0 0 transparent,1px 1px 1px rgb(var(--sh)/.4)}
.btn:focus-visible{outline:2px dashed var(--ink);outline-offset:3px}
.btn.primary{background:var(--accent);color:var(--accent-ink)}
.btn.ghosty{background:none;box-shadow:none;color:var(--muted);padding-left:8px;padding-right:8px;text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgb(74 52 38/.3)}
@media (hover:hover) and (pointer:fine){.btn:not(.ghosty):hover{transform:translateY(-1px)}.btn.ghosty:hover{color:var(--ink)}}
.dots{display:flex;gap:5px;margin-left:auto;align-self:center}
.dot{width:7px;height:7px;border-radius:2px 3px 2px 3px;background:rgb(74 52 38/.18)}
.dot.on{background:var(--accent)}
.haunt{display:flex;align-items:center;gap:8px;margin-top:12px;padding-top:12px;border-top:1px dashed rgb(74 52 38/.3);font:600 11px/1 Georgia,serif;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.seg{display:inline-flex;gap:4px;margin-left:auto}
.seg button{all:unset;cursor:pointer;padding:9px 11px;border-radius:3px 4px 3px 5px;font:600 11px/1 Georgia,serif;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);box-shadow:inset 0 0 0 1px rgb(74 52 38/.3)}
.seg button[aria-pressed="true"]{background:var(--ink);color:var(--page);box-shadow:none}
.seg button:focus-visible{outline:2px dashed var(--ink);outline-offset:2px}

/* the arrow it folds into, and the inked ring printed round a tour stop */
.pointer{position:fixed;left:0;top:0;width:84px;height:47px;pointer-events:none;z-index:1;visibility:hidden}
.pointer.on,.pointer.folding{visibility:visible}
.aim{position:absolute;inset:0;filter:drop-shadow(1px 2px 1px rgb(var(--sh)/.45)) drop-shadow(6px 9px 8px rgb(var(--sh)/.22))}
.fold-up{position:absolute;inset:0;transform-origin:50% 100%;transform:perspective(300px) rotateX(89deg);visibility:hidden;transition:transform 450ms var(--paper-down),visibility 0s 450ms}
.pointer.on .fold-up{transform:perspective(300px) rotateX(0deg);visibility:visible;transition:transform 900ms var(--paper-up) 250ms,visibility 0s 250ms}
:host([data-haunt="calm"]) .fold-up,:host([data-haunt="off"]) .fold-up{transform:none!important;opacity:0;transition:opacity 150ms ease,visibility 0s 150ms!important}
:host([data-haunt="calm"]) .pointer.on .fold-up,:host([data-haunt="off"]) .pointer.on .fold-up{opacity:1;transition:opacity 150ms ease!important}
:host([data-haunt="off"]) .fold-up{transition:none!important}
.pointer[data-dir="left"] .fa{transform:scaleX(-1)}
.pointer[data-dir="down"] .fa{transform:rotate(90deg)}
.ring{position:fixed;left:0;top:0;pointer-events:none;opacity:0;transition:opacity 100ms ease;overflow:visible}
.ring.on{opacity:1}
.ring rect{fill:none;stroke:rgb(59 42 31/.55);stroke-width:2;stroke-dasharray:8 6;stroke-linecap:round}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

@keyframes turn{0%,62%,100%{transform:perspective(420px) rotateY(0deg)}70%{transform:perspective(420px) rotateY(-6deg)}84%{transform:perspective(420px) rotateY(4deg)}}
@keyframes talk{0%{opacity:1}50%{opacity:0}}
@keyframes hop{0%,100%{transform:none}30%{transform:translateY(-12px)}}
@keyframes flap{0%,100%{transform:none}50%{transform:scaleX(-.35)}}
@keyframes spin{from{transform:perspective(420px) rotateY(0)}to{transform:perspective(420px) rotateY(360deg)}}
@keyframes unfold{from{transform:perspective(900px) rotateX(-62deg)}to{transform:none}}
@keyframes fold{from{transform:none}to{transform:perspective(900px) rotateX(-80deg);visibility:hidden}}
@keyframes fade-in{from{opacity:0}to{opacity:1}}
@keyframes fade-out{from{opacity:1}to{opacity:0}}
@keyframes zzz{0%{transform:translate(0,0);opacity:0}30%{opacity:1}100%{transform:translate(6px,-12px);opacity:0}}
@media (max-width:480px){.wrap{padding:0 10px 8px}.ghost{width:70px;height:82px}.bubble{width:calc(100vw - 20px);max-height:min(50vh,440px)}}
@media (forced-colors:active){.bubble{border:2px solid CanvasText}.ring rect{stroke:Highlight}.seg button[aria-pressed="true"]{outline:2px solid Highlight}}
`;

  class FamiliarGhost extends HTMLElement {
    static get observedAttributes() { return ['manifest']; }

    constructor() {
      super();
      this.manifest = null;
      this.steps = [];
      this.stepIndex = -1;
      this.mode = 'idle'; // idle | tour | offer | menu
      this.errState = new WeakMap();
      this.errCounts = new Map();
      this.errTicks = new Map();
      this.offered = new Set();
      this.rewriteCache = new Map();
      this.lastField = null;
      this.lastActivity = Date.now();
      this.root = this.attachShadow({ mode: 'open' });
      this.root.innerHTML = `<style>${SHADOW_CSS}</style>
<svg class="ring" part="ring" aria-hidden="true"><rect x="2" y="2" rx="12"/></svg>
<div class="pointer" part="pointer" aria-hidden="true"><div class="aim"><div class="fold-up">${ART.arrow('fpa')}</div></div></div>
<div class="wrap">
  <section class="bubble" part="bubble" role="dialog" aria-modal="false" aria-labelledby="fam-title" hidden>
    <div class="head"><span class="name"></span><span class="meta"></span><button class="x" type="button" aria-label="Dismiss the ghost">×</button></div>
    <div class="content"></div>
    <div class="actions"></div>
    <div class="footer"></div>
    <span class="tail" aria-hidden="true"><i></i></span>
  </section>
  <button class="ghost" part="ghost" type="button" aria-haspopup="dialog" aria-expanded="false" data-pose="up"><span class="cast"><span class="stand"><span class="turn">${ART.ghost('fpg')}</span></span><span class="ball">${ART.crumple('fpc')}</span></span><span class="zzz" aria-hidden="true">z z</span><span class="badge" aria-hidden="true" hidden></span></button>
</div>
<div class="sr" role="status" aria-live="polite"></div>`;
      this.$ = (s) => this.root.querySelector(s);
      this.ghostBtn = this.$('.ghost');
      this.bubble = this.$('.bubble');
      this.ring = this.$('.ring');
      this.pointer = this.$('.pointer');
      this.live = this.$('.sr');
    }

    get appKey() { return 'familiar:' + (this.manifest?.app?.name || location.host).toLowerCase().replace(/\W+/g, '-'); }
    get personaName() { return this.manifest?.persona?.name || 'Wisp'; }
    get muted() { return store.get(this.appKey + ':muted') === '1'; }
    get plainErrors() { return store.get(this.appKey + ':plain') === '1'; }
    /** Haunt tier (haunted-ui): full | calm | off. Viewer choice > reduced motion/contrast > attribute > device. */
    resolveHaunt() {
      const saved = store.get('familiar:haunt');
      const mm = (q) => window.matchMedia?.(q).matches;
      let tier = this.getAttribute('motion') || this.getAttribute('haunt') || 'full';
      if ((navigator.hardwareConcurrency || 8) <= 4 && !this.hasAttribute('motion') && !this.hasAttribute('haunt')) tier = 'calm';
      if (mm('(prefers-reduced-motion: reduce)') || mm('(prefers-contrast: more)')) tier = 'off';
      if (saved && ['full', 'calm', 'off'].includes(saved)) tier = saved;
      this.haunt = tier;
      this.setAttribute('data-haunt', tier);
      document.documentElement.setAttribute('data-familiar-haunt', tier);
      return tier;
    }

    setHaunt(tier) {
      store.set('familiar:haunt', tier);
      this.resolveHaunt();
      this.say(`Motion ${tier}.`);
      this.root.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tier === tier)));
    }

    get idleMs() {
      const q = new URLSearchParams(location.search).get('familiar-idle');
      return 1000 * Number(q || this.getAttribute('idle') || 20);
    }

    async connectedCallback() {
      injectLightCss();
      // Look as configuration: paper colour to match the host brand, accent, shadow tint.
      const look = { paper: '--familiar-sheet', accent: '--familiar-accent', 'accent-ink': '--familiar-accent-ink', shadow: '--familiar-shadow', page: '--familiar-page' };
      for (const [attr, prop] of Object.entries(look)) if (this.hasAttribute(attr)) this.style.setProperty(prop, this.getAttribute(attr));
      this.resolveHaunt();
      for (const q of ['(prefers-reduced-motion: reduce)', '(prefers-contrast: more)']) window.matchMedia?.(q).addEventListener?.('change', () => this.resolveHaunt());
      this.ghostBtn.setAttribute('aria-label', 'Ask the ghost guide for help');
      this.ghostBtn.addEventListener('click', () => this.onGhostClick());
      this.$('.x').addEventListener('click', () => this.dismiss());
      this.root.addEventListener('keydown', (e) => this.onKey(e));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !this.bubble.hidden) { this.dismiss(); }
        if (e.altKey && e.shiftKey && (e.key === 'G' || e.key === 'g' || e.code === 'KeyG')) { e.preventDefault(); this.instantNext = true; this.openMenu(true); }
      });
      if (!this.manifest) await this.loadManifest();
      this.start();
    }

    attributeChangedCallback(name, oldV, newV) {
      if (name === 'manifest' && oldV && newV && oldV !== newV) this.loadManifest().then(() => this.start());
    }

    async loadManifest() {
      const src = this.getAttribute('manifest') || '/familiar.manifest.json';
      try {
        const res = await fetch(src, { cache: 'no-cache' });
        this.manifest = await res.json();
      } catch (e) {
        console.warn('[familiar] could not load manifest', src, e);
        this.manifest = { app: { name: document.title }, persona: { name: 'Wisp', quips: DEFAULT_QUIPS }, steps: [], errors: [], glossary: [] };
      }
    }

    /** Full tier only: the ghost's eyes trail the pointer, slightly late, and it peeks now and then. */
    watchPointer() {
      const look = this.ghostBtn.querySelector('.fa-look');
      let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
      const step = () => {
        x += (tx - x) * 0.12; y += (ty - y) * 0.12;
        look.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
        raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.05 ? requestAnimationFrame(step) : 0;
      };
      document.addEventListener('pointermove', (e) => {
        if (this.haunt !== 'full' || this.lookingAt || e.pointerType === 'touch') return;
        const g = this.ghostBtn.getBoundingClientRect();
        const dx = e.clientX - (g.left + g.width / 2), dy = e.clientY - (g.top + g.height / 2);
        const d = Math.hypot(dx, dy) || 1;
        tx = (dx / d) * Math.min(4.5, d / 60); ty = (dy / d) * Math.min(3.5, d / 60);
        if (!raf) raf = requestAnimationFrame(step);
      }, { passive: true });
      // A rare attention loop: first after 40s, then every 70s, never while the user is busy.
      setInterval(() => {
        if (this.haunt !== 'full' || this.muted || this.mode !== 'idle' || document.hidden) return;
        if (Date.now() - this.lastActivity < 8000) return;
        this.react('peek', 1400);
      }, 70000);
    }

    react(mood, ms = 900) {
      if (this.haunt === 'off' || !this.bubble.hidden) return;
      this.setMood(mood);
      clearTimeout(this.moodTimer);
      this.moodTimer = setTimeout(() => this.setMood(''), ms);
    }

    start() {
      if (this.started) return;
      this.started = true;
      this.watchPointer();
      this.blinkLoop();
      this.$('.name').textContent = this.personaName;
      this.ghostBtn.setAttribute('aria-label', `Ask ${this.personaName}, the ghost guide, for help`);
      this.steps = this.manifest.steps || [];
      this.observeErrors();
      this.watchStops();
      this.watchOverlap();
      this.watchIdle();
      if (this.muted) this.ghostBtn.classList.add('napping');
      this.ghostBtn.setAttribute('data-entering', '');
      setTimeout(() => this.ghostBtn.removeAttribute('data-entering'), 800);
      this.dispatchEvent(new CustomEvent('familiar:ready', { bubbles: true, detail: { manifest: this.manifest } }));
      const autostart = this.getAttribute('intro') !== 'off' && !store.get(this.appKey + ':seen') && !this.muted;
      if (autostart) setTimeout(() => { if (this.mode === 'idle') this.intro(); }, Number(this.getAttribute('intro-delay') || 1100));
    }

    // ---------- bubble rendering ----------
    show({ title = '', html = '', meta = '', actions = [], focus = false, mood = 'talk', announce = '', footer = '' }) {
      this.$('.meta').textContent = meta;
      this.$('.footer').innerHTML = footer;
      this.$('.content').innerHTML = (title ? `<h2 id="fam-title" tabindex="-1">${esc(title)}</h2>` : `<h2 id="fam-title" class="sr">${esc(this.personaName)}</h2>`) + html;
      const box = this.$('.actions');
      box.innerHTML = '';
      for (const a of actions) {
        if (a.dots) { const d = document.createElement('div'); d.className = 'dots'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = a.dots.map((on) => `<span class="dot${on ? ' on' : ''}"></span>`).join(''); box.appendChild(d); continue; }
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + (a.kind || '');
        b.textContent = a.label;
        if (a.aria) b.setAttribute('aria-label', a.aria);
        b.addEventListener('click', a.onClick);
        box.appendChild(b);
      }
      const wasHidden = this.bubble.hidden || this.bubble.classList.contains('leave');
      clearTimeout(this.leaveTimer);
      this.bubble.classList.remove('leave', 'enter', 'instant');
      this.bubble.hidden = false;
      const content = this.$('.content');
      content.classList.remove('swap');
      void this.bubble.offsetWidth;
      if (wasHidden) this.bubble.classList.add(this.instantNext ? 'instant' : 'enter');
      else content.classList.add('swap');
      this.instantNext = false;
      this.ghostBtn.setAttribute('aria-expanded', 'true');
      this.setMood(mood);
      clearTimeout(this.moodTimer);
      this.moodTimer = setTimeout(() => this.setMood(''), 1600);
      if (announce) this.say(announce);
      if (focus) {
        const prev = document.activeElement;
        if (prev && prev !== document.body && prev !== this && !this.returnFocus) this.returnFocus = prev;
        const target = typeof focus === 'string' ? this.$(focus) : (box.querySelector('.btn.primary') || this.$('h2'));
        requestAnimationFrame(() => target?.focus({ preventScroll: true }));
      }
    }

    hide() {
      if (!this.bubble.hidden && this.haunt !== 'off') {
        this.bubble.classList.remove('enter', 'instant');
        this.bubble.classList.add('leave');
        clearTimeout(this.leaveTimer);
        this.leaveTimer = setTimeout(() => { this.bubble.hidden = true; this.bubble.classList.remove('leave'); }, 140);
      } else this.bubble.hidden = true;
      this.ghostBtn.setAttribute('aria-expanded', 'false');
      this.mode = 'idle';
      this.pointAt(null);
      this.setMood('');
    }

    say(text) { this.live.textContent = ''; setTimeout(() => { this.live.textContent = text; }, 30); }
    setMood(m) { if (m) this.ghostBtn.dataset.mood = m; else delete this.ghostBtn.dataset.mood; }
    setBadge(n) { const b = this.$('.badge'); b.hidden = !n; b.textContent = n || ''; }

    dismiss() {
      const hadFocus = this.root.activeElement != null;
      const back = this.returnFocus && this.returnFocus.isConnected ? this.returnFocus : null;
      this.returnFocus = null;
      if (this.mode === 'tour') this.endTour(false);
      this.hide();
      store.set(this.appKey + ':seen', '1');
      if (hadFocus) (back || this.ghostBtn).focus({ preventScroll: true });
    }

    onKey(e) {
      if (this.mode !== 'tour') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
    }

    onGhostClick() {
      this.clickCount = (this.clickCount || 0) + 1;
      clearTimeout(this.clickTimer);
      this.clickTimer = setTimeout(() => (this.clickCount = 0), 900);
      if (this.clickCount >= 4) { this.clickCount = 0; this.setMood('spin'); this.show({ title: 'Wheee.', html: `<p>Okay, I'm dizzy now. Was there something you needed?</p>`, actions: this.menuActions(), mood: 'spin' }); return; }
      if (!this.bubble.hidden) { this.dismiss(); return; }
      this.openMenu(true);
    }

    // ---------- intro and menu ----------
    intro() {
      this.mode = 'offer';
      const p = this.manifest.persona || {};
      const n = this.visibleStepCount();
      const greeting = p.greeting || `Boo! I'm ${this.personaName}. I read this app's specs so you don't have to.`;
      this.show({
        title: greeting,
        html: `${p.tagline ? `<p class="why">${esc(p.tagline)}</p>` : ''}<p>I can walk you through this part in ${n} short stop${n === 1 ? '' : 's'}, decode the jargon, and translate the scary error messages.</p>`,
        actions: [
          { label: 'Show me around', kind: 'primary', onClick: () => this.startTour(0) },
          { label: 'I’ll explore alone', onClick: () => { this.dismiss(); this.say(`${this.personaName} will wait in the corner. Press Alt Shift G to call ${this.personaName}.`); } },
        ],
        announce: `${this.personaName}, a ghost guide, offers a tour.`,
      });
    }

    menuActions() {
      const from = this.freshFrom > 0 ? this.freshFrom : 0;
      const acts = [{ label: from ? 'Show me what’s new' : 'Take the tour', kind: 'primary', onClick: () => this.startTour(from) }];
      if (this.manifest.glossary?.length) acts.push({ label: 'Decode the jargon', onClick: () => this.showGlossary() });
      acts.push({ label: this.muted ? 'Wake up' : 'Nap', kind: 'ghosty', aria: this.muted ? 'Wake the ghost up and allow tips' : 'Put the ghost to sleep. It stops offering tips.', onClick: () => this.toggleMute() });
      acts.push({ label: this.plainErrors ? 'Funny errors' : 'Plain errors', kind: 'ghosty', aria: this.plainErrors ? 'Turn funny error messages back on' : 'Show the original error messages only', onClick: () => this.togglePlain() });
      return acts;
    }

    openMenu(focus) {
      this.mode = 'menu';
      this.setBadge(0);
      const field = this.contextField();
      const hint = field ? this.fieldHint(field) : null;
      const html = hint
        ? `<p>You're on <strong>${esc(hint.label)}</strong>.</p>${hint.html}`
        : `<p>${esc(this.manifest.app?.name || 'This app')} has ${this.visibleStepCount()} things worth knowing. I can show you, or decode a word that makes no sense.</p>`;
      const tiers = ['full', 'calm', 'off'];
      const haunt = `<div class="haunt"><span id="fam-haunt-l">Motion</span><div class="seg" role="group" aria-labelledby="fam-haunt-l">${tiers.map((t) => `<button type="button" data-tier="${t}" aria-pressed="${t === this.haunt}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div>`;
      this.show({ title: this.muted ? 'Mmm? I was napping.' : 'Need a hand? I have two.', html, footer: haunt, actions: this.menuActions(), focus, meta: '' });
      this.root.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => this.setHaunt(b.dataset.tier)));
    }

    showGlossary() {
      this.mode = 'menu';
      const g = this.manifest.glossary || [];
      this.show({
        title: 'Words this app assumes you know',
        html: `<dl>${g.map((t) => `<dt>${esc(t.term)}</dt><dd>${esc(t.definition)}</dd>`).join('')}</dl><p class="src">from .kiro/steering</p>`,
        actions: [{ label: 'Got it', kind: 'primary', onClick: () => this.dismiss() }, { label: 'Take the tour', onClick: () => this.startTour(0) }],
        focus: true,
      });
    }

    toggleMute() {
      if (this.muted) { store.del(this.appKey + ':muted'); this.ghostBtn.classList.remove('napping'); this.say(`${this.personaName} is awake.`); this.openMenu(true); }
      else { store.set(this.appKey + ':muted', '1'); this.ghostBtn.classList.add('napping'); this.hide(); this.say(`${this.personaName} is napping and will not offer tips. Select the ghost to wake ${this.personaName}.`); this.ghostBtn.focus(); }
    }

    togglePlain() {
      if (this.plainErrors) store.del(this.appKey + ':plain'); else store.set(this.appKey + ':plain', '1');
      this.refreshErrors(true);
      this.say(this.plainErrors ? 'Error messages are shown as written.' : 'Error messages are rewritten by the ghost.');
      this.openMenu(true);
    }

    // ---------- stepping aside ----------
    /** On a phone the ghost can sit on the field you are typing in or on an error. It steps to the other corner until you move on. */
    watchOverlap() {
      const home = this.getAttribute('position') === 'bottom-left' ? 'bottom-left' : 'bottom-right';
      let raf = 0;
      const check = () => {
        raf = 0;
        if (!this.bubble.hidden || this.mode === 'tour') return;
        const g = this.ghostBtn.getBoundingClientRect();
        if (!g.width) return;
        // Judge overlap at the home corner, so stepping aside cannot flip-flop.
        const side = this.getAttribute('position') === 'bottom-left' ? 'bottom-left' : 'bottom-right';
        const mirror = { left: innerWidth - g.right, right: innerWidth - g.left, top: g.top, bottom: g.bottom };
        const homeBox = side === home ? g : mirror, otherBox = side === home ? mirror : g;
        const blocked = (box) => {
          const hits = (el) => {
            if (!el || el === document.body || el === document.documentElement || el === this) return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom;
          };
          if (hits(document.activeElement)) return true;
          for (const el of document.querySelectorAll('.familiar-rw')) if (hits(el)) return true;
          return false;
        };
        // Step aside only when it helps: a full-width error under both corners leaves the ghost at home.
        const want = blocked(homeBox) && !blocked(otherBox) ? (home === 'bottom-left' ? 'bottom-right' : 'bottom-left') : home;
        if (want !== side) this.setAttribute('position', want);
      };
      const schedule = () => { if (!raf) raf = requestAnimationFrame(check); };
      addEventListener('scroll', schedule, { passive: true });
      addEventListener('resize', schedule, { passive: true });
      document.addEventListener('focusin', schedule);
      document.addEventListener('focusout', schedule);
      this.stepAside = schedule;
    }

    // ---------- new tour stops on multi-step pages ----------
    /** A one-page checkout reveals its later steps as you go. When stops appear that you have not seen, the ghost shows a badge. */
    watchStops() {
      this.knownStops = new Set(this.availableStopIds());
      let t = 0;
      const check = () => { t = 0; this.checkNewStops(); };
      this.stopMo = new MutationObserver(() => { if (!t) t = setTimeout(check, 400); });
      this.stopMo.observe(document.body, { attributes: true, attributeFilter: ['hidden', 'class', 'style', 'open', 'aria-hidden'], childList: true, subtree: true });
    }
    availableStopIds() { return this.steps.filter((s) => s.tour !== false && this.anchorEl(s) && isVisible(this.anchorEl(s))).map((s) => s.id); }
    checkNewStops() {
      const fresh = this.availableStopIds().filter((id) => !this.knownStops.has(id));
      if (!fresh.length) return;
      fresh.forEach((id) => this.knownStops.add(id));
      if (this.muted || this.mode === 'tour' || !this.bubble.hidden) return;
      this.freshFrom = this.steps.findIndex((x) => x.id === fresh[0]);
      this.setBadge(fresh.length);
      this.say(`${fresh.length} new tour stop${fresh.length === 1 ? '' : 's'} here. Press Alt Shift G and choose Show me what’s new.`);
    }

    // ---------- tour ----------
    visibleStepCount() { return this.steps.filter((s) => this.stepAvailable(s)).length; }
    stepAvailable(s) { if (s.tour === false) return false; const el = this.anchorEl(s); return (el && isVisible(el)) || !!s.condition; }
    anchorEl(s) { try { return s.anchor ? document.querySelector(s.anchor) : null; } catch { return null; } }

    startTour(i = 0) {
      this.freshFrom = 0;
      store.set(this.appKey + ':seen', '1');
      this.mode = 'tour';
      this.stepIndex = i - 1;
      this.next(true);
      this.dispatchEvent(new CustomEvent('familiar:tour-start', { bubbles: true }));
    }

    next(focus = true) {
      let i = this.stepIndex + 1;
      while (i < this.steps.length && !this.stepAvailable(this.steps[i])) i++;
      if (i >= this.steps.length) return this.endTour(true);
      this.renderStep(i, focus);
    }

    prev() {
      let i = this.stepIndex - 1;
      while (i >= 0 && !this.stepAvailable(this.steps[i])) i--;
      if (i < 0) return;
      this.renderStep(i, true);
    }

    renderStep(i, focus) {
      this.stepIndex = i;
      const s = this.steps[i];
      const el = this.anchorEl(s);
      const visible = el && isVisible(el);
      const avail = this.steps.map((x, j) => ({ j, ok: this.stepAvailable(x) })).filter((x) => x.ok);
      const pos = avail.findIndex((x) => x.j === i);
      const glossary = this.termsIn(el ? el.textContent : '').slice(0, 1);
      const html = [
        s.body && `<p>${esc(s.body)}</p>`,
        s.why && `<p class="why">${esc(s.why)}</p>`,
        !visible && s.condition && `<p class="cond"><span class="bridge">${ART.bridge('fpb' + i)}</span>${esc(s.condition)}</p>`,
        s.tips?.length && `<ul>${s.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`,
        glossary.length && `<dl>${glossary.map((t) => `<dt>${esc(t.term)}</dt><dd>${esc(t.definition)}</dd>`).join('')}</dl>`,
        `<p class="src">from .kiro/specs/${esc(s.spec)} · requirement ${esc(s.requirement)}</p>`,
      ].filter(Boolean).join('');
      const last = !avail.some((x) => x.j > i);
      this.show({
        title: s.title,
        meta: `${pos + 1} of ${avail.length}`,
        html,
        actions: [
          { label: last ? 'Done' : 'Next', kind: 'primary', onClick: () => this.next(true) },
          ...(pos > 0 ? [{ label: 'Back', onClick: () => this.prev() }] : []),
          { label: 'Skip', kind: 'ghosty', aria: 'Skip the tour', onClick: () => this.endTour(false) },
          { dots: avail.map((x) => x.j === i) },
        ],
        focus: focus ? true : false,
        announce: `Step ${pos + 1} of ${avail.length}: ${s.title}`,
      });
      let target = visible ? el : null;
      if (!visible && el) { let a = el.parentElement; while (a && a !== document.body && !isVisible(a)) a = a.parentElement; if (a && a !== document.body) target = a; }
      this.pointAt(target);
      this.lookAt(visible ? el : null);
      this.dispatchEvent(new CustomEvent('familiar:step', { bubbles: true, detail: { step: s, index: pos } }));
    }

    endTour(completed) {
      this.pointAt(null);
      this.live.textContent = '';
      this.lookAt(null);
      this.dispatchEvent(new CustomEvent('familiar:tour-end', { bubbles: true, detail: { completed } }));
      if (completed) {
        this.mode = 'offer';
        this.show({
          title: 'That’s the whole haunted house.',
          html: `${this.steps.some((x) => x.tour !== false && !this.stepAvailable(x)) ? `<p>More stops appear further on. I'll put a number on my sheet when they do.</p>` : ''}<p>I'll stay in the corner. If you sit on a field for a while or an error keeps coming back, I'll float over with a hint.</p>`,
          actions: [{ label: 'Thanks, ghost', kind: 'primary', onClick: () => this.dismiss() }],
          focus: true, mood: 'wink',
        });
      } else this.hide();
    }

    /** Tour pointer: the ghost folds down and its paper arrow folds up beside the field; an inked ring marks it. */
    pointAt(el) {
      cancelAnimationFrame(this.pointRaf);
      clearTimeout(this.refoldTimer);
      if (!el) {
        this.pointEl = null;
        if (this.pointer.classList.contains('on')) {
          this.pointer.classList.add('folding');
          clearTimeout(this.foldTimer);
          this.foldTimer = setTimeout(() => this.pointer.classList.remove('folding'), 460);
        }
        this.pointer.classList.remove('on');
        this.ring.classList.remove('on');
        this.$('.wrap').classList.remove('touring');
        delete document.documentElement.dataset.familiarTouring;
        this.setPose(this.muted ? 'up' : 'up');
        return;
      }
      const behavior = this.haunt === 'off' || reducedMotion() ? 'auto' : 'smooth';
      // Put the stop near the top of the viewport so the balloon (docked bottom corner) never covers it,
      // below any sticky header, with room above for the paper arrow. A stop that is itself sticky needs no scroll.
      clearTimeout(this.settleTimer);
      // Room below the page so a stop near the end can still scroll clear of the balloon.
      document.documentElement.dataset.familiarTouring = '';
      if (!pinnedAncestor(el)) {
        const narrow = window.innerWidth - el.getBoundingClientRect().width < 200;
        const gapFor = () => Math.max(stickyHeaderBottom(el) + (narrow ? 60 : 16), Math.min(96, window.innerHeight * 0.1));
        window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - gapFor()), behavior });
        // A sticky bar may only pin once the page has scrolled: measure again when the scroll settles.
        this.settleTimer = setTimeout(() => {
          if (this.pointEl !== el) return;
          const off = el.getBoundingClientRect().top - gapFor();
          if (Math.abs(off) > 4) window.scrollBy({ top: off, behavior: 'auto' });
        }, behavior === 'smooth' ? 520 : 30);
      }
      const moved = this.pointEl && this.pointEl !== el && this.pointer.classList.contains('on');
      this.pointEl = el;
      this.$('.wrap').classList.add('touring');
      this.setPose('down');
      if (moved && this.haunt === 'full') {
        // Fold the arrow down at the old field, then up at the new one.
        this.pointer.classList.remove('on');
        this.refoldTimer = setTimeout(() => this.pointer.classList.add('on'), 380);
      } else this.pointer.classList.add('on');
      this.ring.classList.add('on');
      const tick = () => {
        if (!this.pointEl) return;
        const r = this.pointEl.getBoundingClientRect();
        const pad = 8, vw = window.innerWidth;
        this.ring.setAttribute('width', Math.round(r.width + pad * 2 + 4));
        this.ring.setAttribute('height', Math.round(r.height + pad * 2 + 4));
        const rect = this.ring.firstElementChild;
        rect.setAttribute('width', Math.max(0, Math.round(r.width + pad * 2)));
        rect.setAttribute('height', Math.max(0, Math.round(r.height + pad * 2)));
        this.ring.style.transform = `translate3d(${Math.round(r.left - pad - 2)}px, ${Math.round(r.top - pad - 2)}px, 0)`;
        // Arrow: beside the section if there is room (pointing at it), otherwise above it pointing down.
        const W = 84, H = 47, y = Math.round(r.top + Math.min(r.height / 2, 46) - H / 2);
        let x, dir;
        if (r.right + W + 18 < vw) { x = r.right + 12; dir = 'left'; }
        else if (r.left - W - 18 > 0) { x = r.left - W - 12; dir = 'right'; }
        else { x = Math.round(Math.min(vw - W - 8, Math.max(8, r.right - W - 24))); dir = 'down'; }
        const yy = dir === 'down' ? Math.round(r.top - H - 6) : y;
        this.pointer.dataset.dir = dir;
        this.pointer.style.transform = `translate3d(${x}px, ${yy}px, 0)`;
        this.pointRaf = requestAnimationFrame(tick);
      };
      tick();
    }

    setPose(pose) { this.ghostBtn.dataset.pose = pose; }

    /** An error arrived: the paper ghost crumples into a ball, then smooths itself out. Full motion only. */
    crumple() {
      if (this.haunt !== 'full' || this.mode === 'tour' || !this.bubble.hidden || this.muted) return;
      if (Date.now() - (this.lastCrumple || 0) < 3000) return;
      this.lastCrumple = Date.now();
      this.setPose('ball');
      clearTimeout(this.crumpleTimer);
      this.crumpleTimer = setTimeout(() => { if (this.ghostBtn.dataset.pose === 'ball') this.setPose('up'); }, 1150);
    }

    blinkLoop() {
      const next = () => {
        this.blinkTimer = setTimeout(() => {
          if (this.haunt === 'full' && !this.muted && !document.hidden) {
            const targets = [this.ghostBtn, this.pointer];
            targets.forEach((t) => t.classList.add('blink'));
            setTimeout(() => targets.forEach((t) => t.classList.remove('blink')), 130);
          }
          next();
        }, 3200 + Math.random() * 3600);
      };
      next();
    }

    lookAt(el) {
      const eyes = this.ghostBtn.querySelector('.fa-look');
      this.lookingAt = el || null;
      if (!el) { eyes.style.transform = ''; return; }
      const r = el.getBoundingClientRect();
      const g = this.ghostBtn.getBoundingClientRect();
      const dx = r.left + r.width / 2 - (g.left + g.width / 2);
      const dy = r.top + r.height / 2 - (g.top + g.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      eyes.style.transform = `translate(${(dx / d) * 5}px, ${(dy / d) * 4}px)`;
    }

    // ---------- glossary + field hints ----------
    termsIn(text) {
      const t = String(text || '').toLowerCase();
      return (this.manifest.glossary || []).filter((g) => t.includes(g.term.toLowerCase()));
    }

    labelFor(field) {
      const id = field.id;
      const lab = (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) || field.closest('label');
      const txt = lab?.textContent || field.getAttribute('aria-label') || field.name || 'this field';
      return txt.replace(/\s+/g, ' ').replace(/\*|\(required\)|\(optional\)/gi, '').trim();
    }

    stepFor(field) {
      let best = null;
      for (let i = 0; i < this.steps.length; i++) {
        const el = this.anchorEl(this.steps[i]);
        if (el && el.contains(field)) { if (!best || this.anchorEl(this.steps[best.i]).contains(el)) best = { i, s: this.steps[i] }; }
      }
      return best;
    }

    fieldHint(field, { rules: showRules = true } = {}) {
      const label = this.labelFor(field);
      const desc = (field.getAttribute('aria-describedby') || '').split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ');
      const terms = this.termsIn(label + ' ' + desc).slice(0, 2);
      const errs = (this.manifest.errors || []).filter((e) => { try { return e.field && field.matches(e.field); } catch { return false; } });
      const step = this.stepFor(field);
      const parts = [];
      for (const t of terms) parts.push(`<dl><dt>${esc(t.term)}</dt><dd>${esc(t.definition)}</dd></dl>`);
      const rules = [...new Set(errs.map((e) => e.fix).filter(Boolean))].slice(0, 3);
      if (rules.length && showRules) parts.push(`<p class="why">What this field wants:</p><ul>${rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`);
      if (!parts.length && step?.s.tips?.length) parts.push(`<ul>${step.s.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`);
      if (!parts.length && step?.s.body) parts.push(`<p>${esc(step.s.body)}</p>`);
      return { label, html: parts.join(''), step, has: parts.length > 0 };
    }

    contextField() {
      const a = document.activeElement;
      if (a && a.matches?.('input,select,textarea') && !this.contains(a)) return a;
      return this.lastField && this.lastField.isConnected ? this.lastField : null;
    }

    // ---------- stuck detection ----------
    watchIdle() {
      const bump = () => { this.lastActivity = Date.now(); };
      document.addEventListener('focusin', (e) => {
        const t = e.target;
        if (t?.matches?.('input,select,textarea,button') && !this.contains(t) && this.mode === 'idle') {
          const a = t.getBoundingClientRect(), g = this.ghostBtn.getBoundingClientRect();
          const covered = a.right > g.left && a.left < g.right && a.bottom > g.top && a.top < g.bottom;
          if (covered && this.ghostBtn.dataset.pose === 'up') { this.setPose('down'); this.ducked = true; }
          else if (!covered && this.ducked) { this.setPose('up'); this.ducked = false; }
        }
        if (t?.matches?.('input,select,textarea') && !t.closest('familiar-ghost')) { this.lastField = t; bump(); }
      });
      ['input', 'keydown', 'pointerdown', 'change'].forEach((ev) => document.addEventListener(ev, bump, { passive: true, capture: true }));
      // An unrequested offer gets out of the way as soon as the user starts working on the page.
      document.addEventListener('input', (e) => {
        if (this.mode === 'offer' && !this.contains(e.target) && !this.bubble.hidden) { store.set(this.appKey + ':seen', '1'); this.hide(); }
      }, true);
      setInterval(() => {
        if (this.muted || this.mode !== 'idle' || document.hidden) return;
        const f = this.lastField;
        if (!f || !f.isConnected || document.activeElement !== f) return;
        if (Date.now() - this.lastActivity < this.idleMs) return;
        const key = 'idle:' + (f.id || f.name);
        if (this.offered.has(key)) return;
        const filled = f.type === 'checkbox' || f.type === 'radio' ? f.checked : String(f.value || '').trim().length > 0;
        if (filled && f.checkValidity?.()) return;
        const hint = this.fieldHint(f);
        if (!hint.has) return;
        this.offered.add(key);
        this.offerHint(f, hint, 'idle');
      }, 1000);
    }

    offerHint(field, hint, why, extra = '') {
      this.mode = 'offer';
      const quips = {
        idle: [`You've been staring at “${hint.label}” for a while. So have I.`, `“${hint.label}” giving you the chills?`],
        repeat: [`“${hint.label}” is fighting back. Let me help.`, `Same error twice? That's my job, not yours.`],
      }[why];
      const title = quips[hash(hint.label) % quips.length];
      const actions = [];
      if (hint.step) actions.push({ label: 'Explain this section', kind: 'primary', onClick: () => this.startTour(hint.step.i) });
      actions.push({ label: 'Back to the field', kind: hint.step ? '' : 'primary', onClick: () => { this.hide(); field.focus(); } });
      actions.push({ label: 'Nap', kind: 'ghosty', aria: 'Stop offering tips', onClick: () => this.toggleMute() });
      this.show({ title, html: extra + hint.html, actions, mood: 'alert', announce: `${this.personaName} has a hint about ${hint.label}. Press Alt Shift G to open it.` });
      this.dispatchEvent(new CustomEvent('familiar:stuck', { bubbles: true, detail: { field, reason: why } }));
    }

    // ---------- error rewriting ----------
    errorSelector() { return this.getAttribute('errors') || '[data-familiar-error], .field-error, .error-message, [role="alert"]'; }

    observeErrors() {
      if (this.getAttribute('rewrite') === 'off') return;
      // A submit is a fresh attempt: errors that come back unchanged still count towards "stuck".
      this.submitTick = 0;
      document.addEventListener('submit', () => { this.submitTick++; }, true);
      let queued = false;
      const run = () => { queued = false; this.refreshErrors(false); };
      this.mo = new MutationObserver(() => { if (!queued) { queued = true; queueMicrotask(run); } });
      this.mo.observe(document.body, { childList: true, subtree: true, characterData: true });
      run();
    }

    refreshErrors(force) {
      let els;
      try { els = document.querySelectorAll(this.errorSelector()); } catch { return; }
      for (const el of els) {
        if (el.closest('[data-familiar-ignore]') || this.contains(el)) continue;
        const st = this.errState.get(el) || {};
        const text = el.textContent.replace(/\s+/g, ' ').trim();
        if (!text) {
          if (st.original) { this.errState.set(el, {}); if (st.rendered && !st.plain) this.react('cheer', 480); }
          continue;
        }
        const resubmitted = st.tick !== undefined && st.tick !== this.submitTick && text === st.original;
        if (!force && !resubmitted && st.rendered && text === st.rendered) continue;
        const isNew = !force && (resubmitted || (text !== st.original && !(st.rendered && text === st.rendered)));
        const original = force && st.original ? st.original : text;
        const fresh = { original, rendered: null, n: (st.n || 0) + (isNew ? 1 : 0), tick: this.submitTick, scare: isNew && !st.n };
        this.errState.set(el, fresh);
        if (isNew) { this.countError(el, original); if (!this.plainErrors) this.crumple(); }
        this.renderError(el, fresh);
      }
      this.rewriteLiveRegions(els);
      this.stepAside?.();
    }

    /**
     * Screen readers should hear what sighted users read. When the page announces a coded error through its own
     * live region, swap in the same rewrite (quip, then the fix) in the same microtask, before it is spoken.
     * Only known errors and code-prefixed messages are touched; "Discount applied" stays as written.
     */
    rewriteLiveRegions(errorEls) {
      if (this.plainErrors) return;
      const skip = new Set(errorEls);
      this.liveSpoken ||= new WeakMap();
      for (const el of document.querySelectorAll('[aria-live]:not([aria-live="off"]), [role="status"], [role="log"]')) {
        if (skip.has(el) || el.closest('[data-familiar-ignore]') || el.children.length) continue;
        const text = el.textContent.replace(/\s+/g, ' ').trim();
        if (!text || this.liveSpoken.get(el) === text) continue;
        const entry = matchError(this.manifest, text);
        const coded = /^([A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+):/.test(text);
        if (!entry && !coded && !this.rewriteCache.has(norm(text))) continue;
        const rw = entry?.rewrite || this.rewriteCache.get(norm(text)) || this.localRewrite(text, entry);
        const spoken = `${rw.quip} ${rw.fix}`.replace(/\s+/g, ' ').trim();
        this.liveSpoken.set(el, spoken);
        el.textContent = spoken;
      }
    }

    fieldForError(el) {
      if (el.dataset.familiarFor) return document.querySelector(el.dataset.familiarFor);
      if (el.id) { const f = document.querySelector(`[aria-describedby~="${CSS.escape(el.id)}"], [aria-errormessage="${CSS.escape(el.id)}"]`); if (f) return f; }
      const wrap = el.closest('.field, .form-group, fieldset, label, [data-field]');
      return wrap?.querySelector('input,select,textarea') || null;
    }

    countError(el, message) {
      const field = this.fieldForError(el);
      // Count per error element: two questions in one fieldset can resolve to the same first input.
      const key = el.id ? 'el:' + el.id : field ? field.id || field.name : 'err:' + norm(message).slice(0, 40);
      // One form submit counts once, even if the app clears and re-renders the message during it.
      if (this.submitTick && this.errTicks.get(key) === this.submitTick) return;
      this.errTicks.set(key, this.submitTick);
      const n = (this.errCounts.get(key) || 0) + 1;
      this.errCounts.set(key, n);
      if (this.muted || n < 2 || this.offered.has('repeat:' + key + ':' + (n >= 4 ? 4 : 2))) return;
      if (n !== 2 && n !== 4) return;
      this.offered.add('repeat:' + key + ':' + n);
      const entry = matchError(this.manifest, message);
      const fix = entry?.fix || entry?.rewrite?.fix || genericFix(message);
      const hint = field ? this.fieldHint(field, { rules: false }) : { label: 'this', html: '', step: null, has: true };
      const extra = `<p>${n >= 4 ? `Attempt ${n}. ` : ''}<strong>${esc(fix)}</strong></p>`;
      setTimeout(() => { if (this.mode === 'idle' || this.mode === 'offer') this.offerHint(field || el, hint, 'repeat', extra); }, 350);
    }

    async renderError(el, st) {
      if (this.plainErrors) { this.paint(el, st, null); return; }
      // Full motion: let the scary original show for a beat, then the ghost folds it into the friendly one.
      if (this.haunt === 'full' && st.scare) {
        st.scaring = true;
        await new Promise((r) => setTimeout(r, 700));
        if (this.errState.get(el) !== st) return;
        st.scaring = false;
      }
      const entry = matchError(this.manifest, st.original);
      let rw = entry?.rewrite || this.rewriteCache.get(norm(st.original));
      if (!rw) {
        const fb = this.localRewrite(st.original, entry);
        this.paint(el, st, fb); // instant, deterministic
        rw = await this.fetchRewrite(st.original);
        if (!rw || this.errState.get(el) !== st) return;
      }
      this.paint(el, st, rw);
    }

    localRewrite(message, entry) {
      const q = this.manifest.persona?.quips?.length ? this.manifest.persona.quips : DEFAULT_QUIPS;
      return { quip: q[hash(norm(message)) % q.length], fix: entry?.fix || genericFix(message), source: 'offline' };
    }

    async fetchRewrite(message) {
      const key = norm(message);
      if (this.rewriteCache.has(key)) return this.rewriteCache.get(key);
      const endpoint = this.getAttribute('endpoint');
      if (!endpoint) return null;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), Number(this.getAttribute('timeout') || 7000));
      try {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message }), signal: ctrl.signal });
        const data = await res.json();
        if (!data?.quip || !data?.fix) return null;
        const rw = { quip: data.quip, fix: data.fix, source: data.source };
        this.rewriteCache.set(key, rw);
        return rw;
      } catch { return null; } finally { clearTimeout(t); }
    }

    paint(el, st, rw) {
      requestAnimationFrame(() => this.stepAside?.());
      if (!rw) {
        if (st.rendered || el.querySelector('[data-familiar-rw]')) el.textContent = st.original;
        st.rendered = st.original;
        st.plain = true;
        return;
      }
      const id = 'fam-o-' + (hash(st.original + Math.random()) % 1e8).toString(36);
      el.innerHTML = `<span class="familiar-rw" data-familiar-rw data-possess data-source="${esc(rw.source || 'manifest')}">${ART.glyph()}<span class="familiar-rw-quip">${esc(rw.quip)}</span><span class="familiar-rw-fix">${esc(rw.fix)}</span><button type="button" class="familiar-rw-orig" aria-expanded="false" aria-controls="${id}" title="Original message: ${esc(st.original)}">original</button><span class="familiar-rw-original" id="${id}" hidden>Original message: ${esc(st.original)}</span></span>`;
      const btn = el.querySelector('.familiar-rw-orig');
      btn.setAttribute('aria-label', 'Show the original error message');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const box = el.querySelector('.familiar-rw-original');
        const open = box.hidden;
        box.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? 'hide original' : 'original';
        btn.setAttribute('aria-label', open ? 'Hide the original error message' : 'Show the original error message');
        st.rendered = el.textContent.replace(/\s+/g, ' ').trim();
      });
      st.rendered = el.textContent.replace(/\s+/g, ' ').trim();
      el.setAttribute('data-familiar-original', st.original);
      if (!this.bubble.hidden || this.muted) return;
      this.setMood('wink');
      clearTimeout(this.moodTimer);
      this.moodTimer = setTimeout(() => this.setMood(''), 1200);
    }

    // ---------- public API ----------
    async rewrite(message, { offline = false } = {}) {
      const entry = matchError(this.manifest, message);
      return entry?.rewrite || (!offline && (await this.fetchRewrite(message))) || this.localRewrite(message, entry);
    }
    tour(i = 0) { this.startTour(i); }
    tell(title, text) { this.mode = 'offer'; this.show({ title, html: text ? `<p>${esc(text)}</p>` : '', actions: [{ label: 'OK', kind: 'primary', onClick: () => this.dismiss() }], announce: title }); }
  }

  customElements.define('familiar-ghost', FamiliarGhost);

  window.Familiar = {
    version: '0.1.0',
    get el() { return document.querySelector('familiar-ghost'); },
    mount(opts = {}) {
      let el = document.querySelector('familiar-ghost');
      if (!el) {
        el = document.createElement('familiar-ghost');
        for (const [k, v] of Object.entries(opts)) if (typeof v === 'string') el.setAttribute(k, v);
        if (opts.manifestData) el.manifest = opts.manifestData;
        document.body.appendChild(el);
      }
      return el;
    },
    tour(i) { this.el?.tour(i); },
    intro() { const el = this.el; if (el && el.started && el.mode === 'idle' && !el.muted) el.intro(); },
    rewrite(m, opts) { return this.el ? this.el.rewrite(m, opts) : Promise.resolve({ quip: '', fix: genericFix(m) }); },
    tell(t, x) { this.el?.tell(t, x); },
    plain(on) {
      const el = this.el;
      if (!el || Boolean(on) === el.plainErrors) return;
      if (on) store.set(el.appKey + ':plain', '1'); else store.del(el.appKey + ':plain');
      el.refreshErrors(true);
    },
    isPlain() { return Boolean(this.el?.plainErrors); },
    reset() { const el = this.el; if (!el) return; for (const s of [':seen', ':muted', ':plain']) store.del(el.appKey + s); },
  };

  // <script src="familiar.js" data-manifest="/familiar.manifest.json" data-endpoint="/api/familiar"></script>
  const cs = document.currentScript;
  if (cs?.dataset.manifest) {
    const go = () => window.Familiar.mount({ manifest: cs.dataset.manifest, ...(cs.dataset.endpoint ? { endpoint: cs.dataset.endpoint } : {}) });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})();
