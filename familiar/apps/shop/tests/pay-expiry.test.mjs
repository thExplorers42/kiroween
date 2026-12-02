import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPay } from './helpers/pay.mjs';
import { RUNS } from './helpers/load.mjs';

const pay = loadPay();
const NOW = new Date('2026-06-15T12:00:00');

test('Feature: payment, Property 5: expiry format and month range determine validity', () => {
  fc.assert(fc.property(fc.oneof(fc.string(), fc.tuple(fc.integer({ min: 0, max: 99 }), fc.integer({ min: 0, max: 99 })).map(([m, y]) => String(m).padStart(2, '0') + '/' + String(y).padStart(2, '0'))), (s) => {
    const m = /^(\d{2})\/(\d{2})$/.exec(s);
    const formatOk = !!m && Number(m[1]) >= 1 && Number(m[1]) <= 12;
    const r = pay.validateExpiry(s, NOW);
    assert.equal(!r.valid && r.code === 'invalid_expiry', !formatOk);
  }), RUNS);
});

test('Feature: payment, Property 6: expiry date comparison determines expiration', () => {
  const nowArb = fc.date({ min: new Date('2020-01-01T00:00:00'), max: new Date('2040-12-31T23:00:00'), noInvalidDate: true });
  fc.assert(fc.property(fc.integer({ min: 1, max: 12 }), fc.integer({ min: 20, max: 45 }), nowArb, (month, yy, now) => {
    const s = String(month).padStart(2, '0') + '/' + yy;
    const lastDay = new Date(2000 + yy, month, 0);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const r = pay.validateExpiry(s, now);
    assert.equal(!r.valid && r.code === 'expired_date', lastDay < startOfToday);
  }), RUNS);
});

test('the last day of the expiry month is still valid', () => {
  assert.equal(pay.validateExpiry('06/26', new Date('2026-06-30T23:59:00')).valid, true);
  assert.equal(pay.validateExpiry('06/26', new Date('2026-07-01T00:01:00')).code, 'expired_date');
  assert.equal(pay.validateExpiry('02/28', new Date('2028-02-29T10:00:00')).valid, true);
});
