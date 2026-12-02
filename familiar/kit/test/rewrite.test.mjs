import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchError, fallbackRewrite, genericFix, validateRewrite, llmRewrite } from '../src/rewrite.mjs';
import { createRewriteHandler } from '../src/server.mjs';

const manifest = {
  app: { name: 'Shop' },
  persona: { name: 'Wick', quips: ['Flicker.', 'Draft.'] },
  errors: [
    { id: 'a', message: 'PC-01: Postcode failed', match: { exact: 'pc-01: postcode failed' }, code: 'PC-01', fix: 'Enter a full UK postcode, like SW1A 1AA.', rewrite: { quip: 'Your postcode wandered off.', fix: 'Enter a full UK postcode, like SW1A 1AA.' } },
    { id: 'b', message: 'Only {n} left', match: { regex: '^Only .+? left\\.?$' }, code: '', fix: 'Lower the quantity.' },
    { id: 'c', message: 'card_declined: Your card was declined.', match: { exact: 'card_declined: your card was declined' }, code: 'card_declined', fix: 'Try another card.' },
  ],
};

test('matchError: exact (case and punctuation insensitive), regex, then code', () => {
  assert.equal(matchError(manifest, 'pc-01:  POSTCODE failed.').id, 'a');
  assert.equal(matchError(manifest, 'Only 2 left').id, 'b');
  assert.equal(matchError(manifest, 'PC-01: something else entirely').id, 'a');
  assert.equal(matchError(manifest, 'card_declined: insufficient_funds').id, 'c');
  assert.equal(matchError(manifest, 'Totally new error'), null);
});

test('fallback is deterministic and keeps the author fix', () => {
  const a = fallbackRewrite({ message: 'X-1: boom', entry: manifest.errors[1], persona: manifest.persona });
  const b = fallbackRewrite({ message: 'X-1: boom', entry: manifest.errors[1], persona: manifest.persona });
  assert.deepEqual(a, b);
  assert.equal(a.fix, 'Lower the quantity.');
});

test('genericFix gives an action for common unknown errors', () => {
  assert.match(genericFix('E1001: Mandatory field not populated'), /Fill in/);
  assert.match(genericFix('processing_error: An error occurred (ref 0x7F3A)'), /try again/i);
  assert.match(genericFix('expired_card: The card has expired.'), /expiry/);
});

test('validateRewrite: author fix always wins over the model fix', () => {
  const v = validateRewrite({ quip: 'ha', fix: 'Do something vague' }, { fix: 'x', authorFix: 'Enter SW1A 1AA.' });
  assert.equal(v.fix, 'Enter SW1A 1AA.');
  assert.equal(validateRewrite({ quip: '' , fix: 'x' }, { fix: 'x' }), null);
});

test('llmRewrite parses JSON and rejects junk', async () => {
  const ok = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '{"quip":"The card got cold feet","fix":"Try another card"}' } }] }) });
  const r = await llmRewrite({ message: 'card_declined: x', entry: null, persona: manifest.persona, baseUrl: 'http://x', apiKey: 'k', fetchImpl: ok });
  assert.deepEqual([r.quip, r.fix, r.source], ['The card got cold feet.', 'Try another card.', 'llm']);
  const junk = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'not json' } }] }) });
  await assert.rejects(llmRewrite({ message: 'x', persona: manifest.persona, baseUrl: 'http://x', apiKey: 'k', fetchImpl: junk }));
});

function fakeRes() {
  const res = { code: 0, body: null, headers: {} };
  res.setHeader = (k, v) => { res.headers[k] = v; };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}

test('server: manifest first, offline without a key, rate limit and hard cap fall back', async () => {
  const noKey = createRewriteHandler({ manifest, env: {} });
  let res = fakeRes();
  await noKey({ method: 'POST', body: { message: 'PC-01: Postcode failed' }, headers: {} }, res);
  assert.equal(res.body.source, 'manifest');
  res = fakeRes();
  await noKey({ method: 'POST', body: { message: 'Weird thing happened' }, headers: {} }, res);
  assert.equal(res.body.reason, 'no-llm');
  assert.ok(res.body.fix);

  let calls = 0;
  const fetchImpl = async () => { calls++; return { ok: true, json: async () => ({ choices: [{ message: { content: '{"quip":"Boo","fix":"Retry"}' } }] }) }; };
  const h = createRewriteHandler({ manifest, env: { FAMILIAR_LLM_BASE_URL: 'http://x', FAMILIAR_LLM_KEY: 'k' }, perMinute: 2, hardCap: 3, fetchImpl });
  const ask = async (m, ip = '1.1.1.1') => { const r = fakeRes(); await h({ method: 'POST', body: { message: m }, headers: { 'x-forwarded-for': ip } }, r); return r.body; };
  assert.equal((await ask('err one')).source, 'llm');
  assert.equal((await ask('err one')).source, 'cache');
  assert.equal((await ask('err two')).source, 'llm');
  assert.equal((await ask('err three')).reason, 'rate-limited');
  assert.equal((await ask('err four', '2.2.2.2')).source, 'llm');
  assert.equal((await ask('err five', '3.3.3.3')).reason, 'cap');
  assert.equal(calls, 3);
});
