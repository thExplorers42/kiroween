import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPage } from './helpers/load.mjs';
import { memoryStorage, throwingStorage, beforeCutOff, atCutOff } from './helpers/delivery.mjs';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

function openDelivery(opts = {}, at = beforeCutOff) {
  const page = loadPage(opts);
  page.shop.setClock(() => at);
  page.document.getElementById('cart-continue').click();
  return page;
}
function type(page, id, value) {
  const input = page.document.getElementById(id);
  input.value = value;
  input.dispatchEvent(new page.window.Event('input', { bubbles: true }));
  return input;
}
function blur(page, id) {
  page.document.getElementById(id).dispatchEvent(new page.window.FocusEvent('blur'));
}
function fillValid(page) {
  type(page, 'delivery-email', 'sam@example.com');
  type(page, 'delivery-name', 'Sam Taylor');
  type(page, 'delivery-line1', '12 Park Street');
  type(page, 'delivery-town', 'Bristol');
  type(page, 'delivery-postcode', 'sw1a1aa');
}
const text = (page, id) => page.document.getElementById(id).textContent;

test('markup: labels, autocomplete, type, inputmode, group label, options, no test-mode notice, step indicator', () => {
  const { document } = loadPage();
  const attr = (id, a) => document.getElementById(id).getAttribute(a);
  assert.equal(attr('delivery-email', 'type'), 'email');
  assert.equal(attr('delivery-email', 'inputmode'), 'email');
  assert.equal(attr('delivery-email', 'autocomplete'), 'email');
  assert.equal(attr('delivery-name', 'autocomplete'), 'name');
  assert.equal(attr('delivery-line1', 'autocomplete'), 'address-line1');
  assert.equal(attr('delivery-town', 'autocomplete'), 'address-level2');
  assert.equal(attr('delivery-postcode', 'autocomplete'), 'postal-code');
  for (const id of ['delivery-email', 'delivery-name', 'delivery-line1', 'delivery-town', 'delivery-postcode']) {
    assert.ok(document.querySelector(`label[for=${id}]`).textContent.trim().length > 0, id);
  }
  assert.equal(document.querySelector('#delivery-method legend').textContent, 'Delivery method');
  const opt = (id) => document.querySelector(`label[for=${id}]`).textContent.replace(/\s+/g, ' ').trim();
  assert.match(opt('method-tracked48'), /Tracked 48.*Royal Mail, 2 to 3 working days, with tracking.*£3\.95/);
  assert.match(opt('method-nextday'), /Next day.*Order before 2pm UK time for next-day delivery\..*£6\.50/);
  assert.match(opt('method-collect'), /Click and collect.*Collect from our workshop in Bristol.*Free/);
  assert.match(text({ document }, 'delivery-address'), /United Kingdom/);
  assert.match(document.querySelector('#step-delivery .step-count').textContent, /Step 2 of 4/);
  assert.equal(document.querySelector('#step-delivery .notice'), null);
  assert.doesNotMatch(document.getElementById('step-delivery').textContent, /test mode|no real card/i);
  assert.equal(document.getElementById('delivery-continue').textContent, 'Continue to payment');
  assert.equal(document.getElementById('delivery-back').textContent, 'Back to cart');
  assert.equal(html.match(/<familiar-ghost/g).length, 1);
  assert.ok(html.indexOf('<familiar-ghost') < html.indexOf('</body>'));
});

test('opening step 2: Tracked 48 selected, £3.95 delivery line, total labelled Total, focus on heading, step indicator', () => {
  const page = openDelivery();
  const { document } = page;
  assert.equal(document.getElementById('method-tracked48').checked, true);
  assert.equal(text(page, 'sum-delivery'), '£3.95');
  assert.equal(text(page, 'sum-total-label'), 'Total');
  assert.equal(text(page, 'sum-total'), '£60.45');
  assert.equal(document.activeElement.id, 'step-delivery-heading');
  assert.equal(document.querySelector('[data-step-item][aria-current]').getAttribute('data-step-item'), 'delivery');
});

test('method change updates the delivery line and total in the same interaction', () => {
  const page = openDelivery();
  const { document } = page;
  document.getElementById('method-nextday').click();
  assert.equal(text(page, 'sum-delivery'), '£6.50');
  assert.equal(text(page, 'sum-total'), '£63.00');
  assert.equal(text(page, 'summary-bar-total'), '£63.00');
  document.getElementById('method-collect').click();
  assert.equal(text(page, 'sum-delivery'), 'Free');
  assert.equal(text(page, 'sum-total'), '£56.50');
});

test('cut-off: 13:59:59 allows Next day, 14:00:00 flags it, aria-disabled and rejects the choice', () => {
  const before = openDelivery({}, new Date('2026-12-02T13:59:59Z'));
  assert.equal(before.document.getElementById('method-nextday').getAttribute('aria-disabled'), 'false');
  assert.equal(before.document.getElementById('nextday-flag').hidden, true);

  const after = openDelivery({}, atCutOff);
  const { document } = after;
  assert.equal(document.getElementById('method-nextday').getAttribute('aria-disabled'), 'true');
  assert.equal(document.getElementById('nextday-flag').hidden, false);
  assert.equal(text(after, 'nextday-flag'), 'Not available after 2pm');
  document.getElementById('method-nextday').click();
  const err = document.getElementById('method-nextday-error');
  assert.ok(err);
  assert.equal(err.getAttribute('data-code'), 'next_day_cutoff_passed');
  assert.equal(document.getElementById('method-tracked48').checked, true);
  assert.equal(document.getElementById('method-nextday').checked, false);
  assert.equal(text(after, 'sum-delivery'), '£3.95');
  document.getElementById('method-collect').click();
  assert.equal(document.getElementById('method-nextday-error'), null);
});

test('Click and collect hides the address, announces it, and restores values and focus', () => {
  const page = openDelivery();
  const { document } = page;
  type(page, 'delivery-line1', '12 Park Street');
  type(page, 'delivery-postcode', 'nope');
  blur(page, 'delivery-postcode');
  assert.ok(document.getElementById('delivery-postcode-error'));
  document.getElementById('method-collect').click();
  assert.equal(document.getElementById('delivery-address').hidden, true);
  assert.equal(document.getElementById('delivery-postcode-error'), null);
  assert.equal(text(page, 'address-live'), 'Address fields hidden');
  assert.match(text(page, 'collect-message'), /Collect from our workshop in Bristol\. We email you when your order is ready\./);
  document.getElementById('method-tracked48').click();
  assert.equal(document.getElementById('delivery-address').hidden, false);
  assert.equal(text(page, 'address-live'), 'Address fields shown');
  assert.equal(document.getElementById('delivery-line1').value, '12 Park Street');
  assert.equal(document.getElementById('delivery-postcode').value, 'nope');
  assert.equal(document.activeElement.id, 'method-tracked48');
});

test('blur validates and a corrected value clears the error; a UK postcode is shown in display form', () => {
  const page = openDelivery();
  const { document } = page;
  blur(page, 'delivery-email');
  assert.equal(document.getElementById('delivery-email-error').getAttribute('data-code'), 'email_required');
  assert.equal(document.getElementById('delivery-email').getAttribute('aria-invalid'), 'true');
  type(page, 'delivery-email', 'sam@example.com');
  assert.equal(document.getElementById('delivery-email-error'), null);
  assert.equal(document.getElementById('delivery-email').getAttribute('aria-invalid'), 'false');

  type(page, 'delivery-postcode', '90210');
  blur(page, 'delivery-postcode');
  assert.equal(document.getElementById('delivery-postcode-error').getAttribute('data-code'), 'non_uk_postcode');
  assert.equal(document.getElementById('delivery-postcode').value, '90210');
  type(page, 'delivery-postcode', 'sw1a1aa');
  blur(page, 'delivery-postcode');
  assert.equal(document.getElementById('delivery-postcode-error'), null);
  assert.equal(document.getElementById('delivery-postcode').value, 'SW1A 1AA');
});

test('Continue: blocked with an error per invalid field and focus on the first; allowed moves to payment', () => {
  const page = openDelivery();
  const { document } = page;
  type(page, 'delivery-name', 'Sam Taylor');
  document.getElementById('delivery-continue').click();
  assert.equal(document.getElementById('step-delivery').hidden, false);
  for (const id of ['delivery-email', 'delivery-line1', 'delivery-town', 'delivery-postcode']) assert.ok(document.getElementById(id + '-error'), id);
  assert.equal(document.getElementById('delivery-name-error'), null);
  assert.equal(document.activeElement.id, 'delivery-email');
  for (const el of document.querySelectorAll('.field-error')) assert.equal(document.querySelectorAll('#' + el.id).length, 1);

  fillValid(page);
  document.getElementById('delivery-continue').click();
  assert.equal(document.getElementById('step-payment').hidden, false);
  assert.equal(document.getElementById('step-delivery').hidden, true);
  assert.equal(document.activeElement.id, 'step-payment-heading');
  assert.equal(page.shop.getOrderTotal(), 5650 + 395);
});

test('Continue with Click and collect ignores the hidden address; Next day past the cut-off blocks', () => {
  const page = openDelivery();
  type(page, 'delivery-email', 'sam@example.com');
  type(page, 'delivery-name', 'Sam Taylor');
  page.document.getElementById('method-collect').click();
  page.document.getElementById('delivery-continue').click();
  assert.equal(page.document.getElementById('step-payment').hidden, false);

  const late = openDelivery({}, beforeCutOff);
  fillValid(late);
  late.document.getElementById('method-nextday').click();
  late.shop.setClock(() => atCutOff);
  late.document.getElementById('delivery-continue').click();
  assert.equal(late.document.getElementById('step-payment').hidden, true);
  assert.equal(late.document.getElementById('method-nextday-error').getAttribute('data-code'), 'next_day_cutoff_passed');
  assert.equal(late.document.activeElement.id, 'method-nextday');
});

test('Back keeps the cart and typed values; the summary goes back to the placeholder in the cart', () => {
  const page = openDelivery();
  const { document } = page;
  fillValid(page);
  document.getElementById('delivery-back').click();
  assert.equal(document.getElementById('step-cart').hidden, false);
  assert.equal(page.shop.getCartState().items.length, 3);
  assert.equal(text(page, 'sum-delivery'), 'Calculated in step 2');
  document.getElementById('cart-continue').click();
  assert.equal(document.getElementById('delivery-email').value, 'sam@example.com');
  assert.equal(text(page, 'sum-delivery'), '£3.95');
});

test('persistence: details survive a reload; corrupt or throwing storage gives the default step', () => {
  const storage = memoryStorage();
  const first = openDelivery({ storage });
  fillValid(first);
  first.document.getElementById('method-collect').click();
  const saved = JSON.parse(storage.data['tw.delivery.v1']);
  assert.equal(saved.method, 'collect');

  const second = loadPage({ storage });
  second.shop.setClock(() => beforeCutOff);
  second.document.getElementById('cart-continue').click();
  assert.equal(second.document.getElementById('delivery-email').value, 'sam@example.com');
  assert.equal(second.document.getElementById('method-collect').checked, true);
  assert.equal(second.document.getElementById('delivery-address').hidden, true);

  const bad = loadPage({ storage: memoryStorage({ 'tw.delivery.v1': '{nope' }) });
  bad.document.getElementById('cart-continue').click();
  assert.equal(bad.document.getElementById('method-tracked48').checked, true);
  assert.equal(bad.document.getElementById('delivery-email').value, '');

  const broken = loadPage({ storage: throwingStorage });
  broken.document.getElementById('cart-continue').click();
  type(broken, 'delivery-email', 'a@b.co');
  assert.equal(broken.shop.getDeliveryDetails().email, 'a@b.co');
});

test('empty cart guard: step 2 never opens and focus lands on the empty cart heading', () => {
  const page = loadPage();
  for (const btn of page.document.querySelectorAll('[data-action=remove]')) btn.click();
  page.shop.showStep('delivery');
  assert.equal(page.document.getElementById('step-delivery').hidden, true);
  assert.equal(page.document.getElementById('step-cart').hidden, false);
  assert.equal(page.document.activeElement.id, 'cart-empty-heading');
});

test('every id in index.html appears once, including the delivery ids', () => {
  const all = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(all.filter((x, i) => all.indexOf(x) !== i), []);
  for (const id of ['step-delivery', 'delivery-address', 'delivery-method', 'delivery-email', 'delivery-name', 'delivery-line1', 'delivery-town', 'delivery-postcode', 'method-tracked48', 'method-nextday', 'method-collect', 'delivery-back', 'delivery-continue', 'step-payment']) assert.ok(all.includes(id), id);
});
