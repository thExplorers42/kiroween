import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { matchError, genericFix, hashString } from '../src/rewrite.mjs';
import { normalizeMessage, templateToRegex } from '../src/compile.mjs';
import { rng } from './util.mjs';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = (f) => readFileSync(join(src, f), 'utf8');

// Load the real runtime (paper-art.js, then familiar.js) in a vm context with a minimal browser stub.
function loadRuntime() {
  const defined = {};
  class HTMLElement {}
  const window = {
    customElements: { get: (n) => defined[n], define: (n, c) => { defined[n] = c; } },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {},
    location: { href: 'http://localhost/' },
  };
  const ctx = vm.createContext({ window, HTMLElement, customElements: window.customElements, document: { currentScript: null, querySelector: () => null, readyState: 'loading', addEventListener() {} }, localStorage: undefined, console });
  ctx.globalThis = ctx;
  vm.runInContext(read('paper-art.js') + '\n' + read('familiar.js'), ctx, { filename: 'runtime.js' });
  return { window, defined };
}

// The matcher helpers are private to the IIFE. Slice their source text out of familiar.js and evaluate it alone.
function loadHelpers() {
  const text = read('familiar.js');
  const start = text.indexOf('  const norm = ');
  const endMarker = "return sentence(m) || 'Check this field and try again.';\n  }";
  const end = text.indexOf(endMarker, start);
  assert.ok(start > 0 && end > start, 'could not locate the matcher helpers in familiar.js');
  const body = text.slice(start, end + endMarker.length);
  // Blank out the lines in between that need a DOM (isVisible) so only pure helpers remain.
  const pure = body.split('\n').filter((l) => !/^\s*const isVisible /.test(l)).join('\n');
  return vm.runInNewContext(`(function(){${pure}\nreturn { norm, hash, matchError, genericFix, DEFAULT_QUIPS };})()`);
}

const manifest = {
  errors: [
    { id: 'exact', message: 'PC-01: Postcode failed', match: { exact: 'pc-01: postcode failed' }, code: 'PC-01', fix: 'x' },
    { id: 'regex', message: 'Only {n} left', match: { regex: templateToRegex('Only {n} left') }, code: '' },
    { id: 'code', message: 'card_declined: Your card was declined.', match: { exact: 'card_declined: your card was declined' }, code: 'card_declined' },
    { id: 'badre', message: 'bad', match: { regex: '([' }, code: '' },
    { id: 'dup', message: 'Dup', match: { exact: 'dup' }, code: 'ERR-7' },
  ],
};

const FIXED = [
  'PC-01: Postcode failed', 'pc-01:   POSTCODE   failed.', '  PC-01: Postcode failed!!  ', 'PC-01: something else',
  'Only 3 left', 'only 12 LEFT.', 'Only  3 left', 'card_declined: insufficient_funds', 'card_declined: Your card was declined.',
  'ERR-7: anything', 'Totally new error', '', '   ', 'E1001: Mandatory field not populated', 'processing_error: ref 0x7F3A',
  'NullPointerException at Foo.bar(Foo.java:12)', 'Card has expired', 'Tab\tand\nnewline', 'Ünïcödé 👻 text', 'x'.repeat(300), 'invalid_cvc: bad',
];
const WORDS = ['required', 'declined', 'expired', 'postcode', 'email', 'too long', 'too short', 'date', 'timeout', 'invalid', 'format', 'Only 4 left', 'PC-01:', 'ERR-7:', 'card_declined:', 'E-001', 'x', 'Boo', '  ', '.', '!', 'ß', '👻'];
const seed = 20240601;
const rand = rng(seed);
const GENERATED = Array.from({ length: 200 }, () => Array.from({ length: 1 + rand.int(5) }, () => rand.pick(WORDS)).join(rand.pick([' ', '  ', ': ', '\t'])) + rand.pick(['', '.', '!', ' ']));
const MESSAGES = [...FIXED, ...GENERATED];

test('the browser runtime and the kit agree on matching', () => {
  const rt = loadHelpers();
  for (const msg of MESSAGES) {
    const tag = JSON.stringify(msg) + ` (seed ${seed})`;
    assert.equal(rt.norm(msg), normalizeMessage(msg), 'norm ' + tag);
    assert.equal(rt.hash(msg), hashString(msg), 'hash ' + tag);
    assert.equal(rt.hash(rt.norm(msg)), hashString(normalizeMessage(msg)), 'hash(norm) ' + tag);
    assert.equal(rt.matchError(manifest, msg)?.id ?? null, matchError(manifest, msg)?.id ?? null, 'matchError ' + tag);
    assert.equal(rt.genericFix(msg), genericFix(msg), 'genericFix ' + tag);
  }
  // Sanity: the table exercises every match path and no match.
  const ids = new Set(MESSAGES.map((m) => matchError(manifest, m)?.id ?? null));
  for (const want of ['exact', 'regex', 'code', 'dup', null]) assert.ok(ids.has(want), 'table covers ' + want);
  assert.equal(rt.matchError(null, 'x'), null);
  assert.equal(rt.matchError({}, 'x'), null);
});

test('the loaded runtime exposes genericFix through Familiar.rewrite when no element is mounted', async () => {
  const { window, defined } = loadRuntime();
  assert.equal(typeof defined['familiar-ghost'], 'function');
  for (const msg of FIXED.filter((m) => m.trim())) { const r = await window.Familiar.rewrite(msg); assert.deepEqual([r.quip, r.fix], ['', genericFix(msg)], msg); }
});

test('the offline quip in familiar.js uses hash(norm(message)) % quips.length, like fallbackRewrite', () => {
  assert.match(read('familiar.js'), /q\[hash\(norm\(message\)\) % q\.length\]/);
  assert.match(read('rewrite.mjs'), /quips\[hashString\(normalizeMessage\(message\)\) % quips\.length\]/);
});

test('the code-prefix regex is textually identical across compile.mjs, rewrite.mjs, audit.mjs and familiar.js', () => {
  const core = String.raw`[A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+`;
  // compile.mjs and rewrite.mjs and familiar.js use /^(CORE):/ ; audit.mjs builds (?:CORE):\s as a string.
  for (const f of ['compile.mjs', 'rewrite.mjs', 'familiar.js']) assert.ok(read(f).includes('/^(' + core + '):/'), f);
  assert.ok(read('audit.mjs').includes('(?:' + core + '):\\s'), 'audit.mjs');
});
