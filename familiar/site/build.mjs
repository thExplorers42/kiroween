// Builds site/public/data.json from the two demo apps' compiled manifests,
// including a copy audit of every spec'd error: original message vs what the ghost shows.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { runtimeSource } from '../kit/src/build.mjs';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const apps = [
  { key: 'benefits', url: 'https://kiroween-familiar-form.vercel.app', label: 'Rentwise rent help form' },
  { key: 'shop', url: 'https://kiroween-familiar-shop.vercel.app', label: 'Wick & Co. candle checkout' },
];

const ACTION = /^(enter|type|retype|choose|select|tick|upload|use|check|try|add|pick|make|ask|lower|remove|wait|shorten|fill|count|leave|tap|press|open|go|call|ring|set|pop|read|turn|clear|paste|copy|give|write|put|change|delete|keep)\b/i;
const syllables = (w) => {
  w = w.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const m = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
};
// Flesch reading ease: higher is easier. 60-70 is plain English; under 30 is very hard.
export function readingEase(text) {
  const sentences = Math.max(1, (text.match(/[.!?]+(\s|$)/g) || []).length);
  const words = text.split(/\s+/).filter((w) => /[a-z]/i.test(w));
  if (!words.length) return 0;
  const syl = words.reduce((n, w) => n + syllables(w), 0);
  return Math.round(206.835 - 1.015 * (words.length / sentences) - 84.6 * (syl / words.length));
}
const hasCode = (t) => /^[A-Z][A-Z0-9_-]{2,}:|^[a-z]+(?:_[a-z]+)+:/.test(t.trim());
// An instruction can open a sentence ("Type ...") or follow ", so" ("That date has passed, so check ...").
const actionable = (t) => t.split(/(?<=[.!?])\s+|,\s*so\s+/).some((s) => ACTION.test(s.replace(/^[A-Z0-9_-]+:\s*|^[a-z_]+:\s*/, '')));

const out = { generated: new Date().toISOString().slice(0, 10), apps: [], samples: [] };
for (const a of apps) {
  const p = join(here, '..', 'apps', a.key, 'public', 'familiar.manifest.json');
  if (!existsSync(p)) continue;
  const m = JSON.parse(readFileSync(p, 'utf8'));
  const rows = m.errors.map((e) => {
    const shown = `${e.rewrite.quip} ${e.rewrite.fix}`;
    return {
      original: e.message,
      quip: e.rewrite.quip,
      fix: e.rewrite.fix,
      spec: e.id,
      file: `.kiro/specs/${e.id.split(':')[0]}/${e.bugfix ? 'bugfix' : 'requirements'}.md`,
      cause: e.cause,
      authorFix: e.fix,
      field: e.field,
      before: { actionable: actionable(e.message), code: hasCode(e.message), ease: readingEase(e.message.replace(/^[^:]+:\s*/, '')) },
      after: { actionable: actionable(e.rewrite.fix), code: hasCode(shown), ease: readingEase(e.rewrite.fix) },
    };
  });
  const pct = (f) => Math.round((100 * rows.filter(f).length) / Math.max(1, rows.length));
  const avg = (f) => Math.round(rows.reduce((n, r) => n + f(r), 0) / Math.max(1, rows.length));
  out.apps.push({
    key: a.key, url: a.url, label: a.label, name: m.app.name, ghost: m.persona.name, tagline: m.persona.tagline,
    tour: m.steps.filter((s) => s.tour !== false).length, hints: m.steps.length, errors: m.errors.length, glossary: m.glossary.length,
    audit: {
      actionableBefore: pct((r) => r.before.actionable), actionableAfter: pct((r) => r.after.actionable),
      codeLedBefore: pct((r) => r.before.code), codeLedAfter: pct((r) => r.after.code),
      easeBefore: avg((r) => r.before.ease), easeAfter: avg((r) => r.after.ease),
    },
    rows,
  });
}
// a few hand-picked pairs for the hero carousel, one per app at a time
const pick = { benefits: ['PC-01', 'HB-VAL-0113', 'HB-ELIG-07', 'RNT-01'], shop: ['card_declined', 'invalid_number', 'code_expired', 'postcode'] };
for (const a of out.apps) {
  for (const code of pick[a.key]) {
    const r = a.rows.find((x) => x.original.toLowerCase().startsWith(code.toLowerCase()) || x.original.toLowerCase().includes(code.toLowerCase()));
    if (r) out.samples.push({ app: a.key, ghost: a.ghost, ...r });
  }
}
writeFileSync(join(here, 'public', 'data.json'), JSON.stringify(out, null, 2) + '\n');
writeFileSync(join(here, 'public', 'familiar.js'), runtimeSource());
for (const a of out.apps) console.log(`${a.ghost}: ${a.errors} errors, actionable ${a.audit.actionableBefore}% -> ${a.audit.actionableAfter}%, code-led ${a.audit.codeLedBefore}% -> ${a.audit.codeLedAfter}%, reading ease ${a.audit.easeBefore} -> ${a.audit.easeAfter}`);
