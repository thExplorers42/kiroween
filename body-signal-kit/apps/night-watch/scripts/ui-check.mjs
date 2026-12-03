// UI law check for Night Watch (run by the .kiro "IR design laws" hook and by hand).
// Encodes the checkable rules from .kiro/steering/design-system.md.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../src/', import.meta.url).pathname;
const files = [];
// copy.ts holds most user-facing words, so it is checked too.
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(css|tsx)$|^copy\.ts$/.test(f) && files.push(p); } })(root);

const problems = [];
// True when line i sits inside an open `@media (prefers-reduced-motion: no-preference)` block.
function inNoPreference(lines, i) {
  if (lines[i].includes('prefers-reduced-motion: no-preference')) return true;
  for (let j = i - 1; j >= 0; j--) {
    if (/^}\s*$/.test(lines[j])) return false;
    if (lines[j].startsWith('@media')) return lines[j].includes('prefers-reduced-motion: no-preference');
  }
  return false;
}
const add = (file, line, msg) => problems.push(`${file.replace(root, 'src/')}:${line}  ${msg}`);
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  lines.forEach((l, i) => {
    if (/transition:\s*all/.test(l)) add(file, i + 1, 'never `transition: all` (list the properties)');
    if (file.endsWith('.css') && /animation:\s*(?!none)/.test(l) && !inNoPreference(lines, i)) add(file, i + 1, 'animation outside @media (prefers-reduced-motion: no-preference)');
    if (/animate.*(width|height|top|left|margin)\b/.test(l)) add(file, i + 1, 'animate transform/opacity only');
  });
  // Owner rules (3 Dec): no pixel fonts, no disclaimers, no demo labels in the product.
  lines.forEach((l, i) => {
    if (/VT323|press start|pixel font/i.test(l)) add(file, i + 1, 'no pixel/CRT fonts (footage look lives only in clip panels, in Plex Mono)');
    if (/not a (medical|diagnosis|sleep study)|wellness tool|medical device|emergency|SAMPLE TAPE|demo mode|simulated/i.test(l)) add(file, i + 1, 'no disclaimers or demo labels in the product');
  });
  if (file.endsWith('.tsx') && /\bapneas?\b(?! syndrome| had| is| index| or|-)/i.test(text.replace(/sleep apnea|obstructive sleep apnea|apnea-hypopnea/gi, ''))) add(file, 0, 'never "apnea" as an event name');
}
if (problems.length) { console.error('Night Watch UI laws broken:\n' + problems.join('\n')); process.exit(1); }
console.log(`Night Watch UI laws: ${files.length} files clean.`);
