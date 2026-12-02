import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';
const s = loadShop();

// Feature: cart, Property 1: Catalogue rendering shows every required field
test('Property 1: catalogue fields', () => {
  const items = s.getCatalogue();
  fc.assert(fc.property(fc.constantFrom(...items), (c) => {
    assert.ok(c.name && c.scentNotes);
    assert.match(s.formatBurnTime(c.burnHours), /^\d+ hours$/);
    assert.match(s.formatMoney(c.pricePence), /^£\d+\.\d{2}$/);
  }), RUNS);
  assert.deepEqual(items.map((c) => s.formatBurnTime(c.burnHours)), ['40 hours', '55 hours', '35 hours']);
});

// Feature: cart, Property 2: Line total is price times quantity
test('Property 2: line total', () => {
  fc.assert(fc.property(fc.constantFrom(...s.getCatalogue()), fc.integer({ min: 1, max: 6 }), (c, q) => {
    assert.equal(s.lineTotal(c, q), c.pricePence * q);
    assert.equal(s.formatMoney(s.lineTotal(c, q)), s.formatMoney(c.pricePence * q));
  }), RUNS);
});

// Feature: cart, Property 15: Money is always formatted with exactly two decimal places
test('Property 15: money format', () => {
  fc.assert(fc.property(fc.nat({ max: 10_000_000 }), (p) => {
    const t = s.formatMoney(p);
    assert.match(t, /^£\d+\.\d{2}$/);
    assert.equal(Math.round(Number(t.slice(1)) * 100), p);
  }), RUNS);
});
