import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fallbackRewrite, genericFix, validateRewrite, hashString } from '../src/rewrite.mjs';
import { normalizeMessage, DEFAULT_QUIPS } from '../src/compile.mjs';

test('fallbackRewrite picks quip index hashString(normalizeMessage(message)) % quips.length, and uses the default quips when the persona has none', () => {
  const quips = ['a', 'b', 'c'];
  for (const msg of ['Hello there.', 'X-1: boom', 'plain']) {
    const r = fallbackRewrite({ message: msg, persona: { quips } });
    assert.equal(r.quip, quips[hashString(normalizeMessage(msg)) % 3]);
    assert.equal(r.source, 'offline');
  }
  assert.equal(fallbackRewrite({ message: 'Hello', persona: { quips: [] } }).quip, DEFAULT_QUIPS[hashString('hello') % DEFAULT_QUIPS.length]);
  assert.equal(fallbackRewrite({ message: 'Hello' }).quip, DEFAULT_QUIPS[hashString('hello') % DEFAULT_QUIPS.length]);
  // Normalisation: case and trailing punctuation do not change the quip.
  assert.equal(fallbackRewrite({ message: 'HELLO!', persona: { quips } }).quip, fallbackRewrite({ message: 'hello', persona: { quips } }).quip);
});

test('hashString is FNV-1a over UTF-16 code units, unsigned 32-bit', () => {
  assert.equal(hashString(''), 2166136261);
  assert.equal(hashString('a'), 0xe40c292c);
});

test('genericFix returns the service-side line for stack-trace-like text', () => {
  const server = 'Something went wrong on our side. Wait a moment and try again; nothing you typed is lost.';
  for (const t of ['NullPointerException at Foo', 'at com.x.Y(Y.java:12)', 'Traceback (most recent call last)', 'TypeError: undefined is not a function', 'null pointer', 'Foo.java:77 failed']) assert.equal(genericFix(t), server, t);
});

test('genericFix tests each keyword group in the documented order and returns the message as a sentence when none match', () => {
  const cases = [
    ['Name is required', 'Fill in this field, then continue.'],
    ['Card declined', 'Try a different card, or ask your bank to allow the payment.'],
    ['Card has expired', 'Check the expiry date, or use a card that has not expired.'],
    ['Bad postcode', 'Enter the full postcode, like SW1A 1AA.'],
    ['Bad e-mail', 'Check the email address has an @ and a domain, like name@example.com.'],
    ['Value too long', 'Shorten it to fit the limit.'],
    ['Value too short', 'Add a bit more; it is below the minimum.'],
    ['Bad date', 'Check the date, and use the DD/MM/YYYY format.'],
    ['Request timed out', 'Wait a few seconds and try again. Nothing you typed is lost.'],
    ['ref 0x7F3A', 'Wait a few seconds and try again. Nothing you typed is lost.'],
    ['Malformed thing', 'Check the format of this field and try again.'],
    ['the cat sat', 'The cat sat.'],
  ];
  for (const [msg, fix] of cases) assert.equal(genericFix(msg), fix, msg);
  // Order: required beats declined, declined beats date, date beats invalid.
  assert.equal(genericFix('required and declined'), 'Fill in this field, then continue.');
  assert.equal(genericFix('declined date'), 'Try a different card, or ask your bank to allow the payment.');
  assert.equal(genericFix('invalid date'), 'Check the date, and use the DD/MM/YYYY format.');
  // A leading code is stripped before the keywords are tested.
  assert.equal(genericFix('PC-01: Something odd'), 'Something odd.');
  // Signed-out sessions go before the card expiry rule; connection errors are a wait, not a field fix.
  assert.equal(genericFix('SESSION_EXPIRED: token invalidated (code 440)'), 'Sign in again, then try once more. Nothing you typed is lost.');
  assert.equal(genericFix('ECONNREFUSED 127.0.0.1:5432'), 'Wait a few seconds and try again. Nothing you typed is lost.');
  // Raw text the user cannot act on (one word, codes, paths) is never handed back.
  assert.equal(genericFix('asdf'), 'Check this field and try again.');
  assert.equal(genericFix('Lookup failed for /v2/users/{id}'), 'Check this field and try again.');
});

test('validateRewrite rejects a 111-character quip and accepts 110', () => {
  assert.equal(validateRewrite({ quip: 'q'.repeat(111), fix: 'Do it.' }, { fix: 'F.' }), null);
  assert.equal(validateRewrite({ quip: 'q'.repeat(110), fix: 'Do it.' }, { fix: 'F.' }).quip.length, 111); // + the added full stop
});

test('validateRewrite replaces an empty fix and a 201-character fix with the fallback fix, and keeps a 200-character fix', () => {
  const fb = { fix: 'Fallback.' };
  assert.equal(validateRewrite({ quip: 'ok', fix: '' }, fb).fix, 'Fallback.');
  assert.equal(validateRewrite({ quip: 'ok', fix: 'f'.repeat(201) }, fb).fix, 'Fallback.');
  assert.equal(validateRewrite({ quip: 'ok', fix: 'f'.repeat(200) }, fb).fix, 'F' + 'f'.repeat(199) + '.');
  assert.equal(validateRewrite(null, fb), null);
  assert.equal(validateRewrite('str', fb), null);
});
