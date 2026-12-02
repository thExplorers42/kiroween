#!/usr/bin/env node
// familiar CLI: compile your .kiro specs into a ghost guide.
import { existsSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { compileDir } from '../src/compile.mjs';
import { auditSource } from '../src/audit.mjs';
import { build } from '../src/build.mjs';
import { initProject } from '../src/init.mjs';

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) { out[k] = next; i++; } else out[k] = true;
    } else out._.push(a);
  }
  return out;
}

const a = args(process.argv.slice(2));
const cmd = a._[0] || 'help';
const kiro = resolve(a.kiro || '.kiro');
const log = (...m) => console.log('👻', ...m);

if (cmd === 'help' || a.help) {
  console.log(`familiar: compile your .kiro specs into a ghost guide

  familiar init   [--name Wisp] [--src src] [--out public]
                                    add ghost-voice + spec-convention steering and a recompile hook to .kiro
  familiar build  --kiro .kiro --out public [--api api/_familiar] [--rewrite] [--include-unshipped]
  familiar check  --kiro .kiro      lint specs for the ghost (anchors, errors without a Fix line, no hook that rebuilds the ghost)
  familiar audit  --kiro .kiro --src public [--allow CODE-,other_code] [--strict] [--json]
                                    find coded error strings in your source that no spec knows
  familiar print  --kiro .kiro      print the manifest JSON to stdout
  familiar mcp                      run the Familiar MCP server on stdio (for Kiro)

  --rewrite   precompute funny-but-actionable rewrites for every spec'd error with an LLM
              (FAMILIAR_LLM_BASE_URL + FAMILIAR_LLM_KEY, OpenAI-compatible; AZURE_FOUNDRY_OPENAI_V1 +
              AZURE_FOUNDRY_KEY also work). Results are cached in
              familiar.rewrites.json next to .kiro, so builds stay deterministic and work offline.`);
  process.exit(0);
}

if (cmd === 'mcp') { await import('./familiar-mcp.mjs'); }
else if (cmd === 'init') {
  const r = initProject({ dir: '.', name: a.name || 'Wisp', src: a.src || 'src', out: a.out || 'public' });
  for (const f of r.created) log('created', relative(process.cwd(), f));
  for (const f of r.skipped) log('kept existing', relative(process.cwd(), f));
  console.log('\nAdd the ghost to your page:\n\n' + r.snippet + '\n\nThen run: familiar build --kiro .kiro --out ' + (a.out || 'public'));
} else {
  if (!existsSync(kiro)) { console.error(`No .kiro directory at ${kiro}`); process.exit(1); }

  if (cmd === 'print') {
    console.log(JSON.stringify(compileDir(kiro, { includeUnshipped: Boolean(a['include-unshipped']) }), null, 2));
  } else if (cmd === 'check') {
    const manifest = compileDir(kiro, { includeUnshipped: Boolean(a['include-unshipped']) });
    const toured = manifest.steps.filter((x) => x.tour !== false).length;
    log(`${manifest.app.name}: ${toured} tour steps (+${manifest.steps.length - toured} hint-only), ${manifest.errors.length} known errors, ${manifest.glossary.length} glossary terms`);
    for (const w of manifest.warnings) console.log('  ⚠', w);
    const pending = manifest.source.pending || [];
    if (pending.length) console.log(`  · ${pending.length} anchored requirement(s) wait for a ticked task in tasks.md before the ghost tours them: ${pending.join(', ')}`);
    if (!manifest.steps.length && !pending.length) { console.error('  ✖ no tour steps: add <!-- familiar: anchor="#id" --> under a requirement heading'); process.exit(1); }
    const noFix = manifest.errors.filter((e) => !e.fix).length;
    log(noFix ? `${noFix} errors rely on the ghost guessing the fix.` : 'Every known error has an author-written fix.');
  } else if (cmd === 'audit') {
    const manifest = compileDir(kiro, { includeUnshipped: true });
    const srcs = String(a.src || 'src').split(',');
    const allow = a.allow ? String(a.allow).split(',') : [];
    const r = auditSource(manifest, srcs.map((s) => resolve(s)), { allow });
    log(`audit: ${r.known.length} error strings matched to specs, ${r.unknown.length} unknown, ${r.unused.length} spec'd errors not found in source`);
    for (const u of r.unknown) console.log(`  ✖ ${u.file}:${u.line}  "${u.message}"  is not in any spec. Add an EARS criterion with a "- Fix:" line.`);
    for (const u of r.unused) console.log(`  · ${u.id}  "${u.message}"  is spec'd but never raised in ${srcs.join(', ')}`);
    if (a.json) console.log(JSON.stringify(r, null, 2));
    process.exit(a.strict && r.unknown.length ? 1 : 0);
  } else if (cmd === 'build') {
    const r = await build({ kiro, out: a.out || 'public', api: a.api || null, rewrite: Boolean(a.rewrite), includeUnshipped: Boolean(a['include-unshipped']), warn: (m) => console.warn('  ⚠', m) });
    const toured = r.manifest.steps.filter((s) => s.tour !== false).length;
    log(`${r.manifest.app.name}: ${toured} tour steps, ${r.manifest.errors.length} errors (${r.stats.cached} cached, ${r.stats.llm} new LLM, ${r.stats.offline} offline) -> ${relative(process.cwd(), resolve(a.out || 'public'))}/familiar.manifest.json`);
    for (const w of r.warnings) console.log('  ⚠', w);
  } else { console.error(`Unknown command ${cmd}`); process.exit(1); }
}
