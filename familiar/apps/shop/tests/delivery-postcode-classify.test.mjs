import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop } from './helpers/load.mjs';

const shop = loadShop();
const UK = /^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$/;
const NON_UK = /^([0-9]{4}|[0-9]{5}|[0-9]{5}-[0-9]{4}|[A-Z][0-9][A-Z][0-9][A-Z][0-9])$/;
const shaped = fc.stringMatching(/^[A-Za-z0-9 -]{0,10}$/);

// Feature: delivery, Property 5: Postcode classification is a total three-way partition
test('Property 5: postcode classification is a total three-way partition', () => {
  fc.assert(fc.property(fc.oneof(fc.string(), shaped, fc.constantFrom('HELLO', 'SW1A', '12', 'SW1A 1A', '90210-1234', 'k1a 0b1', '2000', '')), (raw) => {
    const n = raw.replace(/\s+/g, '').toUpperCase();
    const expected = UK.test(n) ? 'uk' : NON_UK.test(n) ? 'non_uk' : 'invalid';
    assert.equal(shop.classifyPostcode(raw), expected);
    const res = shop.validatePostcode(raw);
    if (raw.trim() === '') assert.deepEqual(res, { valid: false, code: 'postcode_required' });
    else if (expected === 'uk') assert.deepEqual(res, { valid: true });
    else assert.deepEqual(res, { valid: false, code: expected === 'non_uk' ? 'non_uk_postcode' : 'invalid_postcode' });
  }), { numRuns: 500 });
});
