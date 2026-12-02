---
inclusion: always
---

# Structure

Doppel is one Next.js 16 App Router app in `doppel/`. The stitching between parts is deliberate and visible in the UI: every screen names which organ (model or algorithm) produced what you see. The organ table is in `.kiro/steering/product.md`, and each organ has a spec in `.kiro/specs/`.

## Folders

```
app/
  page.tsx                 landing: what it is, "Begin" and "Play the demo"
  consent/page.tsx         consent screen, required before any ingest
  feed/page.tsx            ingest: paste, upload WhatsApp/.txt, record or sample voice note
  anatomy/page.tsx         the twin's anatomy: StyleProfile drawn as an engraved anatomical plate
  draft/page.tsx           paste an incoming message, get 3 drafts + likeness meter, copy, speak
  inbox/page.tsx           escalation: the twin pre-types replies before you finish reading
  play/page.tsx            "Who's real?": create a room, or solo demo against the seeded twin
  r/[code]/page.tsx        room page; host view if hostToken for this code is in localStorage
  api/embed/route.ts       text-embedding-3-small (256 dims) -> int8 base64
  api/draft/route.ts       gpt-5.4-mini drafts in your voice; offline fallback lib/fallback.ts
  api/voice/route.ts       gpt-5.4-mini writes a 3-line description of the voice
  api/transcribe/route.ts  gpt-4o-transcribe-diarize, speaker-labelled segments
  api/speak/route.ts       gpt-4o-mini-tts with a stock voice (never a cloned voice)
  api/rooms/...            game rooms in Neon Postgres, polled every 1.5 s
components/                UI pieces (client components)
lib/
  types.ts                 shared contracts (the source of truth for API shapes)
  style.ts                 StyleProfile computation and likeness() scoring, deterministic
  parse.ts                 WhatsApp export and plain-text parsing
  retrieve.ts              cosine retrieval over int8 vectors, lexical fallback
  store.ts                 localStorage persistence; wipeAll() deletes everything
  seed.ts                  the seeded demo twin "Mara" and solo-game questions
  game.ts                  pure round state machine: waiting -> guessing -> revealed, fool count
  replacement.ts           pure replacement meter: weights, stages dormant to replaced
  organs.ts                the seven organs (ear, gut, memory, tongue, mouth, voicebox, nerves) and pulse()
  client.ts                typed fetch wrappers for every API route, demo twin loader
  unzip.ts                 reads the .txt inside a WhatsApp .zip export
  __fixtures__/mara-profile.json  StyleProfile of the Mara seed corpus, written by `npm run fixtures`
  server/ai.ts             Foundry calls with timeouts (server only)
  server/db.ts             Neon client and schema bootstrap (server only)
  server/limit.ts          per-IP rate limit and global daily cap (server only)
  server/http.ts           JSON helpers, HttpError, readJson size cap, ipHash (server only)
  server/validate.ts       LIMITS and sanitizeBrief / sanitizeProfile for request bodies (server only)
  server/rooms.ts          room create, ask, answer, guess, delete over Neon (server only)
  fallback.ts              deterministic drafts from your own phrases when no model is available
```

## Rules

- `lib/types.ts` is the contract. Change it first, then both sides.
- Anything under `lib/server/` must never be imported from a client component.
- The twin (samples, profile, vectors) lives in the browser. The server receives a `TwinBrief` per request and forgets it, except a game room, which stores a brief until the room expires (24 h) or the host deletes it.
- Every API route returns a usable answer with `mode: "offline"` when the model key is missing, the cap is hit, or the model times out.
- Tests sit next to the code as `lib/<name>.test.ts` and import with the `.ts` extension, because `npm test` runs Node's strip-types mode with no bundler.

## Kiro files

```
.kiro/
  steering/      product, tech, structure, consent-and-labelling (always)
                 voice-and-tone, design-system (fileMatch on UI files)
                 mara-persona (auto), ship-check (manual, /ship-check)
  specs/         one spec per organ (tongue, memory, mouth, ear), whos-real-game,
                 escalation-and-replacement, consent-and-labelling, plus bugfix specs
  hooks/         v1 hook files: fixtures-and-tests, copy-lint, privacy-audit, ui-check,
                 spec-sync, task-verify, guard-secrets (scripts in hooks/scripts/)
  agents/        doppel-qa (Playwright walk at 390 px), twin-voice-reviewer
  skills/        likeness-check (ours), haunted-ui, analog-occultism, horror-design,
                 footage-effects, taste-skill, unslop-ui, unslop-writing, web-design-guidelines
  powers/        voice-twin (Agent Plugins format, installed with kiro-cli powers install)
  settings/mcp.json  playwright and fetch MCP servers
  LOG.md         every kiro-cli run, what it produced and what was changed after
```
