import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPayPage } from './helpers/pay.mjs';
import { RUNS } from './helpers/load.mjs';

test('Feature: payment, Property 10: Field_Error rendering is well-formed for every error code', () => {
  const page = loadPayPage();
  const codes = Object.keys(page.pay.ERRORS);
  fc.assert(fc.property(fc.constantFrom(...codes), (code) => {
    const entry = page.pay.ERRORS[code];
    const el = page.pay.renderFieldError(entry.field, code);
    const input = page.document.querySelector(entry.field);
    assert.ok(el.classList.contains('field-error'));
    assert.equal(page.document.querySelectorAll('#' + el.id).length, 1);
    assert.ok(input.getAttribute('aria-describedby').split(' ').includes(el.id));
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.equal(el.textContent, entry.message);
    assert.equal(el.children.length, 0);
    assert.equal(page.document.getElementById('pay-live').textContent, entry.message);
    page.pay.clearFieldError(entry.field);
    assert.equal(input.getAttribute('aria-invalid'), 'false');
    assert.equal(page.document.getElementById(el.id), null);
  }), RUNS);
});

test('error ids are unique across fields and every error has a slot', () => {
  const page = loadPayPage();
  const ids = new Set();
  for (const [code, e] of Object.entries(page.pay.ERRORS)) {
    const el = page.pay.renderFieldError(e.field, code);
    ids.add(el.id);
    assert.ok(el.parentElement.classList.contains('error-slot'));
  }
  assert.equal(ids.size, 4);
});
