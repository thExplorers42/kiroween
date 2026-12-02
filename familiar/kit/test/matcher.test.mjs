import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchError } from '../src/rewrite.mjs';

const ex = (id, text) => ({ id, message: text, match: { exact: text.toLowerCase() }, code: '' });
const re = (id, regex, code = '') => ({ id, message: id, match: { regex }, code });
const m = (...errors) => ({ errors });

test('with two entries that match, the first in manifest order wins, for exact and for regex', () => {
  assert.equal(matchError(m(ex('first', 'Same'), ex('second', 'Same')), 'same').id, 'first');
  assert.equal(matchError(m(re('first', '^Only .+ left$'), re('second', '^Only 2 left$')), 'Only 2 left').id, 'first');
});

test('an invalid regex entry is skipped and later entries still match', () => {
  assert.equal(matchError(m(re('bad', '([unclosed'), re('good', '^Hello$')), 'Hello').id, 'good');
});

test('an exact match later in the manifest beats a regex match earlier in it', () => {
  assert.equal(matchError(m(re('regex', '^hello.*$'), ex('exact', 'Hello world')), 'Hello world').id, 'exact');
});

test('regex is tested against the trimmed, un-normalised message', () => {
  const list = m(re('r', '^Only [0-9]+ LEFT$'));
  assert.equal(matchError(list, '  Only 12 left  ').id, 'r'); // trimmed, case-insensitive flag
  assert.equal(matchError(m(re('r', '^only 12 left$')), 'Only  12 left'), null); // whitespace is not collapsed
  assert.equal(matchError(m(re('r', '^only 12 left\\.$')), 'only 12 left.').id, 'r'); // trailing dot is kept
});

test('a code match is the last resort and a missing or empty manifest returns null', () => {
  assert.equal(matchError(m(re('c', '^nomatch$', 'E-100')), 'E-100: whatever').id, 'c');
  assert.equal(matchError({}, 'x'), null);
  assert.equal(matchError(null, 'x'), null);
});
