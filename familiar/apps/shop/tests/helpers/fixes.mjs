import { readFileSync } from 'node:fs';

/** Coded strings and their `- Fix:` lines from .kiro/specs/<spec>/requirements.md, as [{ message, fix }]. */
export function readFixes(spec) {
  const lines = readFileSync(new URL(`../../.kiro/specs/${spec}/requirements.md`, import.meta.url), 'utf8').split('\n');
  const out = [];
  lines.forEach((line, i) => {
    const f = /^\s+- Fix: (.*)$/.exec(line);
    if (!f) return;
    for (let j = i - 1; j >= 0; j--) {
      const m = /"([a-z_]+: .*)"/.exec(lines[j]);
      if (m) { out.push({ message: m[1], fix: f[1] }); break; }
    }
  });
  return out;
}

export const fixFor = (spec, message) => readFixes(spec).find((e) => e.message === message)?.fix;
