import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from '../src/build.mjs';
import { buildFixture, rng, LLM_ENV, completion } from './util.mjs';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const SEED = 777;

const pairsFor = (r, fixes = null) => Array.from({ length: 1 + r.int(5) }, (_, i) => [`ERR-${100 + i}: problem ${r.pick(['alpha', 'beta', 'gamma'])} ${i}`, fixes ? fixes[i] : r.int(2) ? `Fix number ${i}.` : '']);

test('Property 4: cache holds only LLM results and keys by message and persona', async () => {
  for (let i = 0; i < 25; i++) {
    const r = rng(SEED + i);
    const tag = `seed ${SEED + i}`;
    const pairs = pairsFor(r);
    let calls = 0;
    globalThis.fetch = async () => { calls++; return completion(`Quip ${calls} for you`, `Model fix ${calls}`); };
    const f = buildFixture({ pairs });
    const first = await build({ kiro: f.kiro, env: LLM_ENV, rewrite: true, warn() {} });
    assert.equal(calls, pairs.length, 'one call per unique message ' + tag);
    const cache = JSON.parse(readFileSync(f.cachePath, 'utf8'));
    for (const [k, v] of Object.entries(cache)) {
      assert.match(k, /^[0-9a-f]{16}$/, 'key ' + tag);
      assert.equal(v.source, 'llm-build', 'source ' + tag);
    }
    assert.equal(Object.keys(cache).length, pairs.length, 'entry count ' + tag);

    // second build, same inputs: no fetch, deep-equal manifest, even with rewrite: true
    const before = calls;
    const second = await build({ kiro: f.kiro, env: LLM_ENV, rewrite: true, warn() {} });
    assert.equal(calls, before, 'no calls on rebuild ' + tag);
    assert.deepEqual(second.manifest, first.manifest, 'deep-equal ' + tag);
    assert.equal(second.stats.cached, pairs.length, tag);

    // changing only the fix lines changes no key and makes no calls
    const g = buildFixture({ pairs: pairs.map(([m], j) => [m, `Rewritten fix ${j}.`]), cache });
    const third = await build({ kiro: g.kiro, env: LLM_ENV, rewrite: true, warn() {} });
    assert.equal(calls, before, 'fix edit makes no calls ' + tag);
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(g.cachePath, 'utf8'))).sort(), Object.keys(cache).sort(), 'same keys ' + tag);
    assert.equal(third.stats.cached, pairs.length, tag);
  }
});
