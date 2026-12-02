// Odd build behaviour from the design's "Behaviour that looks unintended" list.
// Items 1 and 3 are fixed in kit/src/build.mjs and asserted as fixed. Item 4 is pinned as it is.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from '../src/build.mjs';
import { buildFixture, M1, M2, keyOf, LLM_ENV, completion, withVirtualTime, clock } from './util.mjs';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const stub = (impl) => { const calls = []; globalThis.fetch = async (url, init) => { calls.push({ body: JSON.parse(init.body), at: clock.t }); return impl(calls.length); }; return calls; };
const run = (f, o = {}) => build({ kiro: f.kiro, env: LLM_ENV, warn() {}, rewrite: true, ...o });

// Design item 1 (fixed): the second criterion with the same message reuses the first result.
test('two criteria with the same message make one LLM call on a first --rewrite run', async () => {
  const f = buildFixture({ pairs: [[M1, ''], [M1, ''], [M2, '']] });
  const calls = stub((n) => completion(`Quip number ${n} here`, 'Do the thing'));
  const r = await run(f);
  assert.equal(calls.length, 2); // one for M1, one for M2
  const [a, b, c] = r.manifest.errors;
  assert.equal(a.rewrite.quip, b.rewrite.quip);
  assert.equal(a.rewrite.quip, 'Quip number 1 here.');
  assert.equal(c.rewrite.quip, 'Quip number 2 here.');
  assert.deepEqual(r.stats, { cached: 1, llm: 2, offline: 0 });
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(f.cachePath, 'utf8'))).sort(), [keyOf(M1), keyOf(M2)].sort());
});

// Design item 3 (fixed): a cached fix that was the author's Fix line does not outlive that line.
test('removing the Fix line after an LLM build does not leave the old author fix as rewrite.fix', async () => {
  const f = buildFixture({ pairs: [[M1, 'Author fix text.']] });
  stub(() => completion('A funny quip here', 'Model fix'));
  const first = await run(f);
  assert.equal(first.manifest.errors[0].rewrite.fix, 'Author fix text.');

  // The author deletes the Fix line. The cache file (with its fromAuthor marker) stays.
  const g = buildFixture({ pairs: [[M1, '']], cache: JSON.parse(readFileSync(f.cachePath, 'utf8')) });
  const calls = stub(() => completion());
  const second = await build({ kiro: g.kiro, env: {}, warn() {} });
  assert.equal(calls.length, 0);
  const e = second.manifest.errors[0];
  assert.equal(e.fix, '');
  assert.equal(e.rewrite.quip, 'A funny quip here.'); // the quip stays cached
  assert.notEqual(e.rewrite.fix, 'Author fix text.');
  assert.ok(e.rewrite.fix.length > 0);
  assert.equal('fromAuthor' in e.rewrite, false);
});

test('a cached model fix (no author fix when it was made) is still served when there is still no Fix line', async () => {
  const f = buildFixture({ pairs: [[M1, '']] });
  stub(() => completion('Quip for the model', 'Model chosen fix'));
  await run(f);
  const second = await build({ kiro: f.kiro, env: {}, warn() {} });
  assert.equal(second.manifest.errors[0].rewrite.fix, 'Model chosen fix.');
});

// Design item 4 (partly fixed in the working tree): the retry condition is /HTTP (429|5\d\d)\b|abort/i on the error text.
// A bare number such as a port no longer retries, but the text is still searched anywhere in the message.
test('retry is decided by a substring test on the error text: `HTTP 5xx` and `abort` anywhere retry, a bare 5xx number does not', async () => {
  const attempts = async (message) => {
    const f = buildFixture({ pairs: [[M1, 'F.']] });
    const calls = stub(() => { throw new Error(message); });
    await withVirtualTime(() => run(f));
    return calls.length;
  };
  assert.equal(await attempts('connection to host 10.0.0.1 port 5432 refused'), 1);
  assert.equal(await attempts('error 503 from proxy'), 1);
  assert.equal(await attempts('proxy said HTTP 502 upstream'), 4);
  assert.equal(await attempts('the user aborted the form'), 4);
});
