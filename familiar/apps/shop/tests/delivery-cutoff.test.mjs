import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop } from './helpers/load.mjs';
import { instantArb, ukWallClock } from './helpers/delivery.mjs';

const shop = loadShop();

// Feature: delivery, Property 10: Next-day availability is a strict boundary at 14:00:00 Europe/London
test('Property 10: next-day availability is a strict boundary at 14:00:00 Europe/London', () => {
  fc.assert(fc.property(instantArb, (now) => {
    const uk = ukWallClock(now);
    assert.deepEqual(shop.getUkTimeParts(now), uk);
    assert.equal(shop.isNextDayAvailable(now), uk.hour < 14);
  }), { numRuns: 1000 });
});

test('cut-off boundary around summer time, winter time and the clock changes', () => {
  const at = (iso) => shop.isNextDayAvailable(new Date(iso));
  assert.equal(at('2026-12-02T13:59:59Z'), true);
  assert.equal(at('2026-12-02T14:00:00Z'), false);
  assert.equal(at('2026-07-01T12:59:59Z'), true); // BST: 13:59:59 in London
  assert.equal(at('2026-07-01T13:00:00Z'), false); // BST: 14:00:00 in London
  assert.equal(at('2026-03-29T12:59:59Z'), true); // clock-change Sunday, already BST
  assert.equal(at('2026-03-29T13:00:00Z'), false);
  assert.equal(at('2026-10-25T13:59:59Z'), true); // clock-change Sunday, back to GMT
  assert.equal(at('2026-10-25T14:00:00Z'), false);
  assert.equal(at('2026-06-01T23:00:00Z'), true); // 00:00 London next day
});
