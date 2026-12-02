import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPage, RUNS } from './helpers/load.mjs';
import { METHODS } from './helpers/delivery.mjs';

// Feature: delivery, Property 9: Delivery price is a total function of the method, and determines the delivery line
test('Property 9: setDeliveryCost(deliveryPricePence(method)) sets the delivery line and the total', () => {
  const { shop } = loadPage();
  const before = shop.getOrderSummary();
  assert.equal(before.delivery, null);
  fc.assert(fc.property(fc.constantFrom(...METHODS), (method) => {
    shop.setDeliveryCost(shop.deliveryPricePence(method));
    const s = shop.getOrderSummary();
    assert.equal(s.delivery, shop.deliveryPricePence(method));
    assert.equal(s.total, s.subtotal - s.discount + s.delivery);
    assert.equal(shop.getOrderTotal(), s.total);
    assert.deepEqual(Object.keys(s), ['subtotal', 'discount', 'delivery', 'total']);
  }), RUNS);
});
