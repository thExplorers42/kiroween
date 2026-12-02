#!/usr/bin/env node
// ui-check: fast, dependency-free checks run by a Kiro hook after UI files are saved.
//   node kit/bin/ui-check.mjs <dir-or-file>... [--strict]
// Checks (haunted-ui section 6, emil-animate "Never ship", web-design-guidelines basics):
//   contrast    token pairs listed in ui-check.json ({"contrast": [["--text","--bg",4.5], ...]})
//   motion      transition: all, scale(0) entrances, ease-in on UI, animation without a reduced-motion block,
//               ungated :hover transforms
//   html        missing lang, user-scalable=no, inputs without a label, buttons without a name, img without alt,
//               outline removed without :focus-visible
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative, dirname } from 'node:path';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const targets = args.filter((a) => !a.startsWith('--'));
if (!targets.length) targets.push('.');
const findings = [];
const add = (file, line, rule, msg) => findings.push({ file: relative(process.cwd(), file), line, rule, msg });
const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

function walk(p, out = []) {
  if (!existsSync(p)) return out;
  const st = statSync(p);
  if (st.isFile()) { out.push(p); return out; }
  for (const n of readdirSync(p)) {
    if (n === 'node_modules' || n.startsWith('.') || n === 'familiar.js' || n === '_familiar') continue;
    walk(join(p, n), out);
  }
  return out;
}

// ---------- contrast ----------
function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lum([r, g, b]) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a, b) {
  const [x, y] = [lum(hexToRgb(a)), lum(hexToRgb(b))].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
function tokens(css) {
  const t = {};
  const root = /:root\s*\{([^}]*)\}/g;
  let m;
  while ((m = root.exec(css))) for (const d of m[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\b/g)) t[d[1]] ||= d[2];
  return t;
}

// ---------- per-file checks ----------
function checkCss(file, css) {
  for (const m of css.matchAll(/transition\s*:\s*all\b/g)) add(file, lineOf(css, m.index), 'motion', 'transition: all. Name the properties (emil-animate).');
  for (const m of css.matchAll(/scale\(\s*0\s*\)/g)) add(file, lineOf(css, m.index), 'motion', 'scale(0). Start entrances from scale(0.95) with opacity 0.');
  for (const m of css.matchAll(/[:\s,]ease-in(?![-\w])/g)) add(file, lineOf(css, m.index), 'motion', 'ease-in on UI motion delays feedback. Use ease-out or a strong custom curve.');
  const animates = /(@keyframes|animation\s*:|animation-name\s*:)/.test(css);
  if (animates && !/prefers-reduced-motion/.test(css)) add(file, 1, 'motion', 'Has animations but no prefers-reduced-motion block (haunted-ui tier "off").');
  for (const m of css.matchAll(/([^{}]*:hover[^{}]*)\{([^}]*transform[^}]*)\}/g)) {
    const before = css.slice(0, m.index);
    const open = (before.match(/@media[^{]*hover\s*:\s*hover[^{]*\{/g) || []).length;
    if (!open) add(file, lineOf(css, m.index), 'motion', `Ungated :hover transform (${m[1].trim().slice(0, 40)}). Wrap in @media (hover: hover) and (pointer: fine).`);
  }
  for (const m of css.matchAll(/outline\s*:\s*(none|0)\b/g)) {
    if (!/:focus-visible/.test(css)) add(file, lineOf(css, m.index), 'a11y', 'outline removed and the file has no :focus-visible style.');
  }
}

function checkHtml(file, html) {
  if (/<html(?![^>]*\blang=)/i.test(html)) add(file, 1, 'a11y', '<html> has no lang attribute.');
  if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?!\d)/i.test(html)) add(file, 1, 'a11y', 'Viewport blocks zoom.');
  const labels = new Set([...html.matchAll(/<label[^>]*\bfor="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
    const attrs = m[2];
    if (/type="(hidden|submit|button)"/.test(attrs)) continue;
    const id = /\bid="([^"]+)"/.exec(attrs)?.[1];
    const wrapped = html.lastIndexOf('<label', m.index) > html.lastIndexOf('</label>', m.index);
    if (!(id && labels.has(id)) && !/aria-label(ledby)?=/.test(attrs) && !wrapped) add(file, lineOf(html, m.index), 'a11y', `<${m[1]}${id ? ` id="${id}"` : ''}> has no label.`);
  }
  for (const m of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
    const text = m[2].replace(/<[^>]+>/g, '').trim();
    if (!text && !/aria-label=/.test(m[1])) add(file, lineOf(html, m.index), 'a11y', 'Icon-only <button> needs aria-label.');
  }
  for (const m of html.matchAll(/<img\b(?![^>]*\balt=)[^>]*>/g)) add(file, lineOf(html, m.index), 'a11y', '<img> without alt.');
  const inlineCss = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  if (inlineCss) checkCss(file, inlineCss);
}

const files = targets.flatMap((t) => walk(t));
let allCss = '';
for (const f of files) {
  const ext = extname(f);
  const text = readFileSync(f, 'utf8');
  if (ext === '.css') { checkCss(f, text); allCss += '\n' + text; }
  else if (ext === '.html') checkHtml(f, text);
}

// contrast pairs from ui-check.json next to the first target (or its parent)
for (const t of targets) {
  const base = existsSync(t) && statSync(t).isDirectory() ? t : dirname(t);
  const cfgPath = [join(base, 'ui-check.json'), join(base, '..', 'ui-check.json')].find(existsSync);
  if (!cfgPath) continue;
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  const tok = tokens(allCss);
  for (const [fg, bg, min = 4.5] of cfg.contrast || []) {
    const a = tok[fg] || fg, b = tok[bg] || bg;
    if (!/^#/.test(a) || !/^#/.test(b)) { add(cfgPath, 1, 'contrast', `Cannot resolve ${fg} or ${bg} to a hex colour.`); continue; }
    const r = contrast(a, b);
    if (r < min) add(cfgPath, 1, 'contrast', `${fg} (${a}) on ${bg} (${b}) is ${r.toFixed(2)}:1, needs ${min}:1.`);
  }
  break;
}

if (!findings.length) console.log(`ui-check: ${files.length} files, no findings.`);
else {
  console.log(`ui-check: ${findings.length} finding(s) in ${files.length} files`);
  for (const f of findings) console.log(`  ${f.file}:${f.line}  [${f.rule}] ${f.msg}`);
}
process.exit(strict && findings.length ? 1 : 0);
