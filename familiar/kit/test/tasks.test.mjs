import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTasks, buildManifest, parseSteering, parseRequirements } from '../src/compile.mjs';
import { reqDoc } from './util.mjs';

test('`[X]` is done, `[~]` and `[-]` are read but not done', () => {
  const t = parseTasks('- [X] 1. a\n  - _Requirements: 1.1_\n- [~] 2. b\n  - _Requirements: 2.1_\n- [-] 3. c\n  - _Requirements: 3.1_\n');
  assert.deepEqual(t.tasks.map((x) => x.done), [true, false, false]);
  assert.deepEqual([...t.shipped], [1]);
  assert.deepEqual([...t.planned], [2, 3]);
});

test('a task without a numeric id is read with a title', () => {
  const t = parseTasks('- [x] Write the thing\n  - _Requirements: 4.1_\n');
  assert.equal(t.tasks[0].id, '');
  assert.equal(t.tasks[0].title, 'Write the thing');
  assert.deepEqual([...t.shipped], [4]);
});

test('a ticked optional task `- [x]* 2.` ships its requirement, an unticked one does not', () => {
  const t = parseTasks('- [x]* 2. optional done\n  - _Requirements: 2.1_\n- [ ]* 3. optional open\n  - _Requirements: 3.1_\n');
  assert.deepEqual([...t.shipped], [2]);
  assert.deepEqual([...t.planned], [3]);
  assert.equal(t.tasks[0].title, 'optional done');
});

test('`done` count matches the ticked tasks', () => {
  const t = parseTasks('- [x] 1. a\n- [ ] 2. b\n  - [x] 2.1 c\n- [X] 3. d\n');
  assert.equal(t.total, 4);
  assert.equal(t.done, 3);
});

test('`planned` is returned but buildManifest ignores it (pinned: design lists this as unused)', () => {
  const spec = parseRequirements(reqDoc([{ n: 1, anchor: '#a' }, { n: 2, anchor: '#b' }, { n: 3, anchor: '#c' }]), 's');
  const mk = (tasksSrc) => buildManifest({ specs: [spec], tasksBySpec: { s: parseTasks(tasksSrc) }, steering: parseSteering([]) });
  // Requirement 2 is planned (an open task names it); requirement 3 is in neither set.
  const m = mk('- [x] 1. a\n  - _Requirements: 1.1_\n- [ ] 2. b\n  - _Requirements: 2.1_\n');
  assert.deepEqual(m.steps.map((s) => s.id), ['s#1']);
  assert.deepEqual(m.source.pending, ['s#2', 's#3']);
  assert.equal(m.steps.find((s) => s.id === 's#2'), undefined);
});
