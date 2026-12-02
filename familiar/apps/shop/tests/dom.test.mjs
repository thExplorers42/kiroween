import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { loadPage, loadShop, RUNS } from './helpers/load.mjs';
import { fixFor } from './helpers/fixes.mjs';

const fieldFor = { quantity_limit: 'qty-fig-cedar', out_of_stock: 'qty-winter-pear', invalid_quantity: 'qty-fig-cedar', gift_note_too_long: 'gift-note-input', code_required: 'discount-code', invalid_code: 'discount-code', code_expired: 'discount-code', empty_cart: 'cart-continue' };

// Feature: cart, Property 20: Field_Error rendering is well-formed for every error code
test('Property 20: Field_Error rendering', () => {
  const { document, shop } = loadPage();
  fc.assert(fc.property(fc.constantFrom(...Object.keys(fieldFor)), (code) => {
    const fid = fieldFor[code];
    const input = document.getElementById(fid);
    const el = shop.renderFieldError(fid, code);
    assert.ok(el.classList.contains('field-error'));
    assert.equal(document.querySelectorAll('#' + el.id).length, 1);
    assert.ok(input.getAttribute('aria-describedby').split(' ').includes(el.id));
    if (input.tagName !== 'BUTTON') assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.equal(el.textContent, shop.ERRORS[code].message);
    assert.equal(el.children.length, 0);
    assert.equal(document.getElementById('cart-live').textContent, shop.ERRORS[code].message);
    shop.clearFieldError(fid);
    assert.equal(document.getElementById(el.id), null);
    if (input.tagName !== 'BUTTON') assert.equal(input.getAttribute('aria-invalid'), 'false');
    assert.ok(!(input.getAttribute('aria-describedby') || '').includes(el.id));
  }), RUNS);
});

test('default load: 3 items at quantity 1, decorative photos with fixed size, no test-mode notice, placeholders', () => {
  const { document } = loadPage();
  const items = [...document.querySelectorAll('.cart-item')];
  assert.equal(items.length, 3);
  assert.ok(items.every((i) => !i.hidden && i.querySelector('input').value === '1'));
  const photos = [...document.querySelectorAll('.cart-item img.item-photo')];
  assert.equal(photos.length, 3);
  assert.ok(photos.every((img) => img.getAttribute('alt') === '' && img.getAttribute('width') && img.getAttribute('height')));
  assert.ok(photos.every((img) => /^img\/candle-(fig|pepper|pear)\.webp$/.test(img.getAttribute('src'))));
  assert.doesNotMatch(document.body.textContent, /test mode|no real card|\bdemo\b/i);
  assert.equal(document.getElementById('sum-delivery').textContent, 'Calculated in step 2');
  assert.equal(document.getElementById('sum-total-label').textContent, 'Total before delivery');
  assert.equal(document.getElementById('sum-total').textContent, '£56.50');
});

test('accessible labels per candle', () => {
  const { document } = loadPage();
  for (const [id, name] of [['fig-cedar', 'Fig and Cedar'], ['pepper-amber', 'Pepper and Amber'], ['winter-pear', 'Winter Pear']]) {
    const li = document.querySelector(`[data-item="${id}"]`);
    assert.equal(li.querySelector('[data-action=minus]').getAttribute('aria-label'), `Decrease quantity of ${name}`);
    assert.equal(li.querySelector('[data-action=plus]').getAttribute('aria-label'), `Increase quantity of ${name}`);
    assert.equal(li.querySelector('[data-action=remove]').getAttribute('aria-label'), `Remove ${name}`);
    assert.equal(document.querySelector(`label[for=qty-${id}]`).textContent, `Quantity of ${name}`);
  }
});

test('each id appears once in index.html', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const all = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(all.filter((x, i) => all.indexOf(x) !== i), []);
  for (const id of ['step-cart', 'cart-items', 'cart-empty', 'gift-note', 'discount', 'order-summary', 'gift-note-input', 'gift-note-count', 'discount-code', 'discount-apply', 'discount-remove', 'cart-continue']) assert.ok(all.includes(id), id);
  assert.equal(html.match(/<familiar-ghost/g).length, 1);
});

test('stepper, remove, empty cart, restore', () => {
  const { document, shop } = loadPage();
  const click = (sel) => document.querySelector(sel).click();
  click('[data-item=winter-pear] [data-action=plus]');
  assert.equal(document.getElementById('qty-winter-pear').value, '2');
  assert.equal(document.getElementById('line-winter-pear').textContent, '£33.00');
  assert.equal(document.querySelector('[data-item=winter-pear] [data-action=minus]').getAttribute('aria-disabled'), 'false');
  click('[data-item=winter-pear] [data-action=minus]');
  assert.equal(document.querySelector('[data-item=winter-pear] [data-action=minus]').getAttribute('aria-disabled'), 'true');
  click('[data-item=fig-cedar] [data-action=remove]');
  assert.equal(document.activeElement.getAttribute('data-item'), 'pepper-amber');
  assert.equal(shop.getOrderTotal(), 3850);
  click('[data-item=pepper-amber] [data-action=remove]');
  click('[data-item=winter-pear] [data-action=remove]');
  assert.equal(document.activeElement.id, 'cart-empty-heading');
  assert.equal(document.getElementById('sum-subtotal').textContent, '£0.00');
  assert.equal(document.getElementById('sum-total').textContent, '£0.00');
  assert.equal(document.getElementById('cart-continue').getAttribute('aria-disabled'), 'true');
  click('#cart-continue');
  assert.ok(document.getElementById('cart-continue-error'));
  click('#cart-restore');
  assert.equal(document.querySelectorAll('.cart-item:not([hidden])').length, 3);
  assert.equal(document.getElementById('cart-continue-error'), null);
  assert.equal(document.getElementById('cart-continue').getAttribute('aria-disabled'), 'false');
});

test('quantity errors keep the last valid quantity and clear on correction', () => {
  const { document, shop } = loadPage();
  const input = document.getElementById('qty-winter-pear');
  input.value = '5'; input.dispatchEvent(new document.defaultView.Event('change'));
  assert.equal(document.getElementById('qty-winter-pear-error').getAttribute('data-code'), 'out_of_stock');
  assert.equal(shop.getCartState().items.find((i) => i.id === 'winter-pear').quantity, 1);
  input.value = '3'; input.dispatchEvent(new document.defaultView.Event('input'));
  assert.equal(document.getElementById('qty-winter-pear-error'), null);
  assert.equal(input.getAttribute('aria-invalid'), 'false');
  const fig = document.getElementById('qty-fig-cedar');
  fig.value = '9'; fig.dispatchEvent(new document.defaultView.Event('change'));
  assert.equal(document.getElementById('qty-fig-cedar-error').getAttribute('data-code'), 'quantity_limit');
  document.getElementById('cart-continue').click();
  assert.equal(document.activeElement.id, 'qty-fig-cedar');
  assert.equal(document.getElementById('step-cart').hidden, false);
});

test('discount: applied, announced, recalculated, kept on error, removed', () => {
  const { document, shop } = loadPage();
  const code = document.getElementById('discount-code');
  code.value = '  hAuNt10 '; document.getElementById('discount-apply').click();
  assert.equal(document.getElementById('discount-live').textContent, 'Discount applied');
  assert.equal(document.getElementById('discount-applied').hidden, false);
  assert.equal(document.getElementById('sum-discount').textContent, '−£5.65');
  assert.equal(document.getElementById('sum-total').textContent, '£50.85');
  code.value = 'waxoff15'; document.getElementById('discount-apply').click();
  assert.equal(document.getElementById('discount-code-error').getAttribute('data-code'), 'code_expired');
  assert.equal(shop.getCartState().discountCode, 'HAUNT10');
  code.value = 'nope'; code.dispatchEvent(new document.defaultView.Event('input'));
  assert.equal(document.getElementById('discount-code-error'), null);
  document.getElementById('discount-apply').click();
  assert.equal(document.getElementById('discount-code-error').getAttribute('data-code'), 'invalid_code');
  code.value = ''; document.getElementById('discount-apply').click();
  assert.equal(document.getElementById('discount-code-error').getAttribute('data-code'), 'code_required');
  document.getElementById('discount-remove').click();
  assert.equal(document.getElementById('sum-discount').textContent, '£0.00');
});

test('gift note counter, error over 150, clears, persists', () => {
  const { document, window, shop } = loadPage();
  const note = document.getElementById('gift-note-input');
  note.value = 'x'.repeat(163); note.dispatchEvent(new window.Event('input'));
  assert.equal(document.getElementById('gift-note-count').textContent, '163 / 150');
  assert.equal(document.getElementById('gift-note-input-error').getAttribute('data-code'), 'gift_note_too_long');
  note.value = 'x'.repeat(12); note.dispatchEvent(new window.Event('input'));
  assert.equal(document.getElementById('gift-note-count').textContent, '12 / 150');
  assert.equal(document.getElementById('gift-note-input-error'), null);
  assert.equal(shop.getCartState().giftNote.length, 12);
});

test('summary bar toggles aria-expanded', () => {
  const { document } = loadPage();
  const bar = document.getElementById('summary-toggle');
  assert.equal(bar.getAttribute('aria-expanded'), 'false');
  bar.click(); assert.equal(bar.getAttribute('aria-expanded'), 'true');
  bar.click(); assert.equal(bar.getAttribute('aria-expanded'), 'false');
});

test('setDeliveryCost updates label and total', () => {
  const { document, shop } = loadPage();
  shop.setDeliveryCost(395);
  assert.equal(document.getElementById('sum-total-label').textContent, 'Total');
  assert.equal(shop.getOrderSummary().delivery, 395);
  assert.equal(shop.getOrderTotal(), 5650 + 395);
});

test('continue moves to delivery and focuses its heading; saved state restores on reload', () => {
  const store = new Map();
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) };
  const a = loadPage({ storage });
  a.document.querySelector('[data-item=fig-cedar] [data-action=plus]').click();
  a.document.getElementById('cart-continue').click();
  assert.equal(a.document.getElementById('step-delivery').hidden, false);
  assert.equal(a.document.getElementById('step-cart').hidden, true);
  assert.equal(a.document.activeElement.id, 'step-delivery-heading');
  a.document.getElementById('delivery-back').click();
  assert.equal(a.document.getElementById('qty-fig-cedar').value, '2');
  const b = loadPage({ storage });
  assert.equal(b.document.getElementById('qty-fig-cedar').value, '2');
  const broken = loadPage({ storage: { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } } });
  assert.equal(broken.document.querySelectorAll('.cart-item:not([hidden])').length, 3);
});

test('gift note announcement is throttled to once per second', () => {
  const s = loadShop();
  let t = 0; const timers = []; const said = [];
  const say = s.createThrottledAnnouncer((x) => said.push(x), 1000, () => t, (fn, ms) => { timers.push({ fn, at: t + ms }); return timers.length; });
  say('1'); t = 100; say('2'); t = 300; say('3');
  assert.deepEqual(said, ['1']);
  t = 1000; timers[0].fn();
  assert.deepEqual(said, ['1', '3']);
});

test('Wisp fix copy lint: 2 sentences or fewer, no blame, no money jokes, no pressure, not the code', () => {
  const { ERRORS } = loadShop();
  const reqs = readFileSync(new URL('../.kiro/specs/cart/requirements.md', import.meta.url), 'utf8');
  for (const [code, e] of Object.entries(ERRORS)) {
    if (e.live) continue; // delivery codes are linted against the delivery spec in delivery-copy.test.mjs
    assert.ok(reqs.includes(`"${e.message}"`), `${code} message matches requirements.md`);
    const fix = fixFor('cart', e.message);
    assert.ok(fix, `${code} has a Fix line in requirements.md`);
    assert.equal(e.fix, undefined, `${code} has no in-app fix copy`);
    assert.ok((fix.match(/[.!?](\s|$)/g) || []).length <= 2, `${code} sentences`);
    assert.ok(!/\b(you (forgot|failed|should have)|your fault|wrong|hurry|quick|only \d+ left|afford|cheap|expensive)\b/i.test(fix), code);
    assert.ok(!fix.startsWith(code));
  }
});
