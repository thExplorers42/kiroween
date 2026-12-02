// familiar audit: find error strings in app source that no Kiro spec knows about.
// An unknown error still gets a rewrite at runtime (LLM or offline), but nobody wrote its fix,
// so the ghost has to guess. The audit makes that gap visible on every save.

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { matchError } from './rewrite.mjs';

const EXT = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.html', '.vue', '.svelte']);
// String literals shaped like coded validator messages: 'PC-01: Postcode failed ...'.
// One pattern per quote type, so "Your card's code" (an apostrophe inside double quotes) still matches.
const CODE = String.raw`(?:[A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+):\s`;
const CODED = ['"', "'", '`'].map((q) => new RegExp('(' + q + ')(' + CODE + '[^' + q + '\\n]{4,160})\\1', 'g'));
// Explicit opt-in for uncoded messages: /* familiar-error */ 'Card was declined'
const MARKED = /\/\*\s*familiar-error\s*\*\/\s*(['"`])((?:(?!\1)[^\n]){4,160})\1/g;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.') || name === 'familiar.js' || name === '_familiar') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (EXT.has(extname(name))) out.push(p);
  }
  return out;
}

export function auditSource(manifest, srcDirs, { allow = [] } = {}) {
  const found = [];
  for (const dir of srcDirs) {
    if (!existsSync(dir)) continue;
    const files = statSync(dir).isDirectory() ? walk(dir) : [dir];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const re of [...CODED, MARKED]) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text))) {
          const message = m[2].trim();
          const line = text.slice(0, m.index).split('\n').length;
          const entry = matchError(manifest, message);
          found.push({ file: relative(process.cwd(), file), line, message, known: Boolean(entry), id: entry?.id || null, hasFix: Boolean(entry?.fix) });
        }
      }
    }
  }
  const unknown = found.filter((f) => !f.known && !allow.some((a) => f.message.startsWith(a)));
  const known = found.filter((f) => f.known);
  const specErrors = manifest.errors || [];
  // Compare by message, not id: two criteria may describe the same string (one per condition).
  const raised = new Set(known.map((f) => matchError(manifest, f.message)?.message));
  const unused = specErrors.filter((e) => !raised.has(e.message) && !found.some((f) => f.id === e.id));
  return { found, known, unknown, unused };
}
