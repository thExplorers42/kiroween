import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build } from '../src/build.mjs';
import { buildFixture, M1, M2, keyOf, cacheKey } from './util.mjs';

const run = (f, o = {}) => build({ kiro: f.kiro, env: {}, warn: () => {}, ...o });
const cached = (quip) => ({ quip, fix: 'Cached fix.', source: 'llm-build' });

test('cache path is familiar.rewrites.json next to .kiro and is returned as cachePath', async () => {
  const f = buildFixture({ cache: { [keyOf(M1)]: cached('Cached quip one.') } });
  const r = await run(f);
  assert.equal(r.cachePath, f.cachePath);
  assert.ok(f.cachePath.endsWith('/familiar.rewrites.json'));
  assert.equal(r.cachePath, f.dir + '/familiar.rewrites.json');
});

test('a hit sets rewrite to the cached quip, uses the author fix when present, else the cached fix, counts stats.cached and carries the entry into the next cache', async () => {
  const f = buildFixture({
    pairs: [[M1, 'Author fix.'], [M2, '']],
    cache: { [keyOf(M1)]: cached('Quip one.'), [keyOf(M2)]: cached('Quip two.') },
  });
  const r = await run(f);
  const [a, b] = r.manifest.errors;
  assert.deepEqual(a.rewrite, { quip: 'Quip one.', fix: 'Author fix.', source: 'llm-build' });
  assert.deepEqual(b.rewrite, { quip: 'Quip two.', fix: 'Cached fix.', source: 'llm-build' });
  assert.deepEqual(r.stats, { cached: 2, llm: 0, offline: 0 });
  const next = JSON.parse(readFileSync(f.cachePath, 'utf8'));
  assert.deepEqual(Object.keys(next).sort(), [keyOf(M1), keyOf(M2)].sort());
  assert.deepEqual(next[keyOf(M1)], cached('Quip one.')); // the cached object, not the author-fix variant
});

test('changing only the Fix line keeps the cached quip', async () => {
  const cache = { [keyOf(M1)]: cached('Sticky quip.') };
  const before = await run(buildFixture({ pairs: [[M1, 'Fix A.']], cache }));
  const after = await run(buildFixture({ pairs: [[M1, 'Fix B, completely different.']], cache }));
  assert.equal(before.manifest.errors[0].rewrite.quip, 'Sticky quip.');
  assert.equal(after.manifest.errors[0].rewrite.quip, 'Sticky quip.');
  assert.equal(after.manifest.errors[0].rewrite.fix, 'Fix B, completely different.');
  assert.equal(after.stats.cached, 1);
});

test('changing persona name, voice or never makes the old key a miss, and the key is sha1 of the persona JSON, a bar and the message', async () => {
  assert.equal(keyOf(M1), createHash('sha1').update('["Edith",["dry"],["mock the user"]]|' + M1).digest('hex').slice(0, 16));
  const oldCache = { [keyOf(M1)]: cached('Old quip.') };
  for (const ghost of [
    '# G\n\n## Persona\n\n- Name: Wick\n\n## Voice\n\n- dry\n\n## Never\n\n- mock the user\n',
    '# G\n\n## Persona\n\n- Name: Edith\n\n## Voice\n\n- warm\n\n## Never\n\n- mock the user\n',
    '# G\n\n## Persona\n\n- Name: Edith\n\n## Voice\n\n- dry\n\n## Never\n\n- swear\n',
  ]) {
    const r = await run(buildFixture({ pairs: [[M1, 'F.']], ghost, cache: oldCache }));
    assert.deepEqual(r.stats, { cached: 0, llm: 0, offline: 1 }, ghost);
    assert.equal(r.manifest.errors[0].rewrite.source, 'offline-build');
  }
  assert.notEqual(cacheKey('Edith', ['dry'], [], M1), cacheKey('Edith', ['dry'], ['x'], M1));
});
