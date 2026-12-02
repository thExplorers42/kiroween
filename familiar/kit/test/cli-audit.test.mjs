import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cli, cliProject } from './util.mjs';

function project() {
  const p = cliProject(); // spec'd: E-1 (shipped), nothing for the gift
  mkdirSync(join(p.dir, 'src'));
  mkdirSync(join(p.dir, 'pub'));
  writeFileSync(join(p.dir, 'src', 'a.js'), `const a = 'E-1: no fix here';\nconst b = 'ZZ-9: Unknown in src';\nconst c = 'A-1: allowed one';\nconst d = 'b_x: allowed two';\n`);
  writeFileSync(join(p.dir, 'pub', 'b.js'), `const a = 'QQ-5: Unknown in pub';\n`);
  return p;
}

test('audit includes unshipped requirements, reads comma-separated --src directories and prints known, unknown and unused counts', () => {
  const { dir } = project();
  const r = cli(['audit', '--src', 'src,pub'], dir);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /audit: 1 error strings matched to specs, 4 unknown, 0 spec'd errors not found in source/);
  assert.match(r.stdout, /a\.js:2 {2}"ZZ-9: Unknown in src" {2}is not in any spec/);
  assert.match(r.stdout, /b\.js:1 {2}"QQ-5: Unknown in pub"/);
  const none = cli(['audit', '--src', 'pub'], dir);
  assert.match(none.stdout, /0 error strings matched to specs, 1 unknown, 1 spec'd errors not found in source/);
  assert.match(none.stdout, /s:1\.1 {2}"E-1: no fix here" {2}is spec'd but never raised in pub/);
});

test('--allow A-,b_ passes both prefixes to the auditor', () => {
  const { dir } = project();
  const r = cli(['audit', '--src', 'src', '--allow', 'A-,b_'], dir);
  assert.match(r.stdout, /1 error strings matched to specs, 1 unknown/);
  assert.doesNotMatch(r.stdout, /allowed (one|two)/);
});

test('--json prints the result as JSON', () => {
  const { dir } = project();
  const r = cli(['audit', '--src', 'src', '--json'], dir);
  const json = r.stdout.slice(r.stdout.indexOf('{\n'));
  const res = JSON.parse(json);
  assert.deepEqual(Object.keys(res), ['found', 'known', 'unknown', 'unused']);
  assert.equal(res.known.length, 1);
  assert.equal(res.unknown.length, 3);
});

test('--strict with one unknown string exits 1; without --strict the exit code is 0 even with unknown strings', () => {
  const { dir } = project();
  assert.equal(cli(['audit', '--src', 'src'], dir).status, 0);
  assert.equal(cli(['audit', '--src', 'src', '--strict'], dir).status, 1);
  assert.equal(cli(['audit', '--src', 'src', '--strict', '--allow', 'ZZ-,A-,b_'], dir).status, 0);
});
