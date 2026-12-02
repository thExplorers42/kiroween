import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { cli, cliProject } from './util.mjs';

test('each of build, check, audit and print exits 1 and prints `No .kiro directory at <path>` to stderr when --kiro is missing', () => {
  const { dir } = cliProject();
  const missing = join(dir, 'nowhere');
  for (const cmd of ['build', 'check', 'audit', 'print']) {
    const r = cli([cmd, '--kiro', missing], dir);
    assert.equal(r.status, 1, cmd);
    assert.equal(r.stderr.trim(), `No .kiro directory at ${missing}`, cmd);
  }
});

test('--kiro defaults to .kiro in the working directory', () => {
  const { dir } = cliProject();
  const ok = cli(['check'], dir);
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /tour steps/);
  // a folder without a .kiro of its own reports the default path
  const sub = join(dir, '.kiro', 'specs');
  const none = cli(['check'], sub);
  assert.equal(none.status, 1);
  assert.equal(none.stderr.trim(), `No .kiro directory at ${join(sub, '.kiro')}`);
});

test('an unknown command prints `Unknown command <name>` to stderr and exits 1', () => {
  const { dir } = cliProject();
  const r = cli(['frobnicate'], dir);
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), 'Unknown command frobnicate');
});
