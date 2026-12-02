import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrontMatter, parseRequirements, parseBugfix, parseTasks, parseSteering, parseHooks } from '../src/compile.mjs';
import { rng } from './util.mjs';

const SEED = 1337;
const LINES = [
  '# Requirements Document', '## Introduction', '## Glossary', '### Requirement 1: A', '### Requirement', '#### Acceptance Criteria',
  '**User Story:** As a user, I want', '**User Story:** As a', '1. WHEN x, THE S SHALL show the error "E-1: boom', '2. IF y THEN SHALL show “curly',
  '   - Fix: do it', '   - Field: `#a', '<!-- familiar: anchor="#a', '<!-- familiar: a=1 b=\'2 c="3" -->', '- [x] 1. task', '- [ ]* 2.', '- [~] ', '  - _Requirements: 1.1, x, 2._',
  '---', '---\ninclusion: auto\n---', 'inclusion: [a, b', '  - item', '**Expected Behavior**', '- WHEN x THEN SHALL show "A: b"', '## Voice', '- ***', '- [', ']', '(((', '\\', '{', '}',
  '👻 ghost', 'e\u0301 combining', '\u202e rtl', '\u0000 nul', '', '   ', '\t', 'ÿ'.repeat(50), '"', "'", '`', '**', '__', '[x](',
];
const doc = (r) => Array.from({ length: r.int(30) }, () => r.pick(LINES)).join(r.pick(['\n', '\r\n']));
const trunc = (r, text) => text.slice(0, r.int(text.length + 1));

test('Property 1: parsers return a value for arbitrary text', () => {
  for (let i = 0; i < 300; i++) {
    const r = rng(SEED + i);
    const text = r.int(4) === 0 ? trunc(r, doc(r)) : doc(r);
    const tag = `seed ${SEED + i}`;
    const fm = parseFrontMatter(text);
    assert.equal(typeof fm.body, 'string', tag);
    assert.equal(typeof fm.data, 'object', tag);
    const rq = parseRequirements(text, 'n');
    assert.ok(Array.isArray(rq.requirements) && Array.isArray(rq.glossary) && typeof rq.title === 'string' && typeof rq.intro === 'string', tag);
    for (const q of rq.requirements) assert.ok(Array.isArray(q.criteria) && typeof q.attrs === 'object' && Number.isFinite(q.number), tag);
    const bf = parseBugfix(text, 'n');
    assert.ok(Array.isArray(bf.expected) && bf.kind === 'bugfix' && Array.isArray(bf.requirements), tag);
    const tk = parseTasks(text);
    assert.ok(Array.isArray(tk.tasks) && tk.shipped instanceof Set && tk.planned instanceof Set, tag);
    assert.equal(tk.total, tk.tasks.length, tag);
    assert.equal(tk.done, tk.tasks.filter((t) => t.done).length, tag);
    const st = parseSteering([{ name: r.pick(['ghost-voice.md', 'product.md', 'x.md']), src: text }]);
    assert.ok(Array.isArray(st.voice) && Array.isArray(st.never) && Array.isArray(st.quips) && Array.isArray(st.glossary) && Array.isArray(st.tourOrder) && Array.isArray(st.files), tag);
    assert.equal(typeof st.app.name, 'string', tag);
    const hk = parseHooks([{ name: 'h.json', src: text }, { name: 'j.json', src: JSON.stringify({ hooks: [{ name: text }] }) }]);
    assert.ok(Array.isArray(hk), tag);
    for (const h of hk) assert.equal(typeof h.enabled, 'boolean', tag);
  }
});

test('Property 1: parsers read only the documented markers (text with none yields nothing)', () => {
  for (let i = 0; i < 50; i++) {
    const r = rng(SEED * 2 + i);
    const text = Array.from({ length: 1 + r.int(10) }, () => r.pick(['plain words', 'more text.', 'a, b, c', '1) not numbered', '* star', '> quote', '| a | b |', '']) ).join('\n');
    assert.equal(parseRequirements(text, 'n').requirements.length, 0, `seed ${SEED * 2 + i}`);
    assert.equal(parseBugfix(text, 'n').expected.length, 0);
    assert.equal(parseTasks(text).total, 0);
    assert.deepEqual(parseHooks([{ name: 'x', src: text }]), []);
  }
});
