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

// Rules are found by selector, including inside selector lists and @media blocks.
const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selectors: m[1].split(',').map((x) => x.trim().replace(/\s+/g, ' ')),
  body: m[2],
}));
function block(selector) {
  return rules.filter((r) => r.selectors.includes(selector)).map((r) => r.body).join('\n');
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
const pairs = [];
for (const fg of ['sod', 'hot', 'mid']) {
  for (const bg of ['k', 'k2', 'k3']) pairs.push([fg, bg, 4.5, `${fg} text`]);
}
pairs.push(
  ['cold', 'k', 4.5, 'It text'],
  ['cold-dim', 'k', 4.5, 'It secondary text'],
  ['on-sod', 'sod', 4.5, 'text on amber slab'],
  ['on-sod', 'hot', 4.5, 'text on bright slab'],
);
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
for (const sel of ['.chip', '.cmd', '.tab', '.slab', '.btn-secondary', '.icon-btn', '.link', '.seg button', '.stepper button']) {
  const b = block(sel);
  const h = Number((b.match(/min-height:\s*(\d+)px/) ?? b.match(/(?:^|[\s;{])height:\s*(\d+)px/) ?? [])[1]);
  const padded = /padding:\s*(1[3-9]|[2-9]\d)px/.test(b);
  if (!(h >= 44) && !padded) fails.push(`${sel} touch target: min-height ${h || 'unset'}, needs 44px`);
}

// Tiers keep the medium: no colour overrides, glow off, off stops all animation.
for (const sel of ['.app.tier-calm', '.app.tier-off']) {
  const b = block(sel);
  if (!b) fails.push(`${sel} has no rule`);
  if (!/--glow:\s*none/.test(b)) fails.push(`${sel} must set --glow: none`);
  if (Object.keys(tokens(sel)).length) fails.push(`${sel} overrides colour tokens; calm and off keep the sodium palette`);
}
if (!/animation:\s*none/.test(block('.app.tier-off *'))) fails.push('.app.tier-off does not stop animation');
if (!block('.seg') || !block(".seg button[aria-checked='true']")) fails.push('Haunt control styles (.seg) missing');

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

// Learned rules (design-system.md "Rules learned from corrections").
{
  const extra = [];
  const files = [path.join(root, 'src/index.css'), ...fs.readdirSync(path.join(root, 'src/components')).filter((f) => f.endsWith('.tsx')).map((f) => path.join(root, 'src/components', f))];
  const hue = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    const l = (mx + mn) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s, l };
  };
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    const rel = path.relative(root, f);
    for (const m of src.matchAll(/#([0-9a-fA-F]{6})\b/g)) {
      const { h, s, l } = hue('#' + m[1]);
      if (s > 0.25 && l > 0.08 && l < 0.97 && (h < 20 || h > 50)) extra.push(`${rel}: #${m[1]} is outside the sodium medium (hue ${Math.round(h)})`);
    }
    if (f.endsWith('.css')) {
      for (const m of src.matchAll(/border-radius:\s*([^;]+);/g)) {
        if (!/^(0|50%)$/.test(m[1].trim())) extra.push(`${rel}: border-radius ${m[1].trim()} (concrete does not round)`);
      }
    }
  }
  if (extra.length) {
    console.error('\nMedium check failed:\n- ' + extra.join('\n- '));
    process.exit(1);
  }
  console.log('Medium check passed: no colour outside amber and cold grey, no rounded corners.');
}
