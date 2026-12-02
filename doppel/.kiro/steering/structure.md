---
inclusion: always
---

# Structure

Doppel is one Next.js 16 App Router app in `doppel/`. It is a party game: build a twin, open a room, friends guess. Screens and what they do are in `.kiro/steering/product.md`.

## Folders

```
app/
  page.tsx                   landing: headline, a live round with Alex, how it works, the voiceprint
  layout.tsx                 fonts (Instrument Sans, Instrument Serif), metadata
  opengraph-image.tsx        share card
  (app)/layout.tsx           top bar (Play, Your twin / Build my twin) around every app screen
  (app)/play/page.tsx        solo "Spot the real Alex": 5 rounds, score, share
  (app)/build/page.tsx       build your twin: paste, WhatsApp export, voice note; live voiceprint
  (app)/twin/page.tsx        your twin: voiceprint, what it learned, "Would it pass as you?"
  (app)/friends/page.tsx     open a room (own twin or host as Alex); practise with Theo
  (app)/r/[code]/page.tsx    the room: host view if this browser holds the hostToken, else friend view
  (app)/r/[code]/opengraph-image.tsx  per-room share card
  (app)/settings/page.tsx    your data and delete everything
  api/draft/route.ts         the twin's answer (kind "answer") or reply drafts; offline lib/fallback.ts
  api/embed/route.ts         embeddings, 256 dims, returned as int8 base64
  api/transcribe/route.ts    voice note to speaker-labelled segments
  api/voice/route.ts         short description of how you write, shown on Your twin
  api/speak/route.ts         stock-voice text to speech (no screen uses it today)
  api/health/route.ts        health check
  api/rooms/route.ts         create a room
  api/rooms/[code]/...       get, delete; join, ask, answer, guess
components/
  Shell.tsx                  logo and top bar
  Round.tsx                  Avatar, Asked, Progress, Pair (A/B cards and reveal), BothTyping, Verdict
  Voiceprint.tsx             the guilloche rosette, with rings and the twin's offset copy
  Share.tsx                  "Send to the group chat": Web Share, or copy the link
  Recorder.tsx               voice note recorder
lib/
  types.ts                   shared contracts (the source of truth for API shapes)
  style.ts                   StyleProfile (22 features) and likeness(), deterministic, max 99
  voiceprint.ts              print features and SVG paths, deterministic
  fallback.ts                offline answers: topicOf() and topic banks for game questions, intent banks for replies
  game.ts                    pure round state machine; pickHumanIndex, positionDeck; MAX_ROUNDS 50
  parse.ts                   WhatsApp export and plain-text parsing; keeps only the chosen sender
  unzip.ts                   reads the .txt inside a WhatsApp .zip
  retrieve.ts                cosine over int8 vectors, lexical fallback
  store.ts                   localStorage (doppel.twin, doppel.rooms, doppel.stats); wipeAll()
  client.ts                  typed fetch wrappers, briefWithMemory(), getDemoTwin() for Alex
  seed.ts                    Alex: DEMO_SAMPLES (200), SOLO_ROUNDS (14), LANDING_ROUND, FRIEND_QUESTIONS (12), SEED_FRIEND Theo
  share.ts                   room code alphabet and share-card text
  __fixtures__/mara-profile.json  StyleProfile of Alex's seed corpus (file name kept from the earlier persona)
  server/ai.ts               Azure AI Foundry calls with timeouts
  server/db.ts               Neon client and schema bootstrap
  server/rooms.ts            room create, ask, answer, guess, delete; the twin's answer
  server/limit.ts            per-IP rate limits and the global daily cap
  server/http.ts             JSON helpers, readJson size cap, ipHash
  server/validate.ts         LIMITS, sanitizeBrief, sanitizeProfile
  server/log.ts              logging that carries only allowed fields
public/img/                  alexdouble, alex, sam, clay-twins, clay-fooled, clay-found (WebP)
design/                      references.md, variants/ (Round 1), round2/ (Voiceprints)
scripts/fixtures.ts          writes lib/__fixtures__/mara-profile.json
```

Left over from the earlier product and no longer imported by any screen: `lib/haunt.ts`, `lib/inbox.ts`, `lib/labels.ts`, and the meter in `lib/replacement.ts` (still referenced by `lib/store.ts`). `lib/organs.ts` survives only as the `pulse()` helper used by `lib/client.ts` and `components/Recorder.tsx`. Do not build new features on them.

## Rules

- `lib/types.ts` is the contract. Change it first, then both sides.
- Anything under `lib/server/` must never be imported from a client component.
- The twin (samples, profile, vectors) lives in the browser. The server gets a `TwinBrief` per request and forgets it, except a room, which stores its brief until it expires (24 h) or the host closes it.
- Every API route returns a usable answer with `mode: "offline"` when the key is missing, the cap is hit or the model times out.
- Tests sit next to the code as `lib/<name>.test.ts` and import with the `.ts` extension, because `npm test` runs Node's strip-types mode with no bundler.

## Kiro files

```
.kiro/
  steering/      product, tech, structure, consent-and-labelling (always)
                 voice-and-tone, design-system (fileMatch on UI files)
                 mara-persona (auto: the Alex demo twin), ship-check (manual, /ship-check)
  specs/         whos-real-game, fallback-question-answers, fallback-concrete-answers;
                 history from the earlier product: organ-*, escalation-and-replacement, consent-and-labelling
  hooks/         v1 hook files: fixtures-and-tests, copy-lint, privacy-audit, ui-check,
                 spec-sync, task-verify, stop-verify, guard-secrets (scripts in hooks/scripts/)
  agents/        doppel-qa (Playwright walk), twin-voice-reviewer
  skills/        likeness-check (ours) and the design and writing skills
  powers/        voice-twin
  settings/mcp.json  playwright and fetch MCP servers
  LOG.md         every kiro-cli run, what it produced and what was changed after
```
