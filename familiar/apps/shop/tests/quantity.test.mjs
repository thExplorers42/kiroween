import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';
const s = loadShop();

// Feature: cart, Property 3: Quantity is clamped to between 1 and the lesser of Max_Quantity and Stock
test('Property 3: clamp', () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 10 }), fc.integer({ min: -5, max: 25 }), (stock, req) => {
    const bound = Math.min(6, stock);
    const r = s.clampQuantity(req, stock);
    if (req >= 1 && req <= bound) assert.deepEqual(r, { quantity: req });
    else if (req > bound && stock < 6) assert.deepEqual(r, { quantity: stock, code: 'out_of_stock' });
    else if (req > bound) assert.deepEqual(r, { quantity: 6, code: 'quantity_limit' });
    else assert.equal(r.quantity, 1);
    assert.ok(r.quantity >= 1 && r.quantity <= bound);
  }), RUNS);
});

test('Property 3: restore from storage uses the same clamp', () => {
  fc.assert(fc.property(fc.integer({ min: -5, max: 25 }), (q) => {
    const raw = JSON.stringify({ items: [{ id: 'winter-pear', quantity: q }], giftNote: '', discountCode: null });
    const st = s.deserializeCartState(raw);
    assert.equal(st.items[0].quantity, s.clampQuantity(q, 4).quantity);
  }), RUNS);
});

// Feature: cart, Property 4: Raw quantity input is valid if and only if it is a positive whole number
test('Property 4: raw input', () => {
  fc.assert(fc.property(fc.string(), (raw) => {
    const t = raw.trim();
    const expectValid = /^[+-]?\d+$/.test(t) && Number(t) >= 1;
    const r = s.parseQuantityInput(raw);
    assert.equal(r.valid, expectValid);
    if (!expectValid) assert.equal(r.code, 'invalid_quantity');
  }), RUNS);
  fc.assert(fc.property(fc.integer({ min: 1, max: 1000 }), (n) => assert.equal(s.parseQuantityInput(String(n)).quantity, n)), RUNS);
  for (const bad of ['', '0', '-2', '1.5', 'abc', '  ']) assert.equal(s.parseQuantityInput(bad).valid, false);
});

// Feature: cart, Property 5: An invalid quantity edit never changes the stored quantity
test('Property 5: invalid edit keeps quantity', () => {
  fc.assert(fc.property(fc.constantFrom('fig-cedar', 'pepper-amber', 'winter-pear'), fc.array(fc.oneof(fc.string(), fc.integer({ min: -3, max: 12 })), { maxLength: 10 }), (id, edits) => {
    let state = s.defaultCartState();
    for (const e of edits) {
      const before = state.items.find((i) => i.id === id).quantity;
      const r = s.setQuantity(state, id, e);
      const after = r.state.items.find((i) => i.id === id).quantity;
      if (r.code) assert.equal(after, before);
      state = r.state;
    }
  }), RUNS);
});

// Feature: cart, Property 6: The minus button is disabled exactly at quantity 1
test('Property 6: minus disabled', () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 6 }), (q) => assert.equal(s.isMinusDisabled(q), q === 1)), RUNS);
});
