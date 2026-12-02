// familiar build: compile .kiro into a manifest, precompute rewrites (cached), emit runtime files.
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { compileDir } from './compile.mjs';
import { fallbackRewrite, llmRewrite } from './rewrite.mjs';

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The browser runtime as one classic script: the ghost cut-out (inlined, so one file is the whole kit), the paper art, then the element. */
/** Escape every non-ASCII character, so the runtime reads the same on a host page with no charset. */
export const asciiOnly = (src) => src.replace(/[^\x00-\x7f]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

export function runtimeSource() {
  const img = 'data:image/webp;base64,' + readFileSync(join(kitRoot, 'src', 'ghost.webp')).toString('base64');
  return asciiOnly(`window.FamiliarGhostImg=window.FamiliarGhostImg||${JSON.stringify(img)};\n` + readFileSync(join(kitRoot, 'src', 'paper-art.js'), 'utf8') + '\n' + readFileSync(join(kitRoot, 'src', 'familiar.js'), 'utf8'));
}

/**
 * @param {object} o
 * @param {string} o.kiro          path to the host app's .kiro directory
 * @param {string} [o.out]         where to write familiar.manifest.json and familiar.js
 * @param {string} [o.api]         where to copy the serverless rewrite handler
 * @param {boolean} [o.rewrite]    call the LLM for errors missing from the cache
 * @param {boolean} [o.includeUnshipped]
 * @param {object} [o.env]
 */
export async function build({ kiro, out = null, api = null, rewrite = false, includeUnshipped = false, env = process.env, warn = console.warn } = {}) {
  kiro = resolve(kiro);
  if (!existsSync(kiro)) throw new Error(`No .kiro directory at ${kiro}`);
  const manifest = compileDir(kiro, { includeUnshipped });

  const cachePath = join(dirname(kiro), 'familiar.rewrites.json');
  const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {};
  const personaKey = JSON.stringify([manifest.persona.name, manifest.persona.voice, manifest.persona.never]);
  // Keyed by the message and the ghost's voice only: an author's Fix line always overrides the model's fix,
  // so editing a fix in a spec keeps the cached quip and needs no LLM call.
  const keyFor = (e) => createHash('sha1').update(personaKey + '|' + e.message).digest('hex').slice(0, 16);
  const baseUrl = env.FAMILIAR_LLM_BASE_URL || env.AZURE_FOUNDRY_OPENAI_V1;
  const apiKey = env.FAMILIAR_LLM_KEY || env.AZURE_FOUNDRY_KEY;
  const model = env.FAMILIAR_LLM_MODEL || 'gpt-5.4-mini';
  const stats = { cached: 0, llm: 0, offline: 0 };
  const nextCache = {};

  for (const e of manifest.errors) {
    const k = keyFor(e);
    // Check the entries made earlier in this run too: two criteria with the same message share a key and one LLM call.
    const hit = cache[k] || nextCache[k];
    if (hit) {
      // `fromAuthor` marks a cached fix that was the author's Fix line, not the model's. If the author later
      // removes that line, the stale text must not come back as the fix: derive one offline instead.
      const { fromAuthor, ...cachedRewrite } = hit;
      const fix = e.fix || (fromAuthor ? fallbackRewrite({ message: e.message, entry: e, persona: manifest.persona }).fix : cachedRewrite.fix);
      e.rewrite = { ...cachedRewrite, fix };
      nextCache[k] = hit;
      stats.cached++;
      continue;
    }
    if (rewrite && baseUrl && apiKey) {
      let done = false;
      for (let attempt = 0; attempt < 4 && !done; attempt++) {
        try {
          const r = await llmRewrite({ message: e.message, entry: e, persona: manifest.persona, app: manifest.app, baseUrl, apiKey, model, timeoutMs: 20000 });
          e.rewrite = { quip: r.quip, fix: r.fix, source: 'llm-build' };
          nextCache[k] = e.fix ? { ...e.rewrite, fromAuthor: true } : e.rewrite;
          stats.llm++;
          done = true;
        } catch (err) {
          const msg = String(err.message || err);
          if (attempt === 3 || !/HTTP (429|5\d\d)\b|abort/i.test(msg)) { warn(`LLM rewrite failed for ${e.id}: ${msg}`); break; }
          await new Promise((r) => setTimeout(r, 1500 * 2 ** attempt));
        }
      }
      if (done) continue;
    }
    const fb = fallbackRewrite({ message: e.message, entry: e, persona: manifest.persona });
    e.rewrite = { quip: fb.quip, fix: fb.fix, source: 'offline-build' };
    stats.offline++;
  }
  if (rewrite || Object.keys(nextCache).length) writeFileSync(cachePath, JSON.stringify(nextCache, null, 2) + '\n');

  const { warnings, ...shipped } = manifest;
  const written = [];
  if (out) {
    out = resolve(out);
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'familiar.manifest.json'), JSON.stringify(shipped, null, 2) + '\n');
    writeFileSync(join(out, 'familiar.js'), runtimeSource());
    written.push(join(out, 'familiar.manifest.json'), join(out, 'familiar.js'));
  }
  if (api) {
    api = resolve(api);
    mkdirSync(api, { recursive: true });
    for (const f of ['compile.mjs', 'rewrite.mjs', 'server.mjs']) { copyFileSync(join(kitRoot, 'src', f), join(api, f)); written.push(join(api, f)); }
    writeFileSync(join(api, 'manifest.mjs'), `// Generated by familiar build. Do not edit.\nexport default ${JSON.stringify(shipped)};\n`);
    written.push(join(api, 'manifest.mjs'));
  }
  return { manifest: shipped, warnings, stats, written, cachePath };
}

export function summarize(manifest) {
  const toured = manifest.steps.filter((s) => s.tour !== false);
  return {
    app: manifest.app.name,
    ghost: manifest.persona.name,
    tour: toured.map((s) => `${s.title} (${s.anchor}) from ${s.id}`),
    hintOnly: manifest.steps.length - toured.length,
    pending: manifest.source?.pending || [],
    errors: manifest.errors.length,
    errorsWithoutFix: manifest.errors.filter((e) => !e.fix).map((e) => e.message),
    glossary: manifest.glossary.map((g) => g.term),
    hooks: manifest.source?.hooks || [],
  };
}
