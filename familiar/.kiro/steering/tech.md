---
inclusion: always
---

# Tech

- Node 20+, ES modules, zero runtime dependencies in the kit. Tests use `node --test` (`npm test` at the repo root).
- `kit/src/familiar.js` is a single classic script (IIFE) that defines `<familiar-ghost>` with Shadow DOM. It must run unbundled from a `<script>` tag in any page and stay under 22 KB gzipped.
- `kit/src/compile.mjs` is pure string parsing plus one `compileDir()` that touches the filesystem. Keep parsers pure so they are unit-testable.
- `kit/src/server.mjs` exports `createRewriteHandler({ manifest })`, a Node `(req, res)` handler that runs on Vercel functions.
- LLM: any OpenAI-compatible chat completions endpoint via `FAMILIAR_LLM_BASE_URL`, `FAMILIAR_LLM_KEY`, `FAMILIAR_LLM_MODEL` (default `gpt-5.4-mini`). `AZURE_FOUNDRY_OPENAI_V1` (base URL) and `AZURE_FOUNDRY_KEY` (key) are accepted as fallbacks for the first two, by `kit/src/build.mjs` and by the runtime handler in `kit/src/server.mjs`. Never call it from the browser. Never commit keys.
- The demo apps are static HTML, CSS and vanilla JS in `public/`, deployed to Vercel from each app folder. `npm run familiar` in an app regenerates its generated files.
- Kiro formats Familiar must read: steering front matter (`inclusion: always | fileMatch | manual | auto`, `fileMatchPattern` string or array, `name`/`description` for auto), feature specs (`requirements.md`, `design.md`, `tasks.md` with `[ ]*` optional tasks), bugfix specs (`bugfix.md`), and v1 hooks JSON (`.kiro/hooks/*.json`, legacy `.kiro.hook` still accepted).
