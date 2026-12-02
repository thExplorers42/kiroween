import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop } from './helpers/load.mjs';
import { detailsArb, instantArb, validDetails, METHODS, atCutOff, beforeCutOff, ukWallClock } from './helpers/delivery.mjs';

const shop = loadShop();
const ORDER = ['#delivery-email', '#delivery-name', '#delivery-line1', '#delivery-town', '#delivery-postcode', '#method-tracked48'];

/** Which fields are invalid, judged from the validators one by one. */
function invalidFields(d, now) {
  const bad = [];
  if (!shop.validateEmail(d.email).valid) bad.push('#delivery-email');
  if (!shop.validateFullName(d.fullName).valid) bad.push('#delivery-name');
  if (d.method !== 'collect') {
    if (!shop.validateAddressLine1(d.line1).valid) bad.push('#delivery-line1');
    if (!shop.validateTown(d.town).valid) bad.push('#delivery-town');
    if (!shop.validatePostcode(d.postcode).valid) bad.push('#delivery-postcode');
  }
  if (!METHODS.includes(d.method)) bad.push('#method-tracked48');
  else if (d.method === 'nextday' && ukWallClock(now).hour >= 14) bad.push('#method-nextday');
  return bad;
}

// Feature: delivery, Property 8: Required-field validation only applies while a field is displayed and required
test('Property 8: address checks run only when the address is displayed; contact checks always run', () => {
  fc.assert(fc.property(detailsArb, fc.constantFrom(...METHODS), (d, method) => {
    const details = { ...d, method };
    const ids = (shop.validateDelivery(details, beforeCutOff).errors || []).map((e) => e.fieldId);
    for (const id of ['#delivery-line1', '#delivery-town', '#delivery-postcode']) {
      if (method === 'collect') assert.ok(!ids.includes(id), id);
    }
    assert.equal(ids.includes('#delivery-email'), !shop.validateEmail(details.email).valid);
    assert.equal(ids.includes('#delivery-name'), !shop.validateFullName(details.fullName).valid);
    if (method !== 'collect') assert.equal(ids.includes('#delivery-postcode'), !shop.validatePostcode(details.postcode).valid);
  }), { numRuns: 300 });
});

// Feature: delivery, Property 12: validateDelivery identifies the first invalid field in fixed DOM order, or allows
test('Property 12: validateDelivery reports the first invalid field in page order, or allows', () => {
  fc.assert(fc.property(detailsArb, instantArb, (d, now) => {
    const res = shop.validateDelivery(d, now);
    const bad = invalidFields(d, now);
    if (!bad.length) assert.deepEqual(res, { allowed: true });
    else {
      assert.equal(res.allowed, false);
      assert.equal(res.firstInvalidFieldId, bad[0]);
      assert.ok(ORDER.includes(res.firstInvalidFieldId) || res.firstInvalidFieldId === '#method-nextday');
      assert.deepEqual(res.errors.map((e) => e.fieldId), bad);
    }
  }), { numRuns: 500 });
  assert.deepEqual(shop.validateDelivery(validDetails, beforeCutOff), { allowed: true });
  assert.equal(shop.validateDelivery({ ...validDetails, method: null }, beforeCutOff).code, 'delivery_method_required');
});

// Feature: delivery, Property 11: Choosing or confirming Next_Day past cut-off is always rejected, leaving prior state unchanged
test('Property 11: Next_Day at or after the cut-off is rejected and leaves the details unchanged', () => {
  const late = instantArb.filter((d) => ukWallClock(d).hour >= 14);
  fc.assert(fc.property(detailsArb, late, (d, now) => {
    const before = JSON.stringify(d);
    const picked = shop.selectDeliveryMethod(d, 'nextday', now);
    assert.equal(picked.code, 'next_day_cutoff_passed');
    assert.equal(picked.details, d);
    assert.equal(JSON.stringify(picked.details), before);
    const confirmed = shop.validateDelivery({ ...validDetails, method: 'nextday' }, now);
    assert.equal(confirmed.allowed, false);
    assert.equal(confirmed.code, 'next_day_cutoff_passed');
    assert.equal(confirmed.firstInvalidFieldId, '#method-nextday');
  }), { numRuns: 300 });
  assert.equal(shop.selectDeliveryMethod(validDetails, 'nextday', beforeCutOff).details.method, 'nextday');
  assert.equal(shop.selectDeliveryMethod(validDetails, 'nextday', atCutOff).code, 'next_day_cutoff_passed');
});
