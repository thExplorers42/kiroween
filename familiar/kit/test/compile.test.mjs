import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseFrontMatter, parseRequirements, parseTasks, parseSteering, parseBugfix, parseHooks, buildManifest, compileDir, toSecondPerson, templateToRegex } from '../src/compile.mjs';

const REQ = `# Requirements Document

## Introduction

Checkout step.

## Glossary

- **Checkout_Form**: the form component (a system name, not for users)
- **CVC**: the 3-digit code on the back of your card

## Requirements

### Requirement 1: Card details
<!-- familiar: anchor="#card" title="Your card" -->

**User Story:** As a shopper, I want to type my card details once, so that I can pay quickly.

#### Acceptance Criteria

1. WHEN the shopper reaches payment, THE Checkout_Form SHALL show the card fields.
   - Hint: Spaces in the card number are fine.
2. IF the card number fails the Luhn check, THEN THE Checkout_Form SHALL show the error "invalid_number: Your card number is invalid."
   - Fix: Check the 16 digits on the front of your card.
   - Field: #card-number
3. IF fewer than {n} items remain, THEN THE Checkout_Form SHALL show the message "Only {n} left in stock"
   - Fix: Lower the quantity.

### Requirement 2: Gift note
<!-- familiar: anchor="#gift" when="you tick This is a gift" tour="off" -->

**User Story:** As a shopper, I want to add a gift note, so that the recipient knows who it is from.

#### Acceptance Criteria

1. WHEN the shopper ticks gift, THE Checkout_Form SHALL reveal the gift note field.
2. IF the note is longer than 150 characters, THEN THE Checkout_Form SHALL show the error "NOTE-150: Gift note too long"
`;

const TASKS = `# Implementation Plan

- [x] 1. Card fields
  - _Requirements: 1.1, 1.2_
- [ ] 2. Gift note
  - _Requirements: 2.1_
- [ ]* 3. Optional property tests
  - _Requirements: 1.2_
`;

test('front matter supports Kiro inclusion modes, arrays and YAML lists', () => {
  assert.deepEqual(parseFrontMatter('---\ninclusion: fileMatch\nfileMatchPattern: ["**/*.ts", "**/*.tsx"]\n---\nbody').data, { inclusion: 'fileMatch', fileMatchPattern: ['**/*.ts', '**/*.tsx'] });
  assert.deepEqual(parseFrontMatter('---\ninclusion: fileMatch\nfileMatchPattern:\n  - "a/**"\n  - b/*.md\n---\n').data.fileMatchPattern, ['a/**', 'b/*.md']);
  const auto = parseFrontMatter('---\ninclusion: auto\nname: api\ndescription: REST rules. Use when editing endpoints.\n---\n# x').data;
  assert.equal(auto.inclusion, 'auto');
  assert.equal(auto.description, 'REST rules. Use when editing endpoints.');
});

test('a Kiro-style Glossary before the requirements does not hide them (regression found by Kiro)', () => {
  const spec = parseRequirements(REQ, 'payment');
  assert.equal(spec.requirements.length, 2);
  assert.deepEqual(spec.glossary.map((g) => g.term), ['CVC'], 'component names with underscores stay out of the user glossary');
});

test('requirements parse stories, attrs, criteria, fixes and fields', () => {
  const [r1, r2] = parseRequirements(REQ, 'payment').requirements;
  assert.equal(r1.attrs.anchor, '#card');
  assert.equal(r1.want, 'type my card details once');
  assert.equal(r1.why, 'I can pay quickly');
  assert.equal(r1.criteria[1].fix, 'Check the 16 digits on the front of your card.');
  assert.equal(r1.criteria[1].field, '#card-number');
  assert.equal(r2.attrs.tour, 'off');
});

test('tasks: only ticked tasks ship a requirement; optional tasks are parsed', () => {
  const t = parseTasks(TASKS);
  assert.deepEqual([...t.shipped], [1]);
  assert.ok(t.planned.has(2));
  assert.equal(t.total, 3);
});

test('manifest: tour steps in second person, errors with fixes, unshipped requirements wait', () => {
  const spec = parseRequirements(REQ, 'payment');
  const m = buildManifest({ specs: [spec], tasksBySpec: { payment: parseTasks(TASKS) }, steering: parseSteering([]), sources: [{ name: 'x', src: REQ }] });
  assert.equal(m.steps.length, 1);
  assert.equal(m.steps[0].body, 'Here you can type your card details once.');
  assert.equal(m.steps[0].why, 'So you can pay quickly.');
  assert.deepEqual(m.steps[0].tips, ['Spaces in the card number are fine.']);
  assert.deepEqual(m.source.pending, ['payment#2']);
  const luhn = m.errors.find((e) => e.code === 'invalid_number');
  assert.equal(luhn.fix, 'Check the 16 digits on the front of your card.');
  assert.equal(luhn.cause, 'The card number fails the Luhn check.');
  assert.ok(m.errors.find((e) => e.match.regex), 'placeholder messages compile to a regex');
  assert.ok(m.warnings.some((w) => w.includes('NOTE-150')), 'errors without a Fix line are flagged');
  assert.ok(m.warnings.some((w) => w.includes('No Kiro hook')), 'missing recompile hook is flagged');
});

test('includeUnshipped tours everything and keeps conditions in second person', () => {
  const m = buildManifest({ specs: [parseRequirements(REQ, 'payment')], tasksBySpec: { payment: parseTasks(TASKS) }, steering: parseSteering([]), includeUnshipped: true });
  const gift = m.steps.find((s) => s.anchor === '#gift');
  assert.equal(gift.tour, false);
  assert.equal(gift.condition, 'This part only appears if you tick This is a gift.');
});

test('bugfix.md expected behaviour replaces the feature spec entry for the same error', () => {
  const bug = parseBugfix(`# Bugfix: gift note limit

**Current Behavior (Defect)**
- WHEN the note has 151 characters THEN the system shows "NOTE-150: Gift note too long" with no guidance

**Expected Behavior (Correct)**
- WHEN the note is longer than 150 characters THEN the system SHALL show "NOTE-150: Gift note too long"
  - Fix: Shorten the note to 150 characters. The counter under the box shows how many are left.
  - Field: #gift-note

**Unchanged Behavior (Regression Prevention)**
- WHEN the note is 150 characters or fewer THEN the system SHALL CONTINUE TO accept it
`, 'gift-note-bug');
  assert.equal(bug.expected.length, 1);
  const m = buildManifest({ specs: [parseRequirements(REQ, 'payment'), bug], steering: parseSteering([]) });
  const notes = m.errors.filter((e) => e.code === 'NOTE-150');
  assert.equal(notes.length, 1);
  assert.match(notes[0].fix, /Shorten the note/);
  assert.equal(notes[0].bugfix, 'gift-note-bug');
});

test('steering: persona, voice, never-list, quips, tour order and glossary', () => {
  const s = parseSteering([
    { name: 'ghost-voice.md', src: '---\ninclusion: fileMatch\nfileMatchPattern: ["**/requirements.md"]\n---\n# Ghost\n## Persona\n- Name: Wick\n- Greeting: Psst.\n## Voice\n- Short.\n## Never\n- Blame.\n## Quips\n- Flicker.\n## Tour order\n- cart\n- payment\n' },
    { name: 'product.md', src: '# Tallow & Wick\n\nBuy candles.\n\n## Glossary\n- **CVC**: the code on the back\n' },
  ]);
  assert.equal(s.persona.name, 'Wick');
  assert.deepEqual(s.voice, ['Short.']);
  assert.deepEqual(s.never, ['Blame.']);
  assert.deepEqual(s.quips, ['Flicker.']);
  assert.deepEqual(s.tourOrder, ['cart', 'payment']);
  assert.equal(s.app.name, 'Tallow & Wick');
  assert.equal(s.glossary[0].definition, 'The code on the back.');
  assert.equal(s.files[0].inclusion, 'fileMatch');
});

test('hooks: v1 JSON and legacy .kiro.hook are both read; recompile hooks are detected', () => {
  const hooks = parseHooks([
    { name: 'familiar.json', src: JSON.stringify({ version: 'v1', hooks: [{ name: 'rebuild', trigger: 'PostFileSave', matcher: '\\.kiro/specs/.*', action: { type: 'command', command: 'npm run -s familiar' } }] }) },
    { name: 'old.kiro.hook', src: JSON.stringify({ name: 'legacy', version: '1', when: { type: 'fileEdited', patterns: ['src/*.ts'] }, then: { type: 'askAgent', prompt: 'review' } }) },
  ]);
  assert.equal(hooks[0].regeneratesGhost, true);
  assert.equal(hooks[0].trigger, 'PostFileSave');
  assert.equal(hooks[1].legacy, true);
  assert.equal(hooks[1].trigger, 'fileEdited');
});

test('compileDir reads a whole .kiro tree', () => {
  const dir = mkdtempSync(join(tmpdir(), 'familiar-'));
  const kiro = join(dir, '.kiro');
  mkdirSync(join(kiro, 'specs', 'payment'), { recursive: true });
  mkdirSync(join(kiro, 'steering'));
  mkdirSync(join(kiro, 'hooks'));
  writeFileSync(join(kiro, 'specs', 'payment', 'requirements.md'), REQ);
  writeFileSync(join(kiro, 'specs', 'payment', 'tasks.md'), TASKS);
  writeFileSync(join(kiro, 'steering', 'product.md'), '# Shop\n\nBuy things.\n');
  writeFileSync(join(kiro, 'hooks', 'familiar.json'), JSON.stringify({ version: 'v1', hooks: [{ name: 'r', trigger: 'PostFileSave', action: { type: 'command', command: 'familiar build --kiro .kiro' } }] }));
  const m = compileDir(kiro);
  assert.equal(m.app.name, 'Shop');
  assert.equal(m.steps.length, 1);
  assert.ok(!m.warnings.some((w) => w.includes('No Kiro hook')));
  assert.equal(m.source.hooks[0].regeneratesGhost, true);
});

test('helpers', () => {
  assert.equal(toSecondPerson("I want my claim so that we are paid"), 'you want your claim so that you are paid');
  assert.ok(new RegExp(templateToRegex('Only {n} left in stock'), 'i').test('Only 3 left in stock'));
});
