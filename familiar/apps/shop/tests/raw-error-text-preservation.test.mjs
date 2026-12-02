import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPage, RUNS } from './helpers/load.mjs';
import { loadPayPage } from './helpers/pay.mjs';

// Feature: raw-error-text, Property 3: error plumbing is unchanged. Nothing here asserts the element's text.
const SHOP = {
  quantity_limit: 'qty-fig-cedar', gift_note_too_long: 'gift-note-input', code_expired: 'discount-code',
  empty_cart: 'cart-continue', email_required: 'delivery-email', invalid_postcode: 'delivery-postcode',
  delivery_method_required: 'method-tracked48'
};

test('shop: id, class, aria links, single element per field, clearing', () => {
  const { document, shop } = loadPage();
  fc.assert(fc.property(fc.constantFrom(...Object.keys(SHOP)), fc.integer({ min: 1, max: 3 }), (code, n) => {
    const fid = SHOP[code];
    const input = document.getElementById(fid);
    let el;
    for (let i = 0; i < n; i++) el = shop.renderFieldError(fid, code);
    assert.equal(el.id, fid + '-error');
    assert.ok(el.classList.contains('field-error'));
    assert.equal(document.querySelectorAll('.field-error#' + el.id).length, 1);
    assert.ok(input.getAttribute('aria-describedby').split(' ').includes(el.id));
    if (input.tagName !== 'BUTTON') assert.equal(input.getAttribute('aria-invalid'), 'true');
    shop.clearFieldError(fid);
    assert.equal(document.getElementById(el.id), null);
    if (input.tagName !== 'BUTTON') assert.equal(input.getAttribute('aria-invalid'), 'false');
    assert.ok(!(input.getAttribute('aria-describedby') || '').includes(el.id));
  }), RUNS);
});

test('payment: id, class, aria links, single element per field, clearing', () => {
  const page = loadPayPage();
  fc.assert(fc.property(fc.constantFrom(...Object.keys(page.pay.ERRORS)), fc.integer({ min: 1, max: 3 }), (code, n) => {
    const entry = page.pay.ERRORS[code];
    const input = page.document.querySelector(entry.field);
    let el;
    for (let i = 0; i < n; i++) el = page.pay.renderFieldError(entry.field, code);
    assert.equal(el.id, input.id + '-error');
    assert.ok(el.classList.contains('field-error'));
    assert.equal(page.document.querySelectorAll('#' + el.id).length, 1);
    assert.ok(input.getAttribute('aria-describedby').split(' ').includes(el.id));
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    page.pay.clearFieldError(entry.field);
    assert.equal(page.document.getElementById(el.id), null);
    assert.equal(input.getAttribute('aria-invalid'), 'false');
  }), RUNS);
});
