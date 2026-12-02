import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPay } from './helpers/pay.mjs';
import { RUNS } from './helpers/load.mjs';

const pay = loadPay();

test('Feature: payment, Property 7: CVC length requirement follows the card prefix, and mismatches are rejected', () => {
  const card = fc.oneof(fc.constantFrom('34', '37').chain((p) => fc.string({ unit: fc.constantFrom(...'0123456789'), maxLength: 13 }).map((r) => p + r)), fc.string({ unit: fc.constantFrom(...'0123456789'), maxLength: 15 }));
  fc.assert(fc.property(card, fc.oneof(fc.string({ maxLength: 6 }), fc.string({ unit: fc.constantFrom(...'0123456789'), maxLength: 6 })), (number, cvc) => {
    const want = /^3[47]/.test(number) ? 4 : 3;
    assert.equal(pay.cvcLength(number), want);
    const ok = /^\d+$/.test(cvc) && cvc.length === want;
    const r = pay.validateCvc(cvc, number);
    assert.equal(r.valid, ok);
    if (!ok) assert.equal(r.code, 'invalid_cvc');
  }), RUNS);
});

test('Feature: payment, Property 8: security code input keeps only digits', () => {
  fc.assert(fc.property(fc.string({ unit: 'binary' }), (s) => {
    const once = pay.digitsOnly(s);
    assert.equal(once, [...s].filter((c) => c >= '0' && c <= '9').join(''));
    assert.equal(pay.digitsOnly(once), once);
  }), RUNS);
});
