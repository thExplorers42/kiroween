import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadShop, RUNS } from './helpers/load.mjs';
const s = loadShop();

// Feature: cart, Property 9: Gift note counter reflects exact character count
test('Property 9: counter', () => {
  fc.assert(fc.property(fc.string({ maxLength: 400 }), (t) => assert.equal(s.giftNoteCounterText(t), `${t.length} / 150`)), RUNS);
});

// Feature: cart, Property 10: Gift note validity follows the 150-character boundary
test('Property 10: validity', () => {
  fc.assert(fc.property(fc.string({ maxLength: 400 }), (t) => {
    const r = s.validateGiftNote(t);
    assert.equal(r.valid, t.length <= 150);
    if (!r.valid) assert.equal(r.code, 'gift_note_too_long');
  }), RUNS);
  assert.equal(s.validateGiftNote('').valid, true);
  assert.equal(s.validateGiftNote('x'.repeat(150)).valid, true);
  assert.equal(s.validateGiftNote('x'.repeat(151)).valid, false);
});
