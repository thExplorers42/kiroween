import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrontMatter, parseSteering, compileDir } from '../src/compile.mjs';
import { tree } from './util.mjs';

test('no leading block returns empty data and the whole input as body', () => {
  const r = parseFrontMatter('# Title\n\ntext');
  assert.deepEqual(r, { data: {}, body: '# Title\n\ntext' });
});

test('body is the text after the block', () => {
  assert.equal(parseFrontMatter('---\na: b\n---\nhello\nworld').body, 'hello\nworld');
  assert.equal(parseFrontMatter('---\r\na: b\r\n---\r\nhi').body, 'hi');
});

test('scalar values lose single and double quotes', () => {
  assert.deepEqual(parseFrontMatter('---\na: "x y"\nb: \'z\'\nc: plain\n---\n').data, { a: 'x y', b: 'z', c: 'plain' });
});

test('parseSteering records always, manual and auto, and defaults to always', () => {
  const r = parseSteering([
    { name: 'a.md', src: '---\ninclusion: always\n---\n# A' },
    { name: 'b.md', src: '---\ninclusion: manual\n---\n# B' },
    { name: 'c.md', src: '---\ninclusion: auto\nname: c\ndescription: d\n---\n# C' },
    { name: 'd.md', src: '# D no front matter' },
  ]);
  assert.deepEqual(r.files, [
    { name: 'a.md', inclusion: 'always' },
    { name: 'b.md', inclusion: 'manual' },
    { name: 'c.md', inclusion: 'auto' },
    { name: 'd.md', inclusion: 'always' },
  ]);
});

test('compileDir still compiles a steering file with inclusion: manual (pinned: design lists this as unintended)', () => {
  const { kiro } = tree({
    'steering/product.md': '---\ninclusion: manual\n---\n# Product: Manual App\n\nA manual app.\n',
  });
  const m = compileDir(kiro);
  assert.equal(m.app.name, 'Manual App');
  assert.deepEqual(m.source.steering, [{ name: 'product.md', inclusion: 'manual' }]);
});
