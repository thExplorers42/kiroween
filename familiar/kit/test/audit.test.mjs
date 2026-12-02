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
