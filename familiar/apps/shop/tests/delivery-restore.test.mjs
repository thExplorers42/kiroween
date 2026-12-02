import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop } from './helpers/load.mjs';
import { instantArb, ukWallClock, METHODS } from './helpers/delivery.mjs';

const shop = loadShop();

// Feature: delivery, Property 18: Restoring a Next_Day selection past cut-off falls back to Tracked_48
test('Property 18: restoring Next_Day past the cut-off falls back to Tracked_48', () => {
  fc.assert(fc.property(fc.constantFrom(...METHODS), instantArb, (method, now) => {
    const past = ukWallClock(now).hour >= 14;
    const expected = method === 'nextday' && past ? 'tracked48' : method;
    assert.equal(shop.restoreMethod(method, now), expected);
  }), { numRuns: 500 });
});
