# Tech

- Plain static HTML, CSS and ES modules in the browser. No framework, no bundler, no build step.
- `stage.js`: fixed 1600x900 letterboxed stage (landscape), a designed portrait composition per scene,
  hand-written tweens on requestAnimationFrame, a 12 fps idle ticker, a radial spotlight mask, flashes.
- Sound is procedural WebAudio (hum, room tone, tick, paper, stamp), started on the first user gesture,
  with a visible mute toggle. The invigilator's voice is pre-rendered compressed audio in `assets/voice/`.
- Backend: Vercel serverless functions in `api/` using the Node `(req, res)` signature, ESM.
  Files under `api/_lib/` are helpers (underscore folders are not routed by Vercel).
- Storage adapter: Postgres via `@neondatabase/serverless` when `DATABASE_URL` is set, otherwise an
  in-memory store (optionally persisted to a JSON file with `EXAM_STORE_FILE`).
- Local: `node dev-server.mjs --port 8781` serves the static files and the same `api/` handlers.
- Tests: `node --test tests/` (built-in runner, no extra dependencies).
- Never commit secrets. No API keys are used at runtime.
