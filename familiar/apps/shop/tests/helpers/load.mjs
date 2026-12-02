import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const pub = new URL('../../public/', import.meta.url);
const source = readFileSync(new URL('shop.js', pub), 'utf8');

/** Pure functions from public/shop.js, loaded the way a browser-less host would (guarded module.exports). */
export function loadShop() {
  const module = { exports: {} };
  vm.runInThisContext(`(function (module) {${source}\n})`)(module);
  return module.exports;
}

/** index.html in jsdom with shop.js run against it. The Familiar ghost is left out, it is not under test. */
export function loadPage({ storage } = {}) {
  const html = readFileSync(new URL('index.html', pub), 'utf8')
    .replace(/<script src="shop.js"[^>]*><\/script>/, '')
    .replace(/<familiar-ghost[\s\S]*<\/body>/, '</body>');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/' });
  const { window } = dom;
  if (storage) Object.defineProperty(window, 'sessionStorage', { value: storage, configurable: true });
  window.eval(source);
  return { window, document: window.document, shop: window.shop };
}

export const RUNS = { numRuns: 100 };
