import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { build } from '../src/build.mjs';
import { buildFixture, M1, M2, keyOf } from './util.mjs';

const cached = { quip: 'Cached.', fix: 'Cached fix.', source: 'llm-build' };
const run = (f, o = {}, warns = []) => build({ kiro: f.kiro, env: {}, warn: (m) => warns.push(m), ...o });

test('an offline rewrite has source offline-build, counts in stats.offline and is not written to the cache', async () => {
  const f = buildFixture({ cache: { [keyOf(M1)]: cached } });
  const r = await run(f);
  assert.deepEqual(r.manifest.errors.map((e) => e.rewrite.source), ['llm-build', 'offline-build']);
  assert.deepEqual(r.stats, { cached: 1, llm: 0, offline: 1 });
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(f.cachePath, 'utf8'))), [keyOf(M1)]);
});

test('with rewrite false and an empty next cache, no cache file is written', async () => {
  const f = buildFixture();
  await run(f);
  assert.equal(existsSync(f.cachePath), false);
});

test('with rewrite true and no credentials, the cache file is written and no warning is emitted', async () => {
  const f = buildFixture();
  const warns = [];
  const r = await run(f, { rewrite: true }, warns);
  assert.equal(existsSync(f.cachePath), true);
  assert.deepEqual(JSON.parse(readFileSync(f.cachePath, 'utf8')), {});
  assert.deepEqual(warns, []);
  assert.equal(r.stats.offline, 2);
});

test('a stale key is dropped from the file when it is written', async () => {
  const f = buildFixture({ cache: { [keyOf(M1)]: cached, deadbeefdeadbeef: { quip: 'Stale.', fix: 'x', source: 'llm-build' } } });
  await run(f); // next cache is non-empty, so the file is rewritten
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(f.cachePath, 'utf8'))), [keyOf(M1)]);
  const g = buildFixture({ cache: { deadbeefdeadbeef: cached } });
  await run(g, { rewrite: true }); // rewrite true writes even when empty
  assert.deepEqual(JSON.parse(readFileSync(g.cachePath, 'utf8')), {});
});

test('with rewrite false, a persona change that leaves no hits leaves the old file untouched (pinned: design lists this as unintended)', async () => {
  const wick = '# G\n\n## Persona\n\n- Name: Wick\n\n## Voice\n\n- dry\n\n## Never\n\n- mock the user\n';
  const f = buildFixture({ ghost: wick, cache: { [keyOf(M1)]: cached } });
  const before = readFileSync(f.cachePath, 'utf8');
  const r = await run(f);
  assert.equal(r.stats.cached, 0);
  assert.equal(readFileSync(f.cachePath, 'utf8'), before);
});
