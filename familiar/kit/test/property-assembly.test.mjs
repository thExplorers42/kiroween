import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileDir } from '../src/compile.mjs';
import { tree, rng, reqDoc, tasksDoc } from './util.mjs';

const SEED = 4242;

function randomTree(seed) {
  const r = rng(seed);
  const files = {};
  const names = [];
  const specCount = 1 + r.int(4);
  for (let s = 0; s < specCount; s++) {
    const name = `spec-${r.pick(['a', 'b', 'c', 'd', 'e'])}${s}`;
    names.push(name);
    const reqs = Array.from({ length: 1 + r.int(4) }, (_, i) => ({
      n: i + 1,
      anchor: r.int(5) ? `#${name}-${i + 1}` : '',
      attrs: r.int(3) ? undefined : `order="${r.int(6)}"`,
      criteria: [`IF a, THEN THE S SHALL show the error "ERR-${r.int(4)}: message ${r.int(3)}"`],
    }));
    files[`specs/${name}/requirements.md`] = reqDoc(reqs);
    if (r.int(3)) files[`specs/${name}/tasks.md`] = tasksDoc(reqs.map((q) => `- [${r.int(2) ? 'x' : ' '}] ${q.n}. t\n  - _Requirements: ${q.n}.1_`));
  }
  for (let b = 0; b < r.int(3); b++) {
    files[`specs/${r.pick(['a', 'z'])}-bug${b}/bugfix.md`] = `**Expected Behavior**\n- WHEN x THEN the system SHALL show "ERR-${r.int(4)}: message ${r.int(3)}"\n  - Fix: Bug fix ${b}.\n`;
  }
  return { files, seed };
}

test('Property 2: assembly is deterministic and ordered', () => {
  for (let i = 0; i < 60; i++) {
    const { files, seed } = randomTree(SEED + i);
    const tag = `seed ${seed}`;
    const { kiro } = tree(files);
    const a = compileDir(kiro);
    assert.deepEqual(compileDir(kiro), a, 'deterministic ' + tag);

    // steps are non-decreasing in order, unset last
    const keys = a.steps.map((s) => s.order ?? 1e9);
    for (let k = 1; k < keys.length; k++) assert.ok(keys[k - 1] <= keys[k], 'step order ' + tag);

    // At most one bugfix error per message. Feature specs may repeat a message (one criterion per condition),
    // and a bugfix replaces only the first matching entry, so uniqueness does not hold across all errors.
    const bugMsgs = a.errors.filter((e) => e.bugfix).map((e) => e.message);
    assert.equal(new Set(bugMsgs).size, bugMsgs.length, 'unique bugfix messages ' + tag);

    // every anchored unshipped requirement is pending exactly when includeUnshipped is false
    const all = compileDir(kiro, { includeUnshipped: true });
    const unshipped = all.steps.filter((s) => !s.shipped).map((s) => s.id).sort();
    assert.deepEqual([...a.source.pending].sort(), unshipped, 'pending ' + tag);
    assert.deepEqual(all.source.pending, [], 'no pending when unshipped are included ' + tag);
    assert.ok(a.steps.every((s) => s.shipped), 'default build ships only shipped ' + tag);
    assert.equal(all.steps.length, a.steps.length + unshipped.length, 'step count ' + tag);
  }
});
