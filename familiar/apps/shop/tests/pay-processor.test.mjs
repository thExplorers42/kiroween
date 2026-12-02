import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPay } from './helpers/pay.mjs';
import { RUNS } from './helpers/load.mjs';

const pay = loadPay();

test('Feature: payment, Property 11: processor result lookup is a total, table-first function', () => {
  const keys = Object.keys(pay.TEST_CARD_TABLE);
  fc.assert(fc.property(fc.oneof(fc.constantFrom(...keys), fc.string({ unit: fc.constantFrom(...'0123456789'), maxLength: 19 })), (digits) => {
    const r = pay.lookupProcessorResult(digits);
    if (keys.includes(digits)) assert.deepEqual(r, pay.TEST_CARD_TABLE[digits]);
    else assert.deepEqual(r, { kind: 'success' });
  }), RUNS);
});

test('processPayment resolves with the lookup result and makes no network call', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('network call'); };
  try {
    assert.deepEqual(await pay.processPayment({ cardNumber: '4242 4242 4242 4242' }, 1000, { delay: 0 }), { kind: 'success' });
    assert.equal((await pay.processPayment({ cardNumber: '4000002760003184' }, 1000, { delay: 0 })).kind, 'needs_3ds');
  } finally { globalThis.fetch = realFetch; }
});
