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
