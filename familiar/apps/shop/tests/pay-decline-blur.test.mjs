import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPayPage, fillCard, type } from './helpers/pay.mjs';

const DECLINE = '4000 0000 0000 0002';
const DECLINE_TEXT = 'card_declined: Your card was declined. (do_not_honor)';

function blur(page, id) {
  page.document.getElementById(id).dispatchEvent(new page.window.Event('blur'));
}

async function declined(number = DECLINE) {
  const page = loadPayPage();
  fillCard(page, number);
  await page.pay.submit();
  return page;
}

const errorOf = (page, id) => page.document.getElementById(`${id}-error`);
const describedBy = (page, id) => page.document.getElementById(id).getAttribute('aria-describedby') || '';

test('decline survives blur: the error element stays, unchanged', async () => {
  const page = await declined();
  const before = errorOf(page, 'card-number');
  assert.ok(before, 'decline error is shown after submit');
  assert.equal(before.textContent, DECLINE_TEXT);

  blur(page, 'card-number');

  const after = errorOf(page, 'card-number');
  assert.equal(after, before, 'the same element is still in the page');
  assert.equal(after.textContent, DECLINE_TEXT);
  assert.equal(page.document.getElementById('card-number').getAttribute('aria-invalid'), 'true');
  assert.ok(describedBy(page, 'card-number').split(/\s+/).includes('card-number-error'));
});

test('other processor errors survive blur of their own field', async () => {
  for (const [number, field, error] of [
    ['4000 0000 0000 9995', 'card-number', 'card_declined: insufficient_funds'],
    ['4000 0000 0000 0069', 'card-expiry', 'expired_card: The card has expired.']
  ]) {
    const page = await declined(number);
    const before = errorOf(page, field);
    assert.equal(before?.textContent, error);
    blur(page, field);
    assert.equal(errorOf(page, field), before);
  }
});

test('typing a new valid card number clears the decline', async () => {
  const page = await declined();
  assert.ok(errorOf(page, 'card-number'));

  type(page, 'card-number', '4242 4242 4242 4242');

  assert.equal(errorOf(page, 'card-number'), null);
  assert.equal(page.document.getElementById('card-number').getAttribute('aria-invalid'), 'false');
  assert.ok(!describedBy(page, 'card-number').includes('card-number-error'));
});

test('editing to an invalid number then leaving replaces the decline with the validation error', async () => {
  const page = await declined();
  type(page, 'card-number', '4242');
  blur(page, 'card-number');
  assert.equal(errorOf(page, 'card-number').textContent, 'incomplete_number: Your card number is incomplete.');

  // No longer a processor error: a valid number now clears on blur like any validation error.
  type(page, 'card-number', DECLINE);
  blur(page, 'card-number');
  assert.equal(errorOf(page, 'card-number'), null);
});

test('validation errors are still re-checked on blur', () => {
  const page = loadPayPage();
  blur(page, 'card-number');
  assert.equal(errorOf(page, 'card-number').textContent, 'card_number_required: Enter a card number.');
  type(page, 'card-number', '4242 4242 4242 4242');
  blur(page, 'card-number');
  assert.equal(errorOf(page, 'card-number'), null);
});
