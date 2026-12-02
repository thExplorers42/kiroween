import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';
const s = loadShop();

// Feature: cart, Property 11: Discount code matching is case- and whitespace-insensitive and total
test('Property 11: matching', () => {
  fc.assert(fc.property(fc.string(), (raw) => {
    const n = raw.trim().toLowerCase();
    const r = s.matchDiscountCode(raw);
    if (n === '') assert.equal(r.kind, 'code_required');
    else if (n === 'haunt10') assert.equal(r.kind, 'applied');
    else if (n === 'waxoff15') assert.equal(r.kind, 'code_expired');
    else assert.equal(r.kind, 'invalid_code');
  }), RUNS);
  const mixed = fc.tuple(fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }), fc.constantFrom('', ' ', '  ')).map(([flags, sp]) =>
    sp + 'haunt10'.split('').map((c, i) => (flags[i % 6] ? c.toUpperCase() : c)).join('') + sp);
  fc.assert(fc.property(mixed, (raw) => assert.equal(s.matchDiscountCode(raw).kind, 'applied')), RUNS);
});

// Feature: cart, Property 12: Discount amount is 10% of the current subtotal, rounded half up
test('Property 12: amount', () => {
  fc.assert(fc.property(fc.nat({ max: 1_000_000 }), (sub) => {
    const d = s.computeDiscountAmount(sub, true);
    assert.equal(d, Math.floor(sub * 0.1 + 0.5));
    assert.ok(d >= 0 && d <= sub);
    assert.equal(d, s.computeDiscountAmount(sub, true));
    assert.equal(s.computeDiscountAmount(sub, false), 0);
  }), RUNS);
});

// Feature: cart, Property 13: Total equals subtotal minus discount amount
test('Property 13: total', () => {
  fc.assert(fc.property(fc.nat({ max: 1_000_000 }), fc.boolean(), (sub, on) => {
    const d = s.computeDiscountAmount(sub, on);
    const t = s.computeTotal(sub, d);
    assert.equal(t, sub - d);
    assert.ok(t >= 0 && t <= sub);
  }), RUNS);
  assert.equal(s.formatMoney(s.computeTotal(0, 0)), '£0.00');
});

// Feature: cart, Property 14: An invalid discount attempt never changes a previously applied discount
test('Property 14: failed attempts keep the discount', () => {
  fc.assert(fc.property(fc.constantFrom(null, 'HAUNT10'), fc.string(), (code, raw) => {
    const state = { ...s.defaultCartState(), discountCode: code };
    const r = s.applyDiscount(state, raw);
    if (r.result.kind !== 'applied') assert.equal(r.state.discountCode, code);
  }), RUNS);
  assert.equal(s.applyDiscount(s.defaultCartState(), ' haunt10 ').state.discountCode, 'HAUNT10');
  assert.equal(s.removeDiscount({ ...s.defaultCartState(), discountCode: 'HAUNT10' }).discountCode, null);
});
