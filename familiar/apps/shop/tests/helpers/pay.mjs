import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const pub = new URL('../../public/', import.meta.url);
const paySource = readFileSync(new URL('pay.js', pub), 'utf8');
const shopSource = readFileSync(new URL('shop.js', pub), 'utf8');

/** Pure functions from public/pay.js (guarded module.exports). */
export function loadPay() {
  const module = { exports: {} };
  vm.runInThisContext(`(function (module) {${paySource}\n})`)(module);
  return module.exports;
}

/** index.html in jsdom with shop.js and pay.js run against it, on the payment step. */
export function loadPayPage({ storage } = {}) {
  const html = readFileSync(new URL('index.html', pub), 'utf8')
    .replace(/<script src="[a-z]+\.js"[^>]*><\/script>/g, '')
    .replace(/<familiar-ghost[\s\S]*<\/body>/, '</body>');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/' });
  const { window } = dom;
  if (storage) Object.defineProperty(window, 'sessionStorage', { value: storage, configurable: true });
  window.eval(shopSource);
  window.eval(paySource);
  window.pay.setProcessorDelay(0);
  window.pay.setClock(() => new Date('2026-06-15T12:00:00'));
  window.shop.showStep('payment');
  return { window, document: window.document, shop: window.shop, pay: window.pay };
}

export function type(page, id, value) {
  const input = page.document.getElementById(id);
  input.value = value;
  input.dispatchEvent(new page.window.Event('input', { bubbles: true }));
  return input;
}

export function fillCard(page, number, { expiry = '12/34', cvc = '123', name = 'A. Wickham' } = {}) {
  type(page, 'card-number', number);
  type(page, 'card-expiry', expiry);
  type(page, 'card-cvc', cvc);
  type(page, 'card-name', name);
}

export function mockStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    get length() { return Object.keys(data).length; },
    key: (i) => Object.keys(data)[i] ?? null,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; }
  };
}
