// Shared helpers for the suites. Not a test file: it defines no tests.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';

/** Write { 'specs/a/requirements.md': '...' } under a fresh temp dir; returns { dir, kiro }. */
export function tree(files = {}, prefix = 'familiar-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  const kiro = join(dir, '.kiro');
  mkdirSync(kiro, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    const p = join(kiro, name);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, text);
  }
  return { dir, kiro };
}

/** Small seeded PRNG (mulberry32). Print the seed in failure messages to reproduce. */
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (n) => Math.floor(next() * n);
  next.pick = (list) => list[next.int(list.length)];
  return next;
}

/** A requirements.md with one anchored requirement per entry: { n, anchor, criteria: [...] }. */
export function reqDoc(reqs, { glossary = '' } = {}) {
  return `# Requirements Document\n\n## Introduction\n\nIntro.\n\n${glossary}## Requirements\n\n` + reqs.map((r) => `### Requirement ${r.n}: ${r.title || 'Thing ' + r.n}\n${r.anchor ? `<!-- familiar: anchor="${r.anchor}"${r.attrs ? ' ' + r.attrs : ''} -->\n` : ''}\n**User Story:** As a user, I want to do thing ${r.n}, so that I win.\n\n#### Acceptance Criteria\n\n${(r.criteria || ['WHEN the user acts, THE App SHALL respond.']).map((c, i) => `${i + 1}. ${c}`).join('\n')}\n`).join('\n');
}

export const tasksDoc = (lines) => '# Plan\n\n' + lines.join('\n') + '\n';

/** Fake chat-completions response for a stubbed fetch. */
export const completion = (quip = 'Boo, tiny haunting', fix = 'Try again') => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify({ quip, fix }) } }] }) });

// ---- build() fixtures ----
import { createHash } from 'node:crypto';

export const GHOST = (name = 'Edith', voice = 'dry', never = 'mock the user') => `# Ghost\n\n## Persona\n\n- Name: ${name}\n\n## Voice\n\n- ${voice}\n\n## Never\n\n- ${never}\n`;

/** A spec with one anchored requirement and one error criterion per [message, fix] pair. */
export const errSpec = (pairs) => reqDoc([{ n: 1, anchor: '#a', criteria: pairs.map(([m, f]) => `IF a, THEN THE S SHALL show the error "${m}"` + (f ? `\n   - Fix: ${f}` : '')) }]);

/** The cache key build() uses: first 16 hex of sha1(JSON([name, voice, never]) + '|' + message). */
export const cacheKey = (name, voice, never, message) => createHash('sha1').update(JSON.stringify([name, voice, never]) + '|' + message).digest('hex').slice(0, 16);

export const M1 = 'E-001: First thing broke';
export const M2 = 'E-002: Second thing broke';
export const keyOf = (message, { name = 'Edith', voice = ['dry'], never = ['mock the user'] } = {}) => cacheKey(name, voice, never, message);

export function buildFixture({ pairs = [[M1, 'Fix one.'], [M2, 'Fix two.']], ghost = GHOST(), cache } = {}) {
  const t = tree({ 'specs/s/requirements.md': errSpec(pairs), 'steering/ghost-voice.md': ghost });
  if (cache) writeFileSync(join(t.dir, 'familiar.rewrites.json'), JSON.stringify(cache, null, 2));
  return { ...t, cachePath: join(t.dir, 'familiar.rewrites.json') };
}

export const LLM_ENV = { FAMILIAR_LLM_BASE_URL: 'https://llm.test/v1', FAMILIAR_LLM_KEY: 'sekret' };

// ---- virtual time for build() retries ----
import { mock } from 'node:test';
export const clock = { t: 0 };

/** Run `fn` with setTimeout mocked, advancing virtual time by `step` ms until its promise settles. */
export async function withVirtualTime(fn, { step = 500, maxSteps = 600 } = {}) {
  mock.timers.enable({ apis: ['setTimeout'] });
  clock.t = 0;
  try {
    let settled = false, value, error;
    const p = fn();
    p.then((v) => { settled = true; value = v; }, (e) => { settled = true; error = e; });
    for (let i = 0; i < maxSteps && !settled; i++) {
      await new Promise((r) => setImmediate(r));
      clock.t += step;
      mock.timers.tick(step);
    }
    await new Promise((r) => setImmediate(r));
    if (!settled) throw new Error('build did not settle in virtual time');
    if (error) throw error;
    return value;
  } finally {
    mock.timers.reset();
  }
}

// ---- CLI ----
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';
const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'familiar.mjs');

/** Run the CLI in `cwd` with no LLM credentials. Returns { status, stdout, stderr }. */
export function cli(args, cwd) {
  const env = { ...process.env };
  for (const k of ['FAMILIAR_LLM_BASE_URL', 'FAMILIAR_LLM_KEY', 'FAMILIAR_LLM_MODEL', 'AZURE_FOUNDRY_OPENAI_V1', 'AZURE_FOUNDRY_KEY']) delete env[k];
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

/** A temp project whose .kiro has one shipped, one pending and one unanchored-free requirement. */
export function cliProject({ shipped = true, pending = true } = {}) {
  const reqs = [];
  if (shipped) reqs.push({ n: 1, title: 'Card', anchor: '#card', criteria: ['IF a, THEN THE S SHALL show the error "E-1: no fix here"'] });
  if (pending) reqs.push({ n: 2, title: 'Gift', anchor: '#gift' });
  const t = tree({
    'specs/s/requirements.md': reqDoc(reqs),
    'specs/s/tasks.md': tasksDoc([...(shipped ? ['- [x] 1. a', '  - _Requirements: 1.1_'] : []), ...(pending ? ['- [ ] 2. b', '  - _Requirements: 2.1_'] : [])]),
    'steering/ghost-voice.md': GHOST(),
  });
  return { ...t, dir: realpathSync(t.dir) };
}
