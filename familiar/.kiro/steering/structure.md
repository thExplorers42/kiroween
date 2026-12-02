---
inclusion: always
---

# Structure

```
familiar/
  .kiro/                 how the kit itself is built (this folder)
  kit/
    src/compile.mjs      .kiro -> manifest (parsers + buildManifest + compileDir)
    src/rewrite.mjs      error matching, LLM rewrite, offline fallback
    src/build.mjs        build(): compile, precompute cached rewrites, emit files
    src/audit.mjs        find coded error strings no spec knows
    src/init.mjs         make a project ghost-ready (steering + hooks)
    src/server.mjs       serverless rewrite endpoint
    src/familiar.js      the browser runtime, <familiar-ghost>
    bin/familiar.mjs     CLI: init, build, check, audit, print, mcp
    bin/familiar-mcp.mjs MCP server for Kiro
    test/                node --test suites
  power/familiar/        Kiro power: plugin.json, mcp.json, skills/, dev.kiro/
  apps/benefits/         demo app 1 (Rentwise), with its own .kiro that its ghost is compiled from
  apps/shop/             demo app 2 (Wick & Co.), with its own .kiro that its ghost is compiled from
  site/                  landing page and docs
  kiro-log/              raw Kiro CLI transcripts used as evidence in KIRO.md
```

Generated files (never edit by hand): `apps/*/public/familiar.js`, `apps/*/public/familiar.manifest.json`, `apps/*/api/_familiar/`.
