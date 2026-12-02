import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cli, cliProject } from './util.mjs';

test('check prints step, error and glossary counts, warnings and pending ids, and exits 0', () => {
  const { dir } = cliProject();
  const r = cli(['check'], dir);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /This app: 1 tour steps \(\+0 hint-only\), 1 known errors, 0 glossary terms/);
  assert.match(r.stdout, /⚠ s 1\.1: error "E-1: no fix here" has no "- Fix:" line/);
  assert.match(r.stdout, /1 anchored requirement\(s\) wait for a ticked task in tasks\.md before the ghost tours them: s#2/);
  assert.match(r.stdout, /1 errors rely on the ghost guessing the fix\./);
});

test('no steps and nothing pending exits 1 with the `no tour steps` message', () => {
  const { dir } = cliProject({ shipped: false, pending: false });
  const r = cli(['check'], dir);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no tour steps: add <!-- familiar: anchor="#id" -->/);
});

test('only pending steps exits 0', () => {
  const { dir } = cliProject({ shipped: false, pending: true });
  const r = cli(['check'], dir);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /0 tour steps/);
  assert.match(r.stdout, /wait for a ticked task.*s#2/);
});

test('--include-unshipped turns pending steps into tour steps', () => {
  const { dir } = cliProject();
  const r = cli(['check', '--include-unshipped'], dir);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /2 tour steps/);
  assert.doesNotMatch(r.stdout, /wait for a ticked task/);
});
