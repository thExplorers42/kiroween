import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPayPage, fillCard, type, mockStorage } from './helpers/pay.mjs';
import { fixFor } from './helpers/fixes.mjs';
import { throwingStorage } from './helpers/delivery.mjs';

const doc = (p, id) => p.document.getElementById(id);
const errText = (p, id) => p.document.getElementById(id + '-error')?.textContent;

const CASES = [
  ['4000 0000 0000 0002', 'card-number', 'card_declined: Your card was declined. (do_not_honor)'],
  ['4000 0000 0000 9995', 'card-number', 'card_declined: insufficient_funds'],
  ['4000 0000 0000 0069', 'card-expiry', 'expired_card: The card has expired.'],
  ['4000 0000 0000 0127', 'card-cvc', "incorrect_cvc: The card's security code is incorrect."]
];
for (const [number, field, message] of CASES) {
  test(`test card ${number} shows ${message}`, async () => {
    const p = loadPayPage();
    fillCard(p, number);
    await p.pay.submit();
    assert.equal(errText(p, field), message);
    assert.equal(p.document.activeElement.id, field);
    assert.match(fixFor('payment', message), /nothing was charged/i);
  });
}

test('4242 success moves to step 4 with an order number', async () => {
  const p = loadPayPage();
  fillCard(p, '4242 4242 4242 4242');
  await p.pay.submit();
  assert.equal(doc(p, 'step-confirmation').hidden, false);
  assert.match(doc(p, 'confirm-order-number').textContent, /^TW-/);
});

test('double activation starts one processPayment call and shows a processing status', async () => {
  const p = loadPayPage();
  p.pay.setProcessorDelay(20);
  fillCard(p, '4242 4242 4242 4242');
  const first = p.pay.submit();
  assert.equal(doc(p, 'pay-button').getAttribute('aria-disabled'), 'true');
  assert.equal(doc(p, 'pay-status').hidden, false);
  const second = await p.pay.submit();
  assert.equal(second, null);
  await first;
  assert.equal(doc(p, 'step-confirmation').hidden, false);
});

test('sessionStorage that throws does not break payment', async () => {
  const p = loadPayPage({ storage: throwingStorage });
  fillCard(p, '4242 4242 4242 4242');
  await p.pay.submit();
  assert.equal(doc(p, 'step-confirmation').hidden, false);
});

test('empty submit focuses the first invalid field and shows its error', async () => {
  const p = loadPayPage();
  await p.pay.submit();
  assert.equal(p.document.activeElement.id, 'card-number');
  assert.equal(errText(p, 'card-number'), 'card_number_required: Enter a card number.');
  assert.equal(doc(p, 'card-number').getAttribute('aria-invalid'), 'true');
});

test('formatting, digit-only security code and test card activation', () => {
  const p = loadPayPage();
  assert.equal(type(p, 'card-number', '4242424242424242').value, '4242 4242 4242 4242');
  assert.equal(type(p, 'card-expiry', '1234').value, '12/34');
  assert.equal(type(p, 'card-cvc', '1a2b').value, '12');
  p.document.querySelector('[data-card="4000 0000 0000 0127"]').click();
  assert.equal(doc(p, 'card-number').value, '4000 0000 0000 0127');
});

test('security code is re-checked when the card type changes', () => {
  const p = loadPayPage();
  type(p, 'card-number', '4242424242424242');
  type(p, 'card-cvc', '123');
  type(p, 'card-number', '378282246310005');
  assert.equal(errText(p, 'card-cvc').startsWith('invalid_cvc'), true);
});

test('bank check: dialog opens, traps focus, Escape cancels, focus returns to Pay', async () => {
  const p = loadPayPage();
  fillCard(p, '4000 0027 6000 3184');
  await p.pay.submit();
  const dlg = doc(p, 'bank-check');
  assert.equal(dlg.hidden, false);
  assert.equal(p.document.querySelector('.checkout').hasAttribute('inert'), true);
  assert.equal(p.document.activeElement.id, 'bank-check-complete');
  const tab = (shiftKey) => p.document.dispatchEvent(new p.window.KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }));
  doc(p, 'bank-check-cancel').focus(); tab(false);
  assert.equal(p.document.activeElement.id, 'bank-check-complete');
  tab(true);
  assert.equal(p.document.activeElement.id, 'bank-check-cancel');
  p.document.dispatchEvent(new p.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(dlg.hidden, true);
  assert.equal(p.document.querySelector('.checkout').hasAttribute('inert'), false);
  assert.equal(p.document.activeElement.id, 'pay-button');
  assert.equal(errText(p, 'card-number'), 'authentication_failed: We are unable to authenticate your payment method.');
});

test('bank check: Complete check advances to step 4', async () => {
  const p = loadPayPage();
  fillCard(p, '4000 0027 6000 3184');
  await p.pay.submit();
  await p.pay.completeBankCheck();
  assert.equal(doc(p, 'step-confirmation').hidden, false);
});

test('pay button shows the same total as the summary', () => {
  const p = loadPayPage();
  p.shop.setDeliveryCost(395);
  p.shop.showStep('payment');
  assert.equal(doc(p, 'pay-button').textContent, 'Pay ' + p.shop.formatMoney(p.shop.getOrderTotal()));
  assert.equal(doc(p, 'summary-bar-total').textContent, p.shop.formatMoney(p.shop.getOrderTotal()));
});

test('markup: autocomplete values and labels', () => {
  const p = loadPayPage();
  const ac = { 'card-number': 'cc-number', 'card-expiry': 'cc-exp', 'card-cvc': 'cc-csc', 'card-name': 'cc-name' };
  for (const [id, v] of Object.entries(ac)) {
    assert.equal(doc(p, id).getAttribute('autocomplete'), v);
    assert.ok(p.document.querySelector(`label[for="${id}"]`));
  }
  assert.equal(p.document.querySelectorAll('#test-card-list button').length, 6);
});

// copy rules over requirements.md
test('each Fix line in requirements.md follows the copy rules', () => {
  const md = readFileSync(new URL('../.kiro/specs/payment/requirements.md', import.meta.url), 'utf8').split('\n');
  const fixes = [];
  md.forEach((line, i) => {
    const m = /^\s+- Fix: (.*)$/.exec(line);
    if (!m) return;
    let criterion = '';
    for (let j = i - 1; j >= 0; j--) if (/THEN THE Checkout SHALL show the error/.test(md[j])) { criterion = md[j]; break; }
    fixes.push({ fix: m[1], criterion });
  });
  assert.equal(fixes.length, 12);
  for (const { fix, criterion } of fixes) {
    const sentences = fix.replace(/\bA\. /g, 'A ').split(/(?<=[.!?])\s+/).filter(Boolean);
    assert.ok(sentences.length <= 2, fix);
    assert.doesNotMatch(fix, /\b(fraud|fraudulent|your fault|you (?:did|made) (?:it )?wrong|you failed)\b/i, fix);
    assert.doesNotMatch(fix, /^[a-z_]+:/, fix);
    if (/card_declined|expired_card|incorrect_cvc/.test(criterion)) assert.match(fix, /nothing was charged/i, fix);
    if (/authentication_failed/.test(criterion)) assert.match(fix, /Nothing was charged/, fix);
  }
});
