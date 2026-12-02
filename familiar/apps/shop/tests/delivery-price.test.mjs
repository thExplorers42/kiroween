import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';
import { METHODS } from './helpers/delivery.mjs';

const shop = loadShop();

// Feature: delivery, Property 9: Delivery price is a total function of the method, and determines the delivery line
test('Property 9: delivery price per method (price mapping)', () => {
  fc.assert(fc.property(fc.constantFrom(...METHODS), (m) => {
    assert.equal(shop.deliveryPricePence(m), { tracked48: 395, nextday: 650, collect: 0 }[m]);
  }), RUNS);
  assert.equal(shop.fieldsForMethod('collect').address, false);
  assert.equal(shop.fieldsForMethod('tracked48').address, true);
  assert.equal(shop.fieldsForMethod('nextday').address, true);
  assert.equal(shop.fieldsForMethod('collect').contact, true);
});
