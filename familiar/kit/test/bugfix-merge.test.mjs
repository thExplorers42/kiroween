import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildManifest, parseSteering, parseRequirements, parseBugfix } from '../src/compile.mjs';
import { reqDoc } from './util.mjs';

const feature = (name, { fix, field } = {}) => parseRequirements(reqDoc([{ n: 1, anchor: '#a', criteria: [`IF a, THEN THE S SHALL show the error "NOTE-1: Too long"\n   ${fix ? `- Fix: ${fix}\n   ` : ''}${field ? `- Field: ${field}` : ''}`] }]), name);
const bug = (name, body = '- Fix: Bug fix.') => parseBugfix(`**Expected Behavior**\n- WHEN x THEN the system SHALL show "NOTE-1: Too long"\n  ${body}\n`, name);
const merge = (specs) => buildManifest({ specs, steering: parseSteering([]) });

test('a bugfix spec that sorts after the feature spec merges into the existing entry and keeps its step', () => {
  const m = merge([feature('a-feature', { fix: 'Feature fix.' }), bug('z-bug')]);
  assert.equal(m.errors.length, 1);
  assert.equal(m.errors[0].step, 'a-feature#1');
  assert.equal(m.errors[0].bugfix, 'z-bug');
  assert.equal(m.errors[0].fix, 'Bug fix.');
});

test('the merged fix and field come from the bugfix when non-empty, else from the existing entry', () => {
  let m = merge([feature('a', { fix: 'Feature fix.', field: '#f' }), bug('z', '- Fix: Bug fix.\n  - Field: #g')]);
  assert.deepEqual([m.errors[0].fix, m.errors[0].field], ['Bug fix.', '#g']);
  m = merge([feature('a', { fix: 'Feature fix.', field: '#f' }), bug('z', '- Hint: only a hint')]);
  assert.deepEqual([m.errors[0].fix, m.errors[0].field], ['Feature fix.', '#f']);
});

test('a bugfix entry that matches no existing error is appended with step: null', () => {
  const other = parseBugfix('**Expected Behavior**\n- WHEN x THEN the system SHALL show "OTHER-9: Different"\n  - Fix: Elsewhere.\n', 'z');
  const m = merge([feature('a', { fix: 'F.' }), other]);
  assert.deepEqual(m.errors.map((e) => [e.message, e.step]), [['NOTE-1: Too long', 'a#1'], ['OTHER-9: Different', null]]);
});

test('the surviving entry has step null when the bugfix sorts first and keeps its step when it sorts later (pinned: design lists this order dependence as unintended)', () => {
  const first = merge([bug('a-bug'), feature('z-feature', { fix: 'F.' })]);
  assert.equal(first.errors.length, 1);
  assert.equal(first.errors[0].step, null);
  const later = merge([feature('a-feature', { fix: 'F.' }), bug('z-bug')]);
  assert.equal(later.errors[0].step, 'a-feature#1');
});
