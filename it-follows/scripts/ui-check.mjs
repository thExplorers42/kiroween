#!/usr/bin/env node
// UI checks from the haunted-ui skill: contrast of content-layer token pairs,
// body size, touch targets, reduced motion and the effects tiers.
// Run: node scripts/ui-check.mjs   (exit 1 on any failure)
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
const fails = [];
const notes = [];

function block(selector) {
  const i = css.indexOf(selector + ' {');
  if (i < 0) return '';
  return css.slice(i, css.indexOf('}', i));
}
function tokens(sel) {
  const out = {};
  for (const m of block(sel).matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) out[m[1]] = m[2];
  return out;
}
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const base = tokens(':root');
const tiers = { full: base, calm: { ...base, ...tokens('.app.tier-calm') }, off: { ...base, ...tokens('.app.tier-calm'), ...tokens('.app.tier-off') } };

// [foreground, background, minimum, what]
const pairs = [
  ['bone', 'bg', 4.5, 'body text'],
  ['bone', 'panel', 4.5, 'body text on cards'],
  ['bone-2', 'panel', 4.5, 'secondary text on cards'],
  ['muted', 'bg', 4.5, 'labels on page'],
  ['muted', 'panel', 4.5, 'labels on cards'],
  ['muted', 'raise', 4.5, 'labels on raised chips'],
  ['you', 'bg', 4.5, 'links'],
  ['it-hot', 'bg', 3, 'It accent (large/UI)'],
  ['on-you', 'you', 4.5, 'primary button text'],
  ['on-it', 'it-hot', 4.5, 'urgent button text'],
];
for (const [tier, t] of Object.entries(tiers)) {
  for (const [fg, bg, min, what] of pairs) {
    if (!t[fg] || !t[bg]) {
      fails.push(`${tier}: token --${fg} or --${bg} missing`);
      continue;
    }
    const r = ratio(t[fg], t[bg]);
    const line = `${tier.padEnd(4)} ${what.padEnd(28)} --${fg} on --${bg}: ${r.toFixed(2)}:1 (min ${min})`;
    if (r < min) fails.push(line);
    else notes.push(line);
  }
}

// Body text size.
const bodySize = Number((block('body').match(/font-size:\s*(\d+(?:\.\d+)?)px/) ?? [])[1]);
if (!(bodySize >= 16)) fails.push(`body font-size is ${bodySize}px, needs 16px or more`);

// Touch targets.
for (const sel of ['.chip', '.tab', '.walk-btn', '.btn-secondary', '.icon-btn', '.link']) {
  const b = block(sel);
  const h = Number((b.match(/min-height:\s*(\d+)px/) ?? b.match(/(?:^|[\s;{])height:\s*(\d+)px/) ?? [])[1]);
  const padded = /padding:\s*(1[3-9]|[2-9]\d)px/.test(b);
  if (!(h >= 44) && !padded) fails.push(`${sel} touch target: min-height ${h || 'unset'}, needs 44px`);
}

// Reduced motion and contrast preferences.
if (!/@media \(prefers-reduced-motion: reduce\)/.test(css)) fails.push('no prefers-reduced-motion block');
const tierSrc = fs.readFileSync(path.join(root, 'src/lib/tier.ts'), 'utf8');
for (const k of ['prefers-reduced-motion', 'prefers-contrast', 'hardwareConcurrency']) {
  if (!tierSrc.includes(k)) fails.push(`src/lib/tier.ts does not check ${k}`);
}

// Flashing: no animation faster than 3 Hz on anything that blinks.
for (const m of css.matchAll(/animation:\s*([\w-]+)\s+([\d.]+)(m?s)[^;]*infinite/g)) {
  const s = m[3] === 'ms' ? Number(m[2]) / 1000 : Number(m[2]);
  if (/blink|flash|flicker/.test(m[1]) && s < 0.34) fails.push(`animation ${m[1]} cycles faster than 3 Hz`);
}

console.log(notes.join('\n'));
if (fails.length) {
  console.error('\nUI check failed:\n- ' + fails.join('\n- '));
  process.exit(1);
}
console.log(`\nUI check passed: ${notes.length} contrast pairs across 3 tiers, body ${bodySize}px, targets 44px, reduced motion and tiers wired.`);
