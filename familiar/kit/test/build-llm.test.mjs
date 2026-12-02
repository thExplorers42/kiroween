import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from '../src/build.mjs';
import { buildFixture, M1, M2, keyOf, LLM_ENV, completion, withVirtualTime, clock } from './util.mjs';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const stub = (impl) => { const calls = []; globalThis.fetch = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body), at: clock.t }); return impl(calls.length, url, init); }; return calls; };
const run = (f, o = {}) => build({ kiro: f.kiro, env: LLM_ENV, warn: () => {}, rewrite: true, ...o });

test('an uncached error is rewritten with source llm-build, counted in stats.llm and stored in the cache', async () => {
  const f = buildFixture();
  const calls = stub(() => completion('The postcode wandered off', 'Do the thing'));
  const r = await run(f);
  assert.equal(calls.length, 2);
  assert.deepEqual(r.stats, { cached: 0, llm: 2, offline: 0 });
  assert.deepEqual(r.manifest.errors[0].rewrite, { quip: 'The postcode wandered off.', fix: 'Fix one.', source: 'llm-build' }); // author fix wins
  const cache = JSON.parse(readFileSync(f.cachePath, 'utf8'));
  assert.deepEqual(cache[keyOf(M2)], { quip: 'The postcode wandered off.', fix: 'Fix two.', source: 'llm-build', fromAuthor: true });
  assert.deepEqual(Object.keys(cache).sort(), [keyOf(M1), keyOf(M2)].sort());
});

test('base URL, key and model come from FAMILIAR_LLM_*, falling back to AZURE_FOUNDRY_OPENAI_V1 and AZURE_FOUNDRY_KEY, and the model defaults to gpt-5.4-mini', async () => {
  let calls = stub(() => completion());
  await run(buildFixture({ pairs: [[M1, 'F.']] }), { env: { FAMILIAR_LLM_BASE_URL: 'https://a.test/v1/', FAMILIAR_LLM_KEY: 'key-a', FAMILIAR_LLM_MODEL: 'my-model' } });
  assert.equal(calls[0].url, 'https://a.test/v1/chat/completions');
  assert.equal(calls[0].init.headers.authorization, 'Bearer key-a');
  assert.equal(calls[0].init.headers['api-key'], 'key-a');
  assert.equal(calls[0].body.model, 'my-model');

  calls = stub(() => completion());
  await run(buildFixture({ pairs: [[M1, 'F.']] }), { env: { AZURE_FOUNDRY_OPENAI_V1: 'https://b.test/openai/v1', AZURE_FOUNDRY_KEY: 'key-b' } });
  assert.equal(calls[0].url, 'https://b.test/openai/v1/chat/completions');
  assert.equal(calls[0].init.headers.authorization, 'Bearer key-b');
  assert.equal(calls[0].body.model, 'gpt-5.4-mini');

  calls = stub(() => completion());
  await run(buildFixture({ pairs: [[M1, 'F.']] }), { env: { FAMILIAR_LLM_BASE_URL: 'https://c.test', FAMILIAR_LLM_KEY: 'key-c', AZURE_FOUNDRY_OPENAI_V1: 'https://ignored', AZURE_FOUNDRY_KEY: 'ignored' } });
  assert.equal(calls[0].url, 'https://c.test/chat/completions');
});

test('no network call is made when rewrite is false or a credential is missing', async () => {
  const calls = stub(() => completion());
  await run(buildFixture(), { rewrite: false });
  await run(buildFixture(), { env: { FAMILIAR_LLM_BASE_URL: 'https://x.test' } });
  await run(buildFixture(), { env: { FAMILIAR_LLM_KEY: 'k' } });
  await run(buildFixture(), { env: {} });
  assert.equal(calls.length, 0);
});

test('the request is aborted after 20000 ms', async () => {
  const f = buildFixture({ pairs: [[M1, 'F.']] });
  const aborted = [];
  stub((n, url, init) => new Promise((_, reject) => {
    const started = clock.t;
    init.signal.addEventListener('abort', () => { aborted.push(clock.t - started); reject(Object.assign(new Error('This operation was aborted'), { name: 'AbortError' })); });
  }));
  const warns = [];
  await withVirtualTime(() => run(f, { warn: (m) => warns.push(m) }));
  assert.equal(aborted[0], 20000);
  assert.ok(warns.some((w) => /aborted/.test(w)));
});
