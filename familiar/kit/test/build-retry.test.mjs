import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { build } from '../src/build.mjs';
import { buildFixture, M1, LLM_ENV, completion, withVirtualTime, clock } from './util.mjs';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const stub = (impl) => { const calls = []; globalThis.fetch = async (url, init) => { calls.push({ at: clock.t }); return impl(calls.length); }; return calls; };
const http = (status) => ({ ok: false, status, json: async () => ({}) });
const run = (f, warns) => build({ kiro: f.kiro, env: LLM_ENV, rewrite: true, warn: (m) => warns.push(m) });
const gaps = (calls) => calls.slice(1).map((c, i) => c.at - calls[i].at);

test('429, 5xx and abort errors are retried up to four attempts with 1500, 3000 and 6000 ms waits', async () => {
  for (const fail of [() => http(429), () => http(503), () => { throw new Error('This operation was aborted'); }]) {
    const f = buildFixture({ pairs: [[M1, 'F.']] });
    const calls = stub(fail);
    await withVirtualTime(() => run(f, []));
    assert.equal(calls.length, 4);
    assert.deepEqual(gaps(calls), [1500, 3000, 6000]);
  }
  // A success on the third attempt stops the retries.
  const f = buildFixture({ pairs: [[M1, 'F.']] });
  const calls = stub((n) => (n < 3 ? http(500) : completion()));
  const r = await withVirtualTime(() => run(f, []));
  assert.equal(calls.length, 3);
  assert.equal(r.stats.llm, 1);
});

test('after the fourth failure the build warns `LLM rewrite failed for <id>: <reason>` and uses the offline fallback, and the build still resolves', async () => {
  const f = buildFixture({ pairs: [[M1, 'Fix one.']] });
  stub(() => http(429));
  const warns = [];
  const r = await withVirtualTime(() => run(f, warns));
  assert.deepEqual(warns, ['LLM rewrite failed for s:1.1: LLM HTTP 429']);
  assert.deepEqual(r.stats, { cached: 0, llm: 0, offline: 1 });
  assert.equal(r.manifest.errors[0].rewrite.source, 'offline-build');
  assert.equal(r.manifest.errors[0].rewrite.fix, 'Fix one.');
});

test('an error whose text has no 429, 5xx or abort stops after one attempt', async () => {
  for (const fail of [() => http(400), () => http(401), () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'not json' } }] }) })]) {
    const f = buildFixture({ pairs: [[M1, 'F.']] });
    const calls = stub(fail);
    const warns = [];
    const r = await withVirtualTime(() => run(f, warns));
    assert.equal(calls.length, 1);
    assert.equal(warns.length, 1);
    assert.equal(r.stats.offline, 1);
  }
});

test('a failed error is not cached', async () => {
  const f = buildFixture({ pairs: [[M1, 'F.']] });
  stub(() => http(401));
  await withVirtualTime(() => run(f, []));
  assert.deepEqual(JSON.parse(readFileSync(f.cachePath, 'utf8')), {}); // rewrite: true writes the (empty) cache
  assert.equal(existsSync(f.cachePath), true);
});
