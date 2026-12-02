import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cli, cliProject } from './util.mjs';

test('build without --out writes into public and prints the cached, LLM and offline counts and each warning', () => {
  const { dir } = cliProject();
  const r = cli(['build'], dir);
  assert.equal(r.status, 0);
  assert.ok(existsSync(join(dir, 'public', 'familiar.manifest.json')));
  assert.ok(existsSync(join(dir, 'public', 'familiar.js')));
  assert.match(r.stdout, /This app: 1 tour steps, 1 errors \(0 cached, 0 new LLM, 1 offline\) -> public\/familiar\.manifest\.json/);
  assert.match(r.stdout, /⚠ s 1\.1: error "E-1: no fix here" has no "- Fix:" line/);
  const again = cli(['build', '--out', 'dist'], dir);
  assert.ok(existsSync(join(dir, 'dist', 'familiar.manifest.json')));
  assert.match(again.stdout, /-> dist\/familiar\.manifest\.json/);
});

test('print outputs parseable JSON that includes warnings', () => {
  const { dir } = cliProject();
  const r = cli(['print'], dir);
  assert.equal(r.status, 0);
  const m = JSON.parse(r.stdout);
  assert.equal(m.familiar, 1);
  assert.ok(Array.isArray(m.warnings) && m.warnings.length > 0);
});

test('--include-unshipped reaches the compiler for build and print', () => {
  const { dir } = cliProject();
  assert.equal(JSON.parse(cli(['print'], dir).stdout).steps.length, 1);
  assert.equal(JSON.parse(cli(['print', '--include-unshipped'], dir).stdout).steps.length, 2);
  cli(['build', '--include-unshipped'], dir);
  assert.equal(JSON.parse(readFileSync(join(dir, 'public', 'familiar.manifest.json'), 'utf8')).steps.length, 2);
});
