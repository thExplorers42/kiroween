import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildManifest, parseSteering, parseRequirements, normalizeMessage } from '../src/compile.mjs';
import { reqDoc } from './util.mjs';

const manifestFor = (criteria, extra = {}) => {
  const spec = parseRequirements(reqDoc([{ n: 1, anchor: '#a', criteria, ...extra }]), 'spec');
  return buildManifest({ specs: [spec], steering: parseSteering([]) });
};

test('curly quotes, each of show/display/return/raise and filler words are recognised', () => {
  const m = manifestFor([
    'IF a, THEN THE S SHALL show the error “E-001: curly”',
    'IF b, THEN THE S SHALL display an inline error message "E-002: display"',
    'IF c, THEN THE S SHALL return the message "E-003: return"',
    'IF d, THEN THE S SHALL raise a warning "E-004: raise"',
    'IF e, THEN THE S SHALL show an error message "E-005: filler"',
  ]);
  assert.deepEqual(m.errors.map((e) => e.message), ['E-001: curly', 'E-002: display', 'E-003: return', 'E-004: raise', 'E-005: filler']);
});

test('an error without a placeholder has match.exact equal to the normalised message; normalizeMessage lowercases, collapses whitespace and strips trailing . and !', () => {
  const m = manifestFor(['IF a, THEN THE S SHALL show the error "PC-01:  Postcode FAILED."']);
  assert.deepEqual(m.errors[0].match, { exact: 'pc-01: postcode failed' });
  assert.equal(m.errors[0].match.exact, normalizeMessage(m.errors[0].message));
  assert.equal(normalizeMessage('  A   B\tC!!. '), 'a b c');
  assert.equal(normalizeMessage('Keep. inside'), 'keep. inside');
});

test('error field prefers the Field: line, then the criterion field attribute, then empty', () => {
  const doc = `# R\n\n### Requirement 1: A\n<!-- familiar: anchor="#a" -->\n#### Acceptance Criteria\n1. IF a, THEN THE S SHALL show the error "E-1: one"\n   - Field: #from-line\n<!-- familiar: field="#from-attr" -->\n2. IF b, THEN THE S SHALL show the error "E-2: two"\n<!-- familiar: field="#only-attr" -->\n3. IF c, THEN THE S SHALL show the error "E-3: three"\n`;
  const m = buildManifest({ specs: [parseRequirements(doc, 's')], steering: parseSteering([]) });
  assert.deepEqual(m.errors.map((e) => e.field), ['#from-line', '#only-attr', '']);
});

test('error ids are <spec>:<criterion id>', () => {
  const m = manifestFor(['plain', 'IF a, THEN THE S SHALL show the error "E-1: one"']);
  assert.equal(m.errors[0].id, 'spec:1.2');
});

test('errors are collected from unanchored and unshipped requirements', () => {
  const spec = parseRequirements(reqDoc([
    { n: 1, criteria: ['IF a, THEN THE S SHALL show the error "E-1: unanchored"'] },
    { n: 2, anchor: '#b', criteria: ['IF a, THEN THE S SHALL show the error "E-2: unshipped"'] },
  ]), 's');
  const tasks = { s: { shipped: new Set(), planned: new Set([2]), done: 0, total: 1 } };
  const m = buildManifest({ specs: [spec], tasksBySpec: tasks, steering: parseSteering([]) });
  assert.deepEqual(m.errors.map((e) => e.message), ['E-1: unanchored', 'E-2: unshipped']);
  assert.deepEqual(m.steps, []);
});

test('an error criterion adds no tip and sets no condition', () => {
  const doc = `# R\n\n### Requirement 1: A\n<!-- familiar: anchor="#a" -->\n#### Acceptance Criteria\n1. WHEN x, THE S SHALL show the error "E-1: boom"\n   - Hint: should not become a tip\n`;
  const m = buildManifest({ specs: [parseRequirements(doc, 's')], steering: parseSteering([]) });
  assert.deepEqual(m.steps[0].tips, []);
  assert.equal(m.steps[0].condition, '');
});
