import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../src/build.mjs';
import { compileDir } from '../src/compile.mjs';
import { tree, reqDoc, tasksDoc, GHOST } from './util.mjs';

const files = () => ({
  'specs/s/requirements.md': reqDoc([
    { n: 1, title: 'Card', anchor: '#card', criteria: ['IF a, THEN THE S SHALL show the error "E-1: with fix"\n   - Fix: Do it.', 'IF b, THEN THE S SHALL show the error "E-2: no fix"'] },
    { n: 2, title: 'Gift', anchor: '#gift', attrs: 'tour="off"' },
    { n: 3, title: 'Later', anchor: '#later' },
  ], { glossary: '## Glossary\n\n- **CVC**: the code\n\n' }),
  'specs/s/tasks.md': tasksDoc(['- [x] 1. a', '  - _Requirements: 1.1_', '- [x] 2. b', '  - _Requirements: 2.1_', '- [ ] 3. c', '  - _Requirements: 3.1_']),
  'steering/ghost-voice.md': GHOST(),
  'hooks/h.json': JSON.stringify({ name: 'h', trigger: 'fileEdited', action: { command: 'npm run -s familiar' } }),
});

test('summarize returns app, ghost, toured step lines, hint-only count, pending ids, error count, messages without a fix, glossary terms and hooks', () => {
  const s = summarize(compileDir(tree(files()).kiro));
  assert.equal(s.app, 'This app');
  assert.equal(s.ghost, 'Edith');
  assert.deepEqual(s.tour, ['Card (#card) from s#1']);
  assert.equal(s.hintOnly, 1);
  assert.deepEqual(s.pending, ['s#3']);
  assert.equal(s.errors, 2);
  assert.deepEqual(s.errorsWithoutFix, ['E-2: no fix']);
  assert.deepEqual(s.glossary, ['CVC']);
  assert.deepEqual(s.hooks, [{ name: 'h', trigger: 'fileEdited', regeneratesGhost: true }]);
});

test('steps with tour: false count as hint-only and are not listed in the tour', () => {
  const s = summarize(compileDir(tree(files()).kiro));
  assert.ok(!s.tour.some((l) => l.includes('#gift')));
  assert.equal(s.hintOnly, 1);
  const none = summarize({ app: { name: 'A' }, persona: { name: 'P' }, steps: [], errors: [], glossary: [] });
  assert.deepEqual([none.tour, none.hintOnly, none.pending, none.hooks], [[], 0, [], []]);
});
