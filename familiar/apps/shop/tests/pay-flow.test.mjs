import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadPayPage, fillCard, type, mockStorage } from './helpers/pay.mjs';
import { throwingStorage } from './helpers/delivery.mjs';

const OK = '4242 4242 4242 4242';

// Property 12 and 13
test('Feature: payment, Property 12: successful payment clears card secrets from memory and storage', async () => {
  await fc_check(fcSuccessCards(), async (number, cvc) => {
    const storage = mockStorage({ leak: 'x' });
    const page = loadPayPage({ storage });
    fillCard(page, number, { cvc });
    // a hostile earlier write must be scrubbed
    storage.setItem('stray', number.replace(/\s/g, ''));
    await page.pay.submit();
    const state = page.pay.getCardState();
    assert.deepEqual([state.cardNumber, state.expiry, state.cvc], ['', '', '']);
    for (const id of ['card-number', 'card-expiry', 'card-cvc']) assert.equal(page.document.getElementById(id).value, '');
    assert.ok(!JSON.stringify(storage.data).includes(number.replace(/\s/g, '')));
    assert.equal(page.document.getElementById('step-confirmation').hidden, false);
    assert.match(page.document.getElementById('confirm-order-number').textContent, /^WC-\d{6}$/);
  });
});

test('Feature: payment, Property 13: card secrets are never persisted to storage', async () => {
  const outcomes = ['4242424242424242', '4000000000000002', '4000000000000127', '4000002760003184'];
  for (const number of outcomes) {
    const storage = mockStorage();
    const page = loadPayPage({ storage });
    const secrets = [number, '12/34', '987'];
    const noLeak = () => { const all = JSON.stringify(storage.data); secrets.forEach((s) => assert.ok(!all.includes(s))); };
    fillCard(page, number, { cvc: '987' }); noLeak();
    await page.pay.submit(); noLeak();
    if (!page.document.getElementById('bank-check').hidden) { page.pay.cancelBankCheck(); noLeak(); }
  }
});

// Property 14
test('Feature: payment, Property 14: a processor error preserves non-secret fields, clears the CVC, and re-enables payment', async () => {
  const cases = ['4000000000000002', '4000000000009995', '4000000000000069', '4000000000000127', '4000002760003184'];
  for (const number of cases) {
    const page = loadPayPage();
    fillCard(page, number, { cvc: '321', name: 'Sam Taylor' });
    const before = page.document.getElementById('card-number').value;
    await page.pay.submit();
    if (number.endsWith('3184')) page.pay.cancelBankCheck();
    assert.equal(page.document.getElementById('card-number').value, before);
    assert.equal(page.document.getElementById('card-expiry').value, '12/34');
    assert.equal(page.document.getElementById('card-name').value, 'Sam Taylor');
    assert.equal(page.document.getElementById('card-cvc').value, '');
    assert.equal(page.document.getElementById('pay-button').getAttribute('aria-disabled'), 'false');
    assert.equal(page.document.getElementById('step-payment').hidden, false);
    assert.equal(page.document.getElementById('step-confirmation').hidden, true);
  }
});

// helpers
function fcSuccessCards() {
  return fc.tuple(fc.constantFrom(OK, '4111 1111 1111 1111', '5555 5555 5555 4444'), fc.integer({ min: 100, max: 999 }).map(String));
}
async function fc_check(arb, fn) {
  await fc.assert(fc.asyncProperty(arb, async ([n, c]) => { await fn(n, c); }), { numRuns: 20 });
}
