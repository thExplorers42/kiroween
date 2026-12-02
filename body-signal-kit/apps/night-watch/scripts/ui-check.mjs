// UI law check for Night Watch (run by the .kiro "IR design laws" hook and by hand).
// Encodes the checkable rules from .kiro/steering/design-system.md.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../src/', import.meta.url).pathname;
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(css|tsx)$/.test(f) && files.push(p); } })(root);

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
  if (file.includes('/report/')) {
    for (const m of text.matchAll(/#([0-9a-fA-F]{3,6})\b/g)) {
      const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
      const [r, g, b] = [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16));
      if (!(r === g && g === b)) add(file, text.slice(0, m.index).split('\n').length, `printout uses colour #${m[1]}: paper is black, white and greys only`);
    }
  }
  if (file.endsWith('.tsx') && /\bapneas?\b(?! syndrome| had| is| index| or|-)/i.test(text.replace(/sleep apnea|obstructive sleep apnea|apnea-hypopnea/gi, ''))) add(file, 0, 'never "apnea" as an event name');
}
if (problems.length) { console.error('Night Watch UI laws broken:\n' + problems.join('\n')); process.exit(1); }
console.log(`Night Watch UI laws: ${files.length} files clean.`);
