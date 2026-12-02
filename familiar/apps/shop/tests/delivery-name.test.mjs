import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';

const shop = loadShop();
const blank = (s) => /^\s*$/.test(s);

// Feature: delivery, Property 2: Full name validity follows whitespace content
test('Property 2: full name validity follows whitespace content', () => {
  fc.assert(fc.property(fc.oneof(fc.string(), fc.stringMatching(/^[ \t\n]{0,5}$/)), (raw) => {
    assert.deepEqual(shop.validateFullName(raw), blank(raw) ? { valid: false, code: 'delivery_name_required' } : { valid: true });
  }), RUNS);
});
