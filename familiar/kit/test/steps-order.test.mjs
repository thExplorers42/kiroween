import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildManifest, parseSteering, parseRequirements } from '../src/compile.mjs';
import { reqDoc } from './util.mjs';

const spec = (name, reqs) => parseRequirements(reqDoc(reqs), name);

test('steps sort by numeric order, unset counts as 1e9, equal values keep source order', () => {
  const s = spec('s', [
    { n: 1, anchor: '#a' },
    { n: 2, anchor: '#b', attrs: 'order="5"' },
    { n: 3, anchor: '#c', attrs: 'order="2"' },
    { n: 4, anchor: '#d', attrs: 'order="5"' },
    { n: 5, anchor: '#e' },
    { n: 6, anchor: '#f', attrs: 'order="10"' },
  ]);
  const m = buildManifest({ specs: [s], steering: parseSteering([]) });
  assert.deepEqual(m.steps.map((x) => x.requirement), [3, 2, 4, 6, 1, 5]);
});

test('specs follow the steering tour order, then unlisted specs by localeCompare', () => {
  const specs = ['delta', 'alpha', 'charlie', 'bravo'].map((n) => spec(n, [{ n: 1, anchor: '#' + n }]));
  const steering = parseSteering([{ name: 'ghost-voice.md', src: '## Tour order\n\n- `charlie`\n- delta\n' }]);
  const m = buildManifest({ specs, steering });
  assert.deepEqual(m.steps.map((x) => x.spec), ['charlie', 'delta', 'alpha', 'bravo']);
});
