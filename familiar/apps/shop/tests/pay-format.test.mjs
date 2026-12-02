import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPay } from './helpers/pay.mjs';
import { RUNS } from './helpers/load.mjs';

const pay = loadPay();
const d = (s) => s.replace(/\D/g, '');

test('Feature: payment, Property 1: card number formatting preserves digits and groups in fours', () => {
  fc.assert(fc.property(fc.string(), (raw) => {
    const out = pay.formatCardNumber(raw);
    assert.equal(d(out), d(raw));
    const groups = out === '' ? [] : out.split(' ');
    groups.forEach((g, i) => {
      assert.match(g, /^\d+$/);
      if (i < groups.length - 1) assert.equal(g.length, 4);
      else assert.ok(g.length >= 1 && g.length <= 4);
    });
  }), RUNS);
});

test('Feature: payment, Property 2: expiry formatting inserts the separator after two digits and is reversible', () => {
  fc.assert(fc.property(fc.string(), (raw) => {
    const out = pay.formatExpiry(raw);
    assert.equal(d(out), d(raw).slice(0, 4));
    if (d(raw).length >= 2) assert.equal(out[2], '/');
    else assert.ok(!out.includes('/'));
    assert.equal(pay.formatExpiry(out), out);
  }), RUNS);
});
