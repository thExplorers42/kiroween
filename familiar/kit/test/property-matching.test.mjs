import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchError, fallbackRewrite, validateRewrite } from '../src/rewrite.mjs';
import { normalizeMessage, templateToRegex } from '../src/compile.mjs';
import { rng } from './util.mjs';

const SEED = 99;

function randomManifest(r) {
  const errors = [];
  for (let i = 0; i < 2 + r.int(6); i++) {
    const code = r.int(2) ? `ERR-${r.int(5)}` : '';
    const n = r.int(4);
    const message = `${code ? code + ': ' : ''}Problem ${n}${r.int(3) ? '' : ' with {x}'}.`;
    errors.push({
      id: 'e' + i, message, code,
      match: /\{/.test(message) ? { regex: templateToRegex(message) } : { exact: normalizeMessage(message) },
      fix: r.int(2) ? `Fix ${i}.` : '',
    });
  }
  // an early catch-all regex entry, to prove exact entries still win
  errors.unshift({ id: 'catch', message: 'catch', code: '', match: { regex: '^.*problem.*$' }, fix: '' });
  return { errors, persona: { quips: ['a', 'b', 'c'].slice(0, 1 + r.int(3)) } };
}

test('Property 3: matching is ordered and the author fix wins', () => {
  for (let i = 0; i < 200; i++) {
    const r = rng(SEED + i);
    const m = randomManifest(r);
    const tag = `seed ${SEED + i}`;
    for (const e of m.errors.filter((x) => x.match.exact)) {
      // exact pass beats the earlier regex entry, and the first exact duplicate wins
      const first = m.errors.find((x) => x.match.exact === e.match.exact);
      assert.equal(matchError(m, e.message).id, first.id, 'exact ' + tag);
      assert.equal(matchError(m, e.message.toUpperCase()).id, first.id, 'exact case ' + tag);
    }
    const msg = r.pick(m.errors).message.replace('{x}', 'v');
    const entry = matchError(m, msg);
    const a = fallbackRewrite({ message: msg, entry, persona: m.persona });
    assert.deepEqual(fallbackRewrite({ message: msg, entry, persona: m.persona }), a, 'deterministic ' + tag);
    if (entry?.fix) {
      assert.equal(a.fix, entry.fix, 'fallback keeps author fix ' + tag);
      const v = validateRewrite({ quip: 'ok', fix: 'something else' }, { fix: a.fix, authorFix: entry.fix });
      assert.equal(v.fix, entry.fix, 'validate keeps author fix ' + tag);
    }
  }
});
