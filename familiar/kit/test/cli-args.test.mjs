// Pins the CLI's argument parsing. The design lists both behaviours as unintended; args() is not changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cli, cliProject } from './util.mjs';

test('a bare flag followed by a positional word takes it as its value (pinned: unintended)', () => {
  const { dir } = cliProject();
  // `--include-unshipped extra` sets include-unshipped to "extra", which is still truthy, so the flag works...
  const r = cli(['check', '--include-unshipped', 'extra'], dir);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /2 tour steps/);
  // ...but a flag placed before the command swallows it: `--include-unshipped check` has no positional left.
  const swallowed = cli(['--include-unshipped', 'check'], dir);
  assert.equal(swallowed.status, 0);
  assert.match(swallowed.stdout, /familiar: compile your \.kiro specs/); // `check` was eaten as the flag's value, so the command is help
});

test('--kiro with no value resolves true and the command fails (pinned: unintended)', () => {
  const { dir } = cliProject();
  const r = cli(['check', '--kiro'], dir);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /path.*argument|string|TypeError/i);
});
