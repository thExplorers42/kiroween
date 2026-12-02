import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compileDir, MANIFEST_VERSION, buildManifest, parseSteering, parseRequirements } from '../src/compile.mjs';
import { tree, reqDoc, tasksDoc } from './util.mjs';

const files = () => ({
  'specs/s/requirements.md': reqDoc([{ n: 1, anchor: '#a' }]),
  'specs/s/tasks.md': tasksDoc(['- [x] 1. a', '  - _Requirements: 1.1_']),
  'steering/product.md': '# Product: App\n\nDesc.\n',
  'hooks/h.json': JSON.stringify({ name: 'h', trigger: 'x' }),
});

test('`familiar` equals MANIFEST_VERSION (1)', () => {
  assert.equal(MANIFEST_VERSION, 1);
  assert.equal(compileDir(tree(files()).kiro).familiar, 1);
});

test('source.hash is 12 lowercase hex characters, changes when a spec, tasks or steering file changes, and not when only a hooks file changes', () => {
  const { kiro } = tree(files());
  const h0 = compileDir(kiro).source.hash;
  assert.match(h0, /^[0-9a-f]{12}$/);
  const hashAfter = (rel, text) => { writeFileSync(join(kiro, rel), text); return compileDir(kiro).source.hash; };
  const h1 = hashAfter('specs/s/requirements.md', reqDoc([{ n: 1, anchor: '#a', title: 'Changed' }]));
  assert.notEqual(h1, h0);
  const h2 = hashAfter('specs/s/tasks.md', tasksDoc(['- [ ] 1. a', '  - _Requirements: 1.1_']));
  assert.notEqual(h2, h1);
  const h3 = hashAfter('steering/product.md', '# Product: App\n\nChanged.\n');
  assert.notEqual(h3, h2);
  const h4 = hashAfter('hooks/h.json', JSON.stringify({ name: 'other', trigger: 'y' }));
  assert.equal(h4, h3);
});

test('source.files lists spec and steering paths and source.steering lists name and inclusion', () => {
  const m = compileDir(tree(files()).kiro);
  assert.deepEqual(m.source.files, ['specs/s/requirements.md', 'specs/s/tasks.md', 'steering/product.md']);
  assert.deepEqual(m.source.steering, [{ name: 'product.md', inclusion: 'always' }]);
});

test('steering glossary terms come first; a spec term that differs only in case is dropped', () => {
  const steering = parseSteering([{ name: 'product.md', src: '# P\n\n## Glossary\n\n- **cvc**: steering definition\n' }]);
  const spec = parseRequirements('## Glossary\n\n- **CVC**: spec definition\n- **Postcode**: where you live\n\n### Requirement 1: A\n', 's');
  const m = buildManifest({ specs: [spec], steering });
  assert.deepEqual(m.glossary.map((g) => g.term), ['cvc', 'Postcode']);
  assert.equal(m.glossary[0].definition, 'Steering definition.');
});
