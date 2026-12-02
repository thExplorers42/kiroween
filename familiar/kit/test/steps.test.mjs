import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildManifest, parseSteering, parseRequirements, parseTasks, toSecondPerson, compileDir } from '../src/compile.mjs';
import { reqDoc, tasksDoc, tree } from './util.mjs';

const build = (reqs, { tasks, ...o } = {}) => {
  const spec = parseRequirements(reqDoc(reqs), 's');
  return buildManifest({ specs: [spec], tasksBySpec: tasks ? { s: parseTasks(tasks) } : {}, steering: parseSteering([]), ...o });
};

test('step id is <spec>#<n> and shipped is true or false', () => {
  const m = build([{ n: 1, anchor: '#a' }, { n: 2, anchor: '#b' }], { tasks: tasksDoc(['- [x] 1. a', '  - _Requirements: 1.1_']), includeUnshipped: true });
  assert.deepEqual(m.steps.map((s) => [s.id, s.shipped]), [['s#1', true], ['s#2', false]]);
});

test('title attribute wins over the requirement title', () => {
  const m = build([{ n: 1, anchor: '#a', title: 'Heading', attrs: 'title="Short"' }]);
  assert.equal(m.steps[0].title, 'Short');
  assert.equal(build([{ n: 1, anchor: '#a', title: 'Heading' }]).steps[0].title, 'Heading');
});

test('`say` replaces the body, and a want without `to` gives `Here you get …`', () => {
  assert.equal(build([{ n: 1, anchor: '#a', attrs: 'say="Custom words"' }]).steps[0].body, 'Custom words.');
  const doc = '### Requirement 1: A\n<!-- familiar: anchor="#a" -->\n**User Story:** As a user, I want a dashboard, so that I see things.\n';
  const m = buildManifest({ specs: [parseRequirements(doc, 's')], steering: parseSteering([]) });
  assert.equal(m.steps[0].body, 'Here you get a dashboard.');
  assert.equal(build([{ n: 1, anchor: '#a' }]).steps[0].body, 'Here you can do thing 1.');
});

test('a `when` source starting with the, a or an gives `This part only appears when …`', () => {
  const c = (w) => build([{ n: 1, anchor: '#a', attrs: `when="${w}"` }]).steps[0].condition;
  assert.equal(c('the gift box is ticked'), 'This part only appears when the gift box is ticked.');
  assert.equal(c('an item is added'), 'This part only appears when an item is added.');
  assert.equal(c('a code is set'), 'This part only appears when a code is set.');
  assert.equal(c('you tick gift'), 'This part only appears if you tick gift.');
  assert.equal(c('Another thing'), 'This part only appears if Another thing.');
});

test('`WHEN …, THE … SHALL reveal …` sets the condition when there is no `when` attribute, and the first such clause wins', () => {
  const crit = ['WHEN the shopper ticks gift, THE Form SHALL reveal the note field.', 'WHEN the shopper picks cash, THE Form SHALL reveal the cash box.'];
  const m = build([{ n: 1, anchor: '#a', criteria: crit }]);
  // "the shopper" becomes "you", so the sentence no longer starts with the/a/an and reads `if`.
  assert.equal(m.steps[0].condition, 'This part only appears if you ticks gift.');
  const w = build([{ n: 1, anchor: '#a', attrs: 'when="you pick X"', criteria: crit }]);
  assert.equal(w.steps[0].condition, 'This part only appears if you pick X.');
});

test('all of I, my, me, we, our, us, mine, myself convert, and `Mine` and `me` inside words do not', () => {
  assert.equal(toSecondPerson('I save my work for me'), 'you save your work for you');
  assert.equal(toSecondPerson('we and our team, give us mine and myself'), 'you and your team, give you yours and yourself');
  assert.equal(toSecondPerson('Mine is here'), 'yours is here');
  assert.equal(toSecondPerson('some mean theme, bus, I am, I\'m, I\'ve'), "some mean theme, bus, you are, you're, you've");
});

test('a spec with no tasks.md ships every requirement; progress holds done and total per spec', () => {
  const none = build([{ n: 1, anchor: '#a' }, { n: 2, anchor: '#b' }]);
  assert.deepEqual(none.steps.map((s) => s.shipped), [true, true]);
  assert.deepEqual(none.progress, {});
  const some = build([{ n: 1, anchor: '#a' }], { tasks: tasksDoc(['- [x] 1. a', '  - _Requirements: 1.1_', '- [ ] 2. b']) });
  assert.deepEqual(some.progress, { s: { done: 1, total: 2 } });
});

test('an unanchored shipped requirement warns and makes no step; an unanchored unshipped one makes no warning', () => {
  const m = build([{ n: 1 }], { tasks: tasksDoc(['- [x] 1. a', '  - _Requirements: 1.1_']) });
  assert.deepEqual(m.steps, []);
  assert.ok(m.warnings.some((w) => w.startsWith('s#1 ') && w.includes('no familiar anchor')));
  const u = build([{ n: 1 }], { tasks: tasksDoc(['- [ ] 1. a', '  - _Requirements: 1.1_']) });
  assert.deepEqual(u.steps, []);
  assert.ok(!u.warnings.some((w) => w.includes('no familiar anchor')));
  assert.deepEqual(u.source.pending, []);
});
