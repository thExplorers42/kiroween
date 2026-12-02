import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop } from './helpers/load.mjs';

const shop = loadShop();

// Feature: delivery, Property 7: Displayed postcode is a single canonical rendering
test('Property 7: displayed postcode is a single canonical rendering', () => {
  const ukLike = fc.stringMatching(/^[A-Za-z]{1,2}[0-9][A-Za-z0-9]?[0-9][A-Za-z]{2}$/).chain((pc) => fc.tuple(fc.constant(pc), fc.nat({ max: pc.length }), fc.constantFrom('', ' ', '  ')).map(([p, at, gap]) => ' ' + p.slice(0, at) + gap + p.slice(at) + ' '));
  fc.assert(fc.property(ukLike, (raw) => {
    fc.pre(shop.classifyPostcode(raw) === 'uk');
    const shown = shop.formatDisplayedPostcode(raw);
    const n = shop.normalisePostcode(raw);
    assert.equal(shown, n.slice(0, -3) + ' ' + n.slice(-3));
    assert.equal(shown, shown.toUpperCase());
    assert.equal(shown.split(' ').length, 2);
    assert.equal(shop.formatDisplayedPostcode(shown), shown);
  }), { numRuns: 300 });
  assert.equal(shop.formatDisplayedPostcode('sw1a1aa'), 'SW1A 1AA');
});
