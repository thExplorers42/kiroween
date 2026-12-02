import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBugfix, buildManifest, parseSteering } from '../src/compile.mjs';

test('`Expected Behaviour` spelling, a `#` heading form and numbered lines are read; ids are bug.N', () => {
  const a = parseBugfix('# Bugfix\n\n**Expected Behaviour**\n\n- WHEN x THEN the system SHALL show "A: one"\n', 'b');
  assert.deepEqual(a.expected.map((e) => e.id), ['bug.1']);
  const b = parseBugfix('## Expected Behavior (Correct)\n\n1. WHEN x THEN the system SHALL show "A: one"\n2. WHEN y THEN the system SHALL show "B: two"\n- no keyword here\n', 'b');
  assert.deepEqual(b.expected.map((e) => e.id), ['bug.1', 'bug.2']);
});

test('`Field` and `Hint` sub-lines attach to the entry', () => {
  const r = parseBugfix('**Expected Behavior**\n- WHEN x THEN the system SHALL show "A: one"\n  - Fix: Do **this**\n  - Field: `#box`\n  - Hint: Tip here\n', 'b');
  assert.deepEqual(r.expected[0], { id: 'bug.1', text: 'WHEN x THEN the system SHALL show "A: one"', fix: 'Do this', field: '#box', hint: 'Tip here' });
});

test('title strips a leading `Bugfix`, `Bugfix Requirements` or `Bugfix Document`', () => {
  assert.equal(parseBugfix('# Bugfix: Gift note\n', 'b').title, 'Gift note');
  assert.equal(parseBugfix('# Bugfix Requirements Document\n', 'b').title, 'b');
  assert.equal(parseBugfix('# Bugfix Requirements - Card\n', 'b').title, 'Card');
  assert.equal(parseBugfix('# Bugfix Document: Pay\n', 'b').title, 'Pay');
  assert.equal(parseBugfix('# Gift note\n', 'b').title, 'Gift note');
});

test('a bugfix error has step: null and a bugfix spec adds no steps', () => {
  const spec = parseBugfix('**Expected Behavior**\n- WHEN x THEN the system SHALL show "NOTE-1: Too long"\n  - Fix: Shorten it.\n', 'gift');
  assert.deepEqual(spec.requirements, []);
  const m = buildManifest({ specs: [spec], steering: parseSteering([]) });
  assert.equal(m.errors.length, 1);
  assert.equal(m.errors[0].step, null);
  assert.equal(m.errors[0].bugfix, 'gift');
  assert.deepEqual(m.steps, []);
});
