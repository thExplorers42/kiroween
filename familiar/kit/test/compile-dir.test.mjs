import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileDir } from '../src/compile.mjs';
import { tree, reqDoc, tasksDoc } from './util.mjs';

const REQ = (msg = 'E-1: from requirements') => reqDoc([{ n: 1, anchor: '#a', criteria: [`IF a, THEN THE S SHALL show the error "${msg}"`] }]);
const BUG = (msg = 'E-1: from bugfix') => `# Bugfix\n\n**Expected Behavior**\n- WHEN x THEN the system SHALL show "${msg}"\n  - Fix: From bugfix.\n`;

test('requirements.md wins over bugfix.md in the same folder', () => {
  const { kiro } = tree({ 'specs/s/requirements.md': REQ(), 'specs/s/bugfix.md': BUG('B-9: ignored bugfix') });
  const m = compileDir(kiro);
  assert.deepEqual(m.errors.map((e) => e.message), ['E-1: from requirements']);
  assert.ok(!m.source.files.includes('specs/s/bugfix.md'));
});

test('a folder with only bugfix.md is read as a bugfix spec, and a folder with neither file is skipped', () => {
  const { kiro } = tree({ 'specs/b/bugfix.md': BUG(), 'specs/empty/notes.md': 'nothing' });
  const m = compileDir(kiro);
  assert.equal(m.errors[0].bugfix, 'b');
  assert.deepEqual(m.source.files, ['specs/b/bugfix.md']);
});

test('tasks.md beside a bugfix.md is never read (pinned: design records this as undocumented)', () => {
  const { kiro } = tree({ 'specs/b/bugfix.md': BUG(), 'specs/b/tasks.md': tasksDoc(['- [x] 1. a']) });
  const m = compileDir(kiro);
  assert.deepEqual(m.source.files, ['specs/b/bugfix.md']);
  assert.deepEqual(m.progress, {});
});

test('specs, steering and hooks are read in sorted name order', () => {
  const hook = (n) => JSON.stringify({ name: n });
  const { kiro } = tree({
    'specs/zeta/requirements.md': REQ('Z-1: z'), 'specs/alpha/requirements.md': REQ('A-1: a'),
    'steering/b.md': '# b', 'steering/a.md': '# a',
    'hooks/y.json': hook('y'), 'hooks/x.json': hook('x'),
  });
  const m = compileDir(kiro);
  assert.deepEqual(m.source.files, ['specs/alpha/requirements.md', 'specs/zeta/requirements.md', 'steering/a.md', 'steering/b.md']);
  assert.deepEqual(m.source.steering.map((s) => s.name), ['a.md', 'b.md']);
  assert.deepEqual(m.source.hooks.map((h) => h.name), ['x', 'y']);
});

test('missing specs, steering or hooks folders do not throw', () => {
  const { kiro } = tree({});
  const m = compileDir(kiro);
  assert.deepEqual([m.steps, m.errors], [[], []]);
  const { kiro: k2 } = tree({ 'hooks/h.json': '{}' });
  assert.doesNotThrow(() => compileDir(k2));
});

test('two compileDir calls on the same tree return deep-equal manifests', () => {
  const { kiro } = tree({ 'specs/s/requirements.md': REQ(), 'specs/s/tasks.md': tasksDoc(['- [x] 1. a', '  - _Requirements: 1.1_']), 'steering/product.md': '# Product: X\n\nDesc.\n' });
  assert.deepEqual(compileDir(kiro), compileDir(kiro));
});
