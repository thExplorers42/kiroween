import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPay } from './helpers/pay.mjs';
import { RUNS } from './helpers/load.mjs';

const pay = loadPay();
const luhn = (s) => {
  let sum = 0;
  [...s].reverse().forEach((c, i) => { let n = Number(c); if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; } sum += n; });
  return sum % 10 === 0;
};
const digits = (min, max) => fc.array(fc.integer({ min: 0, max: 9 }), { minLength: min, maxLength: max }).map((a) => a.join(''));

test('Feature: payment, Property 3: card number length determines completeness', () => {
  fc.assert(fc.property(digits(0, 25), (s) => {
    const r = pay.validateCardNumber(s);
    const incomplete = !r.valid && r.code === 'incomplete_number';
    assert.equal(incomplete, s.length >= 1 && (s.length < 13 || s.length > 19));
    if (s.length === 0) assert.equal(r.code, 'card_number_required');
    assert.equal(!r.valid && r.field, r.valid ? false : '#card-number');
  }), RUNS);
});

test('Feature: payment, Property 4: Luhn check determines validity for complete-length numbers', () => {
  fc.assert(fc.property(digits(13, 19), (s) => {
    const r = pay.validateCardNumber(s);
    assert.equal(r.valid, luhn(s));
    if (!r.valid) assert.equal(r.code, 'invalid_number');
  }), RUNS);
  fc.assert(fc.property(digits(12, 18), (body) => {
    const check = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find((c) => luhn(body + c));
    assert.equal(pay.validateCardNumber(body + check).valid, true);
  }), RUNS);
});
