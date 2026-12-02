import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';
import { METHODS } from './helpers/delivery.mjs';

const shop = loadShop();

// Feature: delivery, Property 14: Total always equals subtotal minus discount plus delivery
test('Property 14: total equals subtotal minus discount plus delivery', () => {
  fc.assert(fc.property(fc.nat({ max: 1000000 }), fc.nat({ max: 100 }), fc.constantFrom(...METHODS), (subtotal, pct, method) => {
    const discount = Math.floor((subtotal * pct) / 100);
    const delivery = shop.deliveryPricePence(method);
    const total = shop.computeDeliveryTotal(subtotal, discount, delivery);
    assert.equal(total, subtotal - discount + delivery);
    assert.ok(total >= delivery);
  }), RUNS);
});
