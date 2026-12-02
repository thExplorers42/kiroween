import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';

const shop = loadShop();
const blank = (s) => /^\s*$/.test(s);

// Feature: delivery, Property 3: Address line 1 and town validity follow whitespace content
test('Property 3: address line 1 and town validity follow whitespace content', () => {
  fc.assert(fc.property(fc.oneof(fc.string(), fc.stringMatching(/^[ \t\n]{0,5}$/)), (raw) => {
    assert.deepEqual(shop.validateAddressLine1(raw), blank(raw) ? { valid: false, code: 'address_required' } : { valid: true });
    assert.deepEqual(shop.validateTown(raw), blank(raw) ? { valid: false, code: 'town_required' } : { valid: true });
  }), RUNS);
});
