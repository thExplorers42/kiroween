import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { build } from '../src/build.mjs';
import { buildFixture } from './util.mjs';

test('build() rejects with `No .kiro directory at <resolved path>` when the folder is missing', async () => {
  const f = buildFixture();
  const missing = join(f.dir, 'nope', '.kiro');
  await assert.rejects(build({ kiro: missing, env: {} }), { message: `No .kiro directory at ${missing}` });
});

test('a corrupt familiar.rewrites.json makes build() reject with the JSON parse error', async () => {
  const f = buildFixture();
  writeFileSync(f.cachePath, '{ not json');
  await assert.rejects(build({ kiro: f.kiro, env: {}, warn() {} }), SyntaxError);
});
