import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';

const shop = loadShop();

// Feature: delivery, Property 4: Postcode normalisation is idempotent
test('Property 4: postcode normalisation is idempotent', () => {
  fc.assert(fc.property(fc.string(), (raw) => {
    const once = shop.normalisePostcode(raw);
    assert.equal(shop.normalisePostcode(once), once);
    assert.ok(!/\s/.test(once));
    assert.equal(once, once.toUpperCase());
  }), RUNS);
});
