import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';
import { METHODS, memoryStorage, throwingStorage, beforeCutOff, atCutOff } from './helpers/delivery.mjs';

const shop = loadShop();
const detailsArb = fc.record({
  email: fc.string(), fullName: fc.string(), line1: fc.string(), town: fc.string(), postcode: fc.string(), method: fc.constantFrom(...METHODS)
}, { noNullPrototype: true });
const defaults = { email: '', fullName: '', line1: '', town: '', postcode: '', method: 'tracked48' };

// Feature: delivery, Property 15: Saving then loading Delivery_Details is a round trip
test('Property 15: serialize then deserialize is a round trip, and so is save then load', () => {
  fc.assert(fc.property(detailsArb, (d) => {
    assert.deepEqual(shop.deserializeDeliveryDetails(shop.serializeDeliveryDetails(d)), d);
    const store = memoryStorage();
    assert.equal(shop.saveDeliveryDetails(d, store), true);
    assert.deepEqual(shop.loadDeliveryDetails(store, beforeCutOff), d);
  }), RUNS);
});

// Feature: delivery, Property 16: A corrupt stored value falls back to the default Delivery_Details
test('Property 16: a corrupt stored value gives the default details', () => {
  const corrupt = fc.oneof(
    fc.string().filter((s) => { try { const v = JSON.parse(s); return !(v && typeof v === 'object' && typeof v.method === 'string'); } catch { return true; } }),
    fc.constantFrom('{}', '[]', 'null', '{"v":1}', '{"email":1}', '{"email":"","fullName":"","line1":"","town":"","postcode":""}', '{"email":"","fullName":"","line1":"","town":"","postcode":"","method":"courier"}')
  );
  fc.assert(fc.property(corrupt, (raw) => {
    assert.equal(shop.deserializeDeliveryDetails(raw), null);
    assert.deepEqual(shop.loadDeliveryDetails(memoryStorage({ [shop.DELIVERY_STORAGE_KEY]: raw }), beforeCutOff), defaults);
  }), RUNS);
});

// Feature: delivery, Property 17: Storage failures never lose in-memory Delivery_Details
test('Property 17: a throwing storage never throws and never changes the details', () => {
  fc.assert(fc.property(detailsArb, (d) => {
    const copy = JSON.parse(JSON.stringify(d));
    assert.equal(shop.saveDeliveryDetails(d, throwingStorage), false);
    assert.deepEqual(shop.loadDeliveryDetails(throwingStorage, beforeCutOff), defaults);
    assert.deepEqual(d, copy);
  }), RUNS);
  assert.equal(shop.saveDeliveryDetails(defaults, null), false);
});

test('a saved Next_Day past the cut-off loads as Tracked_48', () => {
  const store = memoryStorage();
  shop.saveDeliveryDetails({ ...defaults, method: 'nextday' }, store);
  assert.equal(shop.loadDeliveryDetails(store, atCutOff).method, 'tracked48');
  assert.equal(shop.loadDeliveryDetails(store, beforeCutOff).method, 'nextday');
});
