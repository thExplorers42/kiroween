import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPage, RUNS } from './helpers/load.mjs';

const fieldFor = {
  email_required: 'delivery-email', invalid_email: 'delivery-email', delivery_name_required: 'delivery-name',
  address_required: 'delivery-line1', town_required: 'delivery-town', postcode_required: 'delivery-postcode',
  invalid_postcode: 'delivery-postcode', non_uk_postcode: 'delivery-postcode',
  delivery_method_required: 'method-tracked48', next_day_cutoff_passed: 'method-nextday'
};

// Feature: delivery, Property 19: Field_Error rendering is well-formed for every error code
test('Property 19: Field_Error rendering is well-formed for every delivery code', () => {
  const { document, shop } = loadPage();
  fc.assert(fc.property(fc.constantFrom(...Object.keys(fieldFor)), (code) => {
    const fid = fieldFor[code];
    const input = document.getElementById(fid);
    const el = shop.renderFieldError(fid, code);
    assert.ok(el.classList.contains('field-error'));
    assert.equal(document.querySelectorAll('#' + el.id).length, 1);
    assert.ok(input.getAttribute('aria-describedby').split(' ').includes(el.id));
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.equal(el.textContent, shop.ERRORS[code].message);
    assert.equal(el.children.length, 0);
    assert.equal(document.getElementById('delivery-live').textContent, shop.ERRORS[code].message);
    shop.clearFieldError(fid);
    assert.equal(document.getElementById(el.id), null);
    assert.equal(input.getAttribute('aria-invalid'), 'false');
    assert.ok(!(input.getAttribute('aria-describedby') || '').includes(el.id));
  }), RUNS);
});
