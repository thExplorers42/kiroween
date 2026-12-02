import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPage, RUNS } from './helpers/load.mjs';
import { loadPayPage, fillCard } from './helpers/pay.mjs';

// Feature: raw-error-text, Property 1: every .field-error holds exactly the coded string, as plain text.
const SHOP_FIELDS = {
  quantity_limit: ['qty-fig-cedar', 'cart-live'], out_of_stock: ['qty-winter-pear', 'cart-live'],
  invalid_quantity: ['qty-fig-cedar', 'cart-live'], gift_note_too_long: ['gift-note-input', 'cart-live'],
  code_required: ['discount-code', 'cart-live'], invalid_code: ['discount-code', 'cart-live'],
  code_expired: ['discount-code', 'cart-live'], empty_cart: ['cart-continue', 'cart-live'],
  email_required: ['delivery-email', 'delivery-live'], invalid_email: ['delivery-email', 'delivery-live'],
  delivery_name_required: ['delivery-name', 'delivery-live'], address_required: ['delivery-line1', 'delivery-live'],
  town_required: ['delivery-town', 'delivery-live'], postcode_required: ['delivery-postcode', 'delivery-live'],
  invalid_postcode: ['delivery-postcode', 'delivery-live'], non_uk_postcode: ['delivery-postcode', 'delivery-live'],
  delivery_method_required: ['method-tracked48', 'delivery-live'], next_day_cutoff_passed: ['method-nextday', 'delivery-live']
};

test('shop: .field-error text is exactly the coded string, no children, live region matches', () => {
  const { document, shop } = loadPage();
  fc.assert(fc.property(fc.constantFrom(...Object.keys(SHOP_FIELDS)), (code) => {
    const [fid, live] = SHOP_FIELDS[code];
    const el = shop.renderFieldError(fid, code);
    const message = shop.ERRORS[code].message;
    assert.equal(el.textContent, message);
    assert.equal(el.children.length, 0);
    assert.equal(document.getElementById(live).textContent, message);
    shop.clearFieldError(fid);
  }), RUNS);
});

test('payment: .field-error text is exactly the coded string, no children, live region matches', () => {
  const page = loadPayPage();
  fc.assert(fc.property(fc.constantFrom(...Object.keys(page.pay.ERRORS)), (code) => {
    const entry = page.pay.ERRORS[code];
    const el = page.pay.renderFieldError(entry.field, code);
    assert.equal(el.textContent, entry.message);
    assert.equal(el.children.length, 0);
    assert.equal(page.document.getElementById('pay-live').textContent, entry.message);
    page.pay.clearFieldError(entry.field);
  }), RUNS);
});

test('payment: processor text no spec covers is still rendered as is', async () => {
  const page = loadPayPage();
  const raw = 'processing_error: An error occurred while processing the card. (ref 0x7F3A)';
  fillCard(page, '4000 0000 0000 0119');
  await page.pay.submit();
  const el = page.document.getElementById('card-number-error');
  assert.equal(el.textContent, raw);
  assert.equal(el.children.length, 0);
  assert.equal(page.document.getElementById('pay-live').textContent, raw);
});

test('no in-app fix copy or original toggle remains in the shop source', async () => {
  const { readFileSync } = await import('node:fs');
  const { loadShop } = await import('./helpers/load.mjs');
  const { loadPay } = await import('./helpers/pay.mjs');
  for (const table of [loadShop().ERRORS, loadPay().ERRORS]) {
    for (const [code, e] of Object.entries(table)) assert.equal('fix' in e, false, code);
  }
  for (const f of ['shop.js', 'pay.js', 'styles.css']) {
    const src = readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /field-error__fix|field-error__original|original-btn|field-error--raw/, f);
  }
});
