import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadShop } from './helpers/load.mjs';
import { fixFor } from './helpers/fixes.mjs';

const reqs = readFileSync(new URL('../.kiro/specs/delivery/requirements.md', import.meta.url), 'utf8');
const CODES = ['email_required', 'invalid_email', 'delivery_name_required', 'address_required', 'town_required', 'postcode_required', 'invalid_postcode', 'non_uk_postcode', 'delivery_method_required', 'next_day_cutoff_passed'];

test('the 10 delivery codes match requirements.md word for word, with their Fix lines', () => {
  const { ERRORS } = loadShop();
  for (const code of CODES) {
    const e = ERRORS[code];
    assert.ok(e, code);
    assert.ok(reqs.includes(`"${e.message}"\n   - Fix: ${fixFor('delivery', e.message)}\n`), `${code} message and fix match requirements.md`);
    assert.equal(e.fix, undefined, `${code} has no in-app fix copy`);
  }
});

test('Wisp fix lint: 2 sentences or fewer, no blame, no money joke, no pressure, not the code', () => {
  const { ERRORS } = loadShop();
  for (const code of CODES) {
    const fix = fixFor('delivery', ERRORS[code].message);
    assert.ok(fix, `${code} has a Fix line`);
    assert.ok((fix.match(/[.!?](\s|$)/g) || []).length <= 2, `${code} sentences`);
    assert.ok(!/\b(you (forgot|failed|should have)|your fault|wrong|hurry|quick|only \d+ left|afford|cheap|expensive|fraud)\b/i.test(fix), code);
    assert.ok(!fix.startsWith(code) && !fix.includes(code + ':'), code);
  }
});
