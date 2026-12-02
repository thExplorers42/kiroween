import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';
import { detailsArb, beforeCutOff } from './helpers/delivery.mjs';

const shop = loadShop();

// Feature: delivery, Property 13: Switching to Click_And_Collect and back restores exactly the prior Address_Fields values
test('Property 13: Click and collect round trip keeps the typed address', () => {
  fc.assert(fc.property(detailsArb, fc.constantFrom('tracked48', 'nextday'), (d, back) => {
    const start = { ...d, method: 'tracked48' };
    const collect = shop.selectDeliveryMethod(start, 'collect', beforeCutOff).details;
    const ids = (shop.validateDelivery(collect, beforeCutOff).errors || []).map((e) => e.fieldId);
    assert.ok(!ids.some((id) => /line1|town|postcode/.test(id)));
    const again = shop.selectDeliveryMethod(collect, back, beforeCutOff).details;
    assert.equal(again.line1, d.line1);
    assert.equal(again.town, d.town);
    assert.equal(again.postcode, d.postcode);
    assert.equal(again.method, back);
  }), RUNS);
});
