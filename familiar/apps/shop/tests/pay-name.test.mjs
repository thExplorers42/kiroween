import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPay } from './helpers/pay.mjs';
import { RUNS } from './helpers/load.mjs';

const pay = loadPay();

test('Feature: payment, Property 9: name validity follows whitespace content', () => {
  fc.assert(fc.property(fc.string(), (s) => {
    const r = pay.validateName(s);
    assert.equal(r.valid, s.trim() !== '');
    if (!r.valid) assert.equal(r.code, 'name_required');
  }), RUNS);
});

test('validateCardFields returns results in field order', () => {
  const r = pay.validateCardFields({ cardNumber: '', expiry: '', cvc: '', name: '' }, new Date());
  assert.deepEqual(r.map((x) => x.field), ['#card-number', '#card-expiry', '#card-cvc', '#card-name']);
});
