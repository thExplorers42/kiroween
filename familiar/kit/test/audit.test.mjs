import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditSource } from '../src/audit.mjs';

const manifest = { errors: [
  { id: 'p:1', message: "invalid_cvc: Your card's security code is incomplete.", match: { exact: "invalid_cvc: your card's security code is incomplete" }, code: 'invalid_cvc', fix: 'x' },
  { id: 'p:2', message: 'next_day_cutoff_passed: Too late.', match: { exact: 'next_day_cutoff_passed: too late' }, code: 'next_day_cutoff_passed', fix: 'y' },
  { id: 'p:3', message: 'next_day_cutoff_passed: Too late.', match: { exact: 'next_day_cutoff_passed: too late' }, code: 'next_day_cutoff_passed', fix: 'y' },
] };

test('audit matches strings with apostrophes and does not flag a string shared by two criteria (both found by Kiro)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-'));
  writeFileSync(join(dir, 'a.js'), `const a = "invalid_cvc: Your card's security code is incomplete.";\nconst b = 'next_day_cutoff_passed: Too late.';\nconst c = 'PC-01: Postcode failed validation';\n`);
  const r = auditSource(manifest, [dir]);
  assert.equal(r.known.length, 2);
  assert.deepEqual(r.unknown.map((u) => u.message), ['PC-01: Postcode failed validation']);
  assert.equal(r.unused.length, 0);
});

// ---- gap tests (task 8.2) ----
import { mkdirSync } from 'node:fs';
const mk = (files) => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-gap-'));
  for (const [name, text] of Object.entries(files)) {
    const p = join(dir, name);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, text);
  }
  return dir;
};
const empty = { errors: [] };
const msgs = (r) => r.found.map((f) => f.message).sort();

test('only .js .mjs .cjs .ts .tsx .jsx .html .vue .svelte are read', () => {
  const line = `const a = 'AB-01: Something broke';\n`;
  const exts = ['js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'html', 'vue', 'svelte'];
  const files = Object.fromEntries([...exts.map((e) => [`ok.${e}`, line]), ['no.md', line], ['no.json', line], ['no.css', line], ['no.txt', line], ['noext', line]]);
  const r = auditSource(empty, [mk(files)]);
  assert.equal(r.found.length, exts.length);
  assert.ok(r.found.every((f) => /ok\.[a-z]+$/.test(f.file)));
});

test('node_modules, dot-directories, familiar.js and _familiar are skipped', () => {
  const line = `const a = 'AB-01: Something broke';\n`;
  const dir = mk({ 'node_modules/x/a.js': line, '.hidden/a.js': line, '.dotfile.js': line, 'familiar.js': line, '_familiar/a.js': line, 'sub/_familiar/b.js': line, 'sub/keep.js': line, 'keep.js': line });
  const r = auditSource(empty, [dir]);
  assert.deepEqual(r.found.map((f) => f.file.replace(/^.*\//, '')).sort(), ['keep.js', 'keep.js']);
});

test('backtick strings are found; a body of 3 characters is ignored, 4 and 160 are found, 161 is ignored', () => {
  const body = (n) => 'x'.repeat(n);
  const dir = mk({ 'a.js': `const a = \`AB-01: hello\`;\nconst b = 'AB-01: ${body(3)}';\nconst c = 'AB-01: ${body(4)}';\nconst d = 'AB-01: ${body(160)}';\nconst e = 'AB-01: ${body(161)}';\n` });
  const r = auditSource(empty, [dir]);
  assert.deepEqual(r.found.map((f) => f.message.length - 'AB-01: '.length).sort((x, y) => x - y), [4, 5, 160]);
  assert.ok(r.found.some((f) => f.message === 'AB-01: hello'));
});

test('a string preceded by /* familiar-error */ is found even without a code prefix', () => {
  const dir = mk({ 'a.js': `const a = /* familiar-error */ 'Card was declined';\nconst b = 'Card was declined too';\nconst c = /*familiar-error*/"Another one";\n` });
  assert.deepEqual(msgs(auditSource(empty, [dir])), ['Another one', 'Card was declined']);
});

test('unknown entries hold file, line and message', () => {
  const dir = mk({ 'a.js': `\n\nconst a = 'AB-01: Something broke';\n` });
  const [u] = auditSource(empty, [dir]).unknown;
  assert.deepEqual(Object.keys(u).sort(), ['file', 'hasFix', 'id', 'known', 'line', 'message']);
  assert.equal(u.line, 3);
  assert.equal(u.message, 'AB-01: Something broke');
  assert.ok(u.file.endsWith('a.js'));
  assert.equal(u.known, false);
});

test('strings starting with an allow prefix are not listed as unknown', () => {
  const dir = mk({ 'a.js': `const a = 'AB-01: Allowed one';\nconst b = 'cd_ef: Allowed two';\nconst c = 'ZZ-09: Not allowed';\n` });
  const r = auditSource(empty, [dir], { allow: ['AB-', 'cd_'] });
  assert.deepEqual(r.unknown.map((u) => u.message), ['ZZ-09: Not allowed']);
  assert.equal(r.found.length, 3);
});

test('a spec\'d error with no matching string appears in unused', () => {
  const dir = mk({ 'a.js': `const a = "invalid_cvc: Your card's security code is incomplete.";\n` });
  const r = auditSource(manifest, [dir]);
  assert.deepEqual(r.unused.map((e) => e.id), ['p:2', 'p:3']);
  assert.deepEqual(auditSource(manifest, [join(dir, 'missing')]).found, []);
});
