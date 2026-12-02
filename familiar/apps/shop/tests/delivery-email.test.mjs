import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';

const shop = loadShop();

/** Reads the Email_Format definition literally: one "@", a domain holding a "." with characters on both sides, no space. */
function oracle(raw) {
  const t = raw.trim();
  if (t === '') return 'email_required';
  const parts = t.split('@');
  const ok = parts.length === 2 && parts[0].length > 0 && !/\s/.test(t) && /[^@]\.[^@]/.test(parts[1]);
  return ok ? null : 'invalid_email';
}

// Feature: delivery, Property 1: Email validity is a three-way partition
test('Property 1: email validity is a three-way partition', () => {
  const emailish = fc.tuple(fc.string({ maxLength: 4 }), fc.constantFrom('@', '@@', ''), fc.string({ maxLength: 6 }), fc.constantFrom('.', ' ', ''), fc.string({ maxLength: 4 }))
    .map((p) => p.join(''));
  fc.assert(fc.property(fc.oneof(fc.string(), emailish, fc.constantFrom('sam@example.com', ' sam@example.com ', 'a@b.c', 'a@b.', 'a@.b', '@b.c')), (raw) => {
    const res = shop.validateEmail(raw);
    const expected = oracle(raw);
    if (expected) assert.deepEqual(res, { valid: false, code: expected });
    else assert.deepEqual(res, { valid: true });
  }), { numRuns: 500 });
});
