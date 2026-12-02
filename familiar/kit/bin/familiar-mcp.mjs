#!/usr/bin/env node
// Familiar MCP server (stdio, JSON-RPC 2.0, no dependencies).
// Lets Kiro (or any MCP client) compile, lint and preview the ghost while you write specs.
//
// .kiro/settings/mcp.json:
//   { "mcpServers": { "familiar": { "command": "node", "args": ["path/to/kit/bin/familiar-mcp.mjs"] } } }

import { resolve, join } from 'node:path';
import { existsSync } from 'node:fs';
import { compileDir } from '../src/compile.mjs';
import { build, summarize } from '../src/build.mjs';
import { auditSource } from '../src/audit.mjs';
import { initProject } from '../src/init.mjs';
import { matchError, fallbackRewrite, llmRewrite } from '../src/rewrite.mjs';

const VERSION = '0.1.0';
// The project folder: explicit env, else the client's first workspace root (MCP roots), else the cwd.
// Kiro starts a power's server from the power's install folder, so the cwd alone is not the project.
let rootDir = null;
const cwd = () => process.env.FAMILIAR_PROJECT_DIR || rootDir || process.cwd();
const kiroPath = (p) => resolve(cwd(), p || '.kiro');

const TOOLS = [
  {
    name: 'familiar_explain',
    description: 'Show what the ghost guide will do in this app, compiled live from .kiro: tour stops (and which requirement each comes from), hint-only requirements, requirements waiting on unticked tasks, known errors, errors with no author-written fix, glossary terms and the hooks that keep the ghost fresh. Use after editing a requirements.md, bugfix.md or steering file.',
    inputSchema: { type: 'object', properties: { kiroDir: { type: 'string', description: "Absolute path to the project's .kiro directory. Always pass it: Kiro starts a power's MCP server outside your project." } } },
  },
  {
    name: 'familiar_check',
    description: 'Lint the specs for the ghost: requirements without a familiar anchor, error criteria without a "- Fix:" line, and a missing recompile hook. Returns warnings; an empty list means the specs are ghost-ready.',
    inputSchema: { type: 'object', properties: { kiroDir: { type: 'string', description: "Absolute path to the project's .kiro directory. Always pass it." } } },
  },
  {
    name: 'familiar_build',
    description: 'Compile .kiro into familiar.manifest.json and copy the ghost runtime (familiar.js) into outDir, and optionally the serverless rewrite handler into apiDir. Uses cached rewrites from familiar.rewrites.json; set rewrite=true to ask the LLM for missing ones (needs FAMILIAR_LLM_BASE_URL and FAMILIAR_LLM_KEY).',
    inputSchema: {
      type: 'object',
      properties: {
        kiroDir: { type: 'string' },
        outDir: { type: 'string', description: 'Where the web app serves static files, e.g. public' },
        apiDir: { type: 'string', description: 'Optional, e.g. api/_familiar' },
        rewrite: { type: 'boolean' },
      },
      required: ['outDir'],
    },
  },
  {
    name: 'familiar_audit',
    description: 'Scan app source for coded error strings (like "PC-01: Postcode failed" or "card_declined: ...") that no spec describes. Each unknown string is an error the ghost would have to guess the fix for.',
    inputSchema: {
      type: 'object',
      properties: {
        kiroDir: { type: 'string' },
        src: { type: 'array', items: { type: 'string' }, description: 'Source directories or files, e.g. ["public"]' },
        allow: { type: 'array', items: { type: 'string' }, description: 'Prefixes deliberately left unspec\'d' },
      },
      required: ['src'],
    },
  },
  {
    name: 'familiar_preview_error',
    description: 'Preview how the ghost will rewrite an error message: which spec criterion it matches, the cause, the author fix, and the funny-but-actionable rewrite (cached, LLM or offline fallback).',
    inputSchema: { type: 'object', properties: { kiroDir: { type: 'string', description: "Absolute path to the project's .kiro directory. Always pass it." }, message: { type: 'string' }, useLlm: { type: 'boolean' } }, required: ['message'] },
  },
  {
    name: 'familiar_init',
    description: 'Make a Kiro project ghost-ready: add ghost-voice and spec-convention steering files and a v1 hooks file that recompiles the ghost on spec save. Never overwrites existing files. Returns the two-line HTML snippet to paste into the app.',
    inputSchema: { type: 'object', properties: { dir: { type: 'string' }, name: { type: 'string', description: 'Ghost name' }, src: { type: 'string' }, out: { type: 'string' } } },
  },
];

async function call(name, args = {}) {
  if (name === 'familiar_init') {
    return initProject({ dir: resolve(cwd(), args.dir || '.'), name: args.name || 'Wisp', src: args.src || 'src', out: args.out || 'public' });
  }
  const kiro = kiroPath(args.kiroDir);
  if (!existsSync(kiro)) throw new Error(`No .kiro directory at ${kiro}. Pass kiroDir as the absolute path to your project's .kiro folder (this server may run outside your project), or run familiar_init to create one.`);
  if (name === 'familiar_explain') return summarize(compileDir(kiro));
  if (name === 'familiar_check') { const m = compileDir(kiro); return { warnings: m.warnings, pending: m.source.pending, ok: m.warnings.length === 0 }; }
  if (name === 'familiar_build') {
    const r = await build({ kiro, out: resolve(cwd(), args.outDir), api: args.apiDir ? resolve(cwd(), args.apiDir) : null, rewrite: Boolean(args.rewrite), warn: () => {} });
    return { ...summarize(r.manifest), stats: r.stats, written: r.written, warnings: r.warnings };
  }
  if (name === 'familiar_audit') {
    const m = compileDir(kiro, { includeUnshipped: true });
    const r = auditSource(m, (args.src || ['src']).map((s) => resolve(cwd(), s)), { allow: args.allow || [] });
    return { unknown: r.unknown, unusedSpecErrors: r.unused.map((e) => ({ id: e.id, message: e.message })), matched: r.known.length };
  }
  if (name === 'familiar_preview_error') {
    const m = compileDir(kiro, { includeUnshipped: true });
    const built = await build({ kiro, warn: () => {} });
    const entry = matchError(built.manifest, args.message);
    let rewrite = entry?.rewrite || null;
    if (!rewrite && args.useLlm && (process.env.FAMILIAR_LLM_KEY || process.env.AZURE_FOUNDRY_KEY)) {
      rewrite = await llmRewrite({ message: args.message, entry, persona: m.persona, app: m.app, baseUrl: process.env.FAMILIAR_LLM_BASE_URL || process.env.AZURE_FOUNDRY_OPENAI_V1, apiKey: process.env.FAMILIAR_LLM_KEY || process.env.AZURE_FOUNDRY_KEY });
    }
    rewrite ||= fallbackRewrite({ message: args.message, entry, persona: m.persona });
    return { matched: entry ? { id: entry.id, step: entry.step, cause: entry.cause, fix: entry.fix, field: entry.field } : null, ghost: m.persona.name, rewrite, shown: `${rewrite.quip} ${rewrite.fix}` };
  }
  throw new Error(`Unknown tool ${name}`);
}

// ---------- JSON-RPC over stdio ----------
const send = (msg) => process.stdout.write(JSON.stringify(msg) + '\n');
let buf = '';
let clientCaps = null;
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (line) handle(line);
  }
});

async function handle(line) {
  let msg;
  try { msg = JSON.parse(line); } catch { return send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
  const { id, method, params } = msg;
  // A response to our roots/list request.
  if (id === 'familiar-roots' && !method) {
    const uri = msg.result?.roots?.[0]?.uri;
    if (uri && uri.startsWith('file://')) rootDir = decodeURIComponent(new URL(uri).pathname);
    return;
  }
  const reply = (result) => id !== undefined && send({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => id !== undefined && send({ jsonrpc: '2.0', id, error: { code, message } });
  try {
    if (method === 'initialize') {
      clientCaps = params?.capabilities || {};
      return reply({
        protocolVersion: params?.protocolVersion || '2025-06-18',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'familiar', version: VERSION },
        instructions: 'Familiar compiles a Kiro project\'s specs and steering into a ghost guide for the web app. Call familiar_explain after editing specs to see what the ghost will say; familiar_check to lint; familiar_build to regenerate; familiar_audit to find error strings no spec covers.',
      });
    }
    if (method === 'notifications/initialized') {
      if (clientCaps?.roots) send({ jsonrpc: '2.0', id: 'familiar-roots', method: 'roots/list' });
      return;
    }
    if (method === 'notifications/roots/list_changed' && clientCaps?.roots) { send({ jsonrpc: '2.0', id: 'familiar-roots', method: 'roots/list' }); return; }
    if (method?.startsWith('notifications/')) return;
    if (method === 'ping') return reply({});
    if (method === 'tools/list') return reply({ tools: TOOLS });
    if (method === 'tools/call') {
      try {
        const out = await call(params?.name, params?.arguments || {});
        return reply({ content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], structuredContent: out });
      } catch (e) {
        return reply({ content: [{ type: 'text', text: String(e.message || e) }], isError: true });
      }
    }
    return fail(-32601, `Method not found: ${method}`);
  } catch (e) {
    return fail(-32603, String(e.message || e));
  }
}
