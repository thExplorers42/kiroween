import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditSource } from '../src/audit.mjs';
import { rng } from './util.mjs';

const SEED = 31337;
const KNOWN = ['PC-01: Postcode failed validation', 'card_declined: Your card was declined', "invalid_cvc: Your card's code is short", 'NOTE-150: Gift note too long'];
const UNKNOWN = ['ZZ-900: Totally new problem', 'weird_thing: Something odd happened', 'QQ-12: Another unknown one', 'foo_bar_baz: Deep unknown'];
const ALLOWED = ['OK-1: Allowed by prefix', 'fine_ok: Also allowed here'];
const ALLOW = ['OK-', 'fine_'];

const manifest = { errors: KNOWN.map((m, i) => ({ id: 'p:' + i, message: m, match: { exact: m.toLowerCase() }, code: /^([A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+):/.exec(m)[1], fix: 'x' })) };

test('Property 5: unknown is exactly the unmatched, un-allowed strings', () => {
  for (let i = 0; i < 60; i++) {
    const r = rng(SEED + i);
    const tag = `seed ${SEED + i}`;
    const pool = [...KNOWN.map((m) => ['known', m]), ...UNKNOWN.map((m) => ['unknown', m]), ...ALLOWED.map((m) => ['allowed', m])];
    const chosen = Array.from({ length: 1 + r.int(8) }, () => r.pick(pool));
    // one string per line, in a quote style that does not clash with the text
    const lines = chosen.map(([, m], n) => {
      const q = m.includes("'") ? r.pick(['"', '`']) : r.pick(["'", '"', '`']);
      return `const v${n} = ${q}${m}${q};`;
    });
    const dir = mkdtempSync(join(tmpdir(), 'paudit-'));
    writeFileSync(join(dir, 'a.js'), lines.join('\n') + '\n');
    const res = auditSource(manifest, [dir], { allow: ALLOW });
    const sorted = (xs) => xs.slice().sort();
    const expectUnknown = chosen.filter(([k]) => k === 'unknown').map(([, m]) => m);
    const expectKnown = chosen.filter(([k]) => k === 'known').map(([, m]) => m);
    assert.deepEqual(sorted(res.unknown.map((u) => u.message)), sorted(expectUnknown), 'unknown ' + tag);
    assert.deepEqual(sorted(res.known.map((u) => u.message)), sorted(expectKnown), 'known ' + tag);
    const unknownSet = new Set(res.unknown.map((u) => u.message));
    assert.ok(res.known.every((k) => !unknownSet.has(k.message)), 'disjoint ' + tag);
    assert.equal(res.found.length, chosen.length, 'found ' + tag);
    // unused: spec'd errors that were never raised
    const raised = new Set(expectKnown);
    assert.deepEqual(sorted(res.unused.map((e) => e.message)), sorted(KNOWN.filter((m) => !raised.has(m))), 'unused ' + tag);
  }
});
