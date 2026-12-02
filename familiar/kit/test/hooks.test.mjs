import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHooks, compileDir } from '../src/compile.mjs';
import { tree } from './util.mjs';

const one = (obj) => parseHooks([{ name: 'h.json', src: JSON.stringify(obj) }])[0];

test('matcher comes from `matcher`, else `when.patterns` joined with ", "', () => {
  assert.equal(one({ trigger: 'x', matcher: 'a/*.md', action: { command: 'ls' } }).matcher, 'a/*.md');
  assert.equal(one({ when: { type: 'fileEdited', patterns: ['a/*.md', 'b/*.md'] }, then: { command: 'ls' } }).matcher, 'a/*.md, b/*.md');
  assert.equal(one({ when: { type: 'x' }, then: {} }).matcher, '');
});

test('`enabled` is false only for a literal false; "false" and 0 stay enabled', () => {
  assert.equal(one({ enabled: false }).enabled, false);
  assert.equal(one({ enabled: 'false' }).enabled, true);
  assert.equal(one({ enabled: 0 }).enabled, true);
  assert.equal(one({}).enabled, true);
});

test('each recompile command sets regeneratesGhost; an unrelated command does not', () => {
  for (const cmd of ['familiar build --kiro .kiro', 'node kit/bin/familiar.mjs build', 'npm run familiar', 'npm run -s familiar', 'familiar_build']) {
    assert.equal(one({ action: { command: cmd } }).regeneratesGhost, true, cmd);
  }
  assert.equal(one({ then: { prompt: 'run familiar_build now' } }).regeneratesGhost, true);
  assert.equal(one({ then: { type: 'askAgent', prompt: 'run familiar_build now' } }).type, 'askAgent');
  for (const cmd of ['npm test', 'echo familiar', 'npm run lint']) assert.equal(one({ action: { command: cmd } }).regeneratesGhost, false, cmd);
});

test('invalid JSON is skipped and the other files are still read', () => {
  const r = parseHooks([{ name: 'bad.json', src: '{nope' }, { name: 'ok.json', src: '{"name":"fine"}' }]);
  assert.deepEqual(r.map((h) => h.name), ['fine']);
});

test('compileDir reads *.json and *.kiro.hook and ignores other extensions', () => {
  const hook = (n) => JSON.stringify({ name: n, trigger: 'fileEdited', action: { command: 'npm run -s familiar' } });
  const { kiro } = tree({ 'hooks/a.json': hook('a'), 'hooks/b.kiro.hook': hook('b'), 'hooks/c.txt': hook('c'), 'hooks/d.md': hook('d') });
  const m = compileDir(kiro);
  assert.deepEqual(m.source.hooks.map((h) => h.name), ['a', 'b']);
});

test('a disabled recompile hook still yields the `No Kiro hook` warning', () => {
  const { kiro } = tree({ 'steering/product.md': '# Product: X\n', 'hooks/a.json': JSON.stringify({ name: 'a', enabled: false, action: { command: 'npm run -s familiar' } }) });
  const m = compileDir(kiro);
  assert.equal(m.source.hooks[0].regeneratesGhost, true);
  assert.ok(m.warnings.some((w) => w.startsWith('No Kiro hook')));
});
