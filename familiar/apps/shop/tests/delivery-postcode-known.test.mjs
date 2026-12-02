import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';

const shop = loadShop();

// Feature: delivery, Property 6: Known UK postcode samples are always classified "uk"
test('Property 6: known UK postcodes are classified uk in any case and spacing', () => {
  const variant = fc.constantFrom('SW1A 1AA', 'M1 1AE', 'CR2 6XH', 'DN55 1PT', 'W1A 0AX').chain((pc) => {
    const letters = pc.replace(' ', '').split('');
    return fc.tuple(fc.array(fc.boolean(), { minLength: letters.length, maxLength: letters.length }), fc.array(fc.nat({ max: 3 }), { minLength: letters.length + 1, maxLength: letters.length + 1 }))
      .map(([lower, gaps]) => gaps[0] > 0 ? ' '.repeat(gaps[0] - 1) + letters.map((c, i) => (lower[i] ? c.toLowerCase() : c) + ' '.repeat(i === letters.length - 1 ? 0 : gaps[i + 1] > 2 ? 1 : 0)).join('')
        : letters.map((c, i) => (lower[i] ? c.toLowerCase() : c)).join(''));
  });
  fc.assert(fc.property(variant, (raw) => {
    assert.equal(shop.classifyPostcode(raw), 'uk');
    assert.deepEqual(shop.validatePostcode(raw), { valid: true });
  }), RUNS);
  for (const pc of ['SW1A 1AA', 'M1 1AE', 'CR2 6XH', 'DN55 1PT', 'W1A 0AX']) {
    for (const v of [pc, pc.toLowerCase(), pc.replace(' ', '')]) assert.equal(shop.classifyPostcode(v), 'uk', v);
  }
});
