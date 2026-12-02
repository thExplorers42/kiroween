import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';
import { stateArb, ids } from './helpers/cases.mjs';
const s = loadShop();

// Feature: cart, Property 7: Removing a Cart_Item removes exactly that item and recalculates the summary
test('Property 7: remove', () => {
  fc.assert(fc.property(stateArb.filter((st) => st.items.length > 0), fc.nat(), (st, n) => {
    const victim = st.items[n % st.items.length];
    const out = s.removeItem(st, victim.id);
    assert.deepEqual(out.items, st.items.filter((i) => i.id !== victim.id));
    assert.equal(s.computeSubtotal(out.items), s.computeSubtotal(st.items) - s.lineTotal(s.getCatalogue().find((c) => c.id === victim.id), victim.quantity));
  }), RUNS);
});

// Feature: cart, Property 8: Continue_Button is disabled exactly when the cart is empty
test('Property 8: continue disabled', () => {
  fc.assert(fc.property(stateArb, (st) => assert.equal(s.isContinueDisabled(st), st.items.length === 0)), RUNS);
});

// Feature: cart, Property 16: Continuing is allowed if and only if the cart is non-empty and no field is invalid
test('Property 16: guard', () => {
  const inv = fc.record({ quantity: fc.subarray(['qty-fig-cedar', 'qty-pepper-amber', 'qty-winter-pear']), giftNote: fc.boolean(), discount: fc.boolean() });
  fc.assert(fc.property(stateArb, inv, (st, invalid) => {
    const r = s.canContinue({ ...st, invalid });
    const qtyVisible = invalid.quantity.filter((q) => st.items.some((i) => '#' + q === s.getCatalogue().find((c) => c.id === i.id).qtyInputId));
    const anyInvalid = qtyVisible.length > 0 || invalid.giftNote || invalid.discount;
    assert.equal(r.allowed, st.items.length > 0 && !anyInvalid);
    if (!r.allowed) {
      const expected = qtyVisible.length ? '#' + qtyVisible[0] : invalid.giftNote ? '#gift-note-input' : invalid.discount ? '#discount-code' : '#cart-continue';
      assert.equal(r.firstInvalidFieldId, expected);
    }
  }), RUNS);
  assert.deepEqual(s.canContinue({ ...s.defaultCartState(), giftNote: 'x'.repeat(151) }), { allowed: false, firstInvalidFieldId: '#gift-note-input' });
});

// Feature: cart, Property 17: Saving then loading a Cart_State is a round trip
test('Property 17: round trip', () => {
  fc.assert(fc.property(stateArb, (st) => {
    assert.deepEqual(s.deserializeCartState(s.serializeCartState(st)), st);
    const store = new Map();
    const storage = { setItem: (k, v) => store.set(k, v), getItem: (k) => (store.has(k) ? store.get(k) : null) };
    assert.equal(s.saveCartState(st, storage), true);
    assert.deepEqual(s.loadCartState(storage), st);
  }), RUNS);
});

// Feature: cart, Property 18: A corrupt stored value falls back to the default cart
test('Property 18: corrupt value', () => {
  const bad = fc.oneof(fc.string().filter((t) => { try { const d = JSON.parse(t); return !(d && Array.isArray(d.items) && typeof d.giftNote === 'string' && (d.discountCode === null || d.discountCode === 'HAUNT10')); } catch { return true; } }),
    fc.constantFrom('{', '{"items":1}', '{"giftNote":"x"}', 'null', '[]', '{"items":[],"giftNote":3,"discountCode":null}'));
  fc.assert(fc.property(bad, (raw) => {
    const storage = { getItem: () => raw, setItem() {} };
    assert.deepEqual(s.loadCartState(storage), s.defaultCartState());
  }), RUNS);
});

// Feature: cart, Property 19: Storage failures never lose in-memory state
test('Property 19: storage failures', () => {
  const boom = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  fc.assert(fc.property(stateArb, (st) => {
    const copy = JSON.parse(JSON.stringify(st));
    assert.doesNotThrow(() => s.saveCartState(st, boom));
    assert.equal(s.saveCartState(st, boom), false);
    assert.deepEqual(st, copy);
    assert.deepEqual(s.loadCartState(boom), s.defaultCartState());
    assert.equal(s.saveCartState(st, null), false);
  }), RUNS);
  assert.ok(ids.length === 3);
});
