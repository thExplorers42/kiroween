import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRequirements, parseAttrs } from '../src/compile.mjs';

test('title strips a leading `Requirements Document` and introduction lines are collected', () => {
  const s = parseRequirements('# Requirements Document: Checkout\n\n## Introduction\n\nLine one.\nLine **two**.\n\n## Requirements\n', 'checkout');
  assert.equal(s.title, 'Checkout');
  assert.equal(s.intro, 'Line one. Line two.');
  assert.equal(parseRequirements('# Requirements Document\n', 'x').title, 'x');
  assert.equal(parseRequirements('# Plain title\n', 'x').title, 'Plain title');
});

test('a requirement without a colon title is titled `Requirement N`', () => {
  const s = parseRequirements('### Requirement 4\n\n### Requirement 5: Named\n', 'x');
  assert.deepEqual(s.requirements.map((r) => [r.number, r.title]), [[4, 'Requirement 4'], [5, 'Named']]);
});

test('role and wantVerb are set, and want with and without `to`', () => {
  const s = parseRequirements('### Requirement 1: A\n**User Story:** As a claimant, I want to save my progress, so that I can return.\n### Requirement 2: B\n**User Story:** As an admin, I want a dashboard, so that I see things.\n', 'x');
  const [a, b] = s.requirements;
  assert.deepEqual([a.role, a.wantVerb, a.want, a.why], ['claimant', true, 'save my progress', 'I can return']);
  assert.deepEqual([b.role, b.wantVerb, b.want], ['admin', false, 'a dashboard']);
});

test('a familiar comment after the first criterion attaches to that criterion', () => {
  const s = parseRequirements('### Requirement 1: A\n<!-- familiar: anchor="#a" -->\n#### Acceptance Criteria\n1. WHEN x, THE S SHALL y.\n<!-- familiar: field="#f" -->\n', 'x');
  const r = s.requirements[0];
  assert.deepEqual(r.attrs, { anchor: '#a' });
  assert.deepEqual(r.criteria[0].attrs, { field: '#f' });
});

test('attribute values parse as key="v", key=\'v\' and key=v', () => {
  assert.deepEqual(parseAttrs(`a="one two" b='three four' c=five`), { a: 'one two', b: 'three four', c: 'five' });
});

test('criterion ids are <requirement>.<line number>', () => {
  const s = parseRequirements('### Requirement 3: A\n#### Acceptance Criteria\n1. one\n2. two\n', 'x');
  assert.deepEqual(s.requirements[0].criteria.map((c) => c.id), ['3.1', '3.2']);
});

test('unrecognised lines are skipped', () => {
  const s = parseRequirements('random\n### Requirement 1: A\nnot a story\n- stray bullet\n#### Acceptance Criteria\nsome prose\n1. real\n   - Fix: do it\n   - Unknown: ignored\n', 'x');
  assert.equal(s.requirements.length, 1);
  assert.equal(s.requirements[0].criteria.length, 1);
  assert.equal(s.requirements[0].criteria[0].fix, 'do it');
});
