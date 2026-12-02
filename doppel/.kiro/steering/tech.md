---
inclusion: always
---

# Tech

## Stack

- Next.js 16 App Router, React 19, TypeScript in strict mode.
- Plain CSS with design tokens in `app/globals.css`. No Tailwind, no CSS-in-JS, no UI kit.
- Neon Postgres through `@neondatabase/serverless`, added from the Vercel marketplace. Only game rooms live there.
- Vercel project `kiroween-doppel`. All model calls run in Vercel serverless functions under `app/api/`.
- No other runtime dependencies without a reason written in the PR or commit message. The likeness score, the profile and the retrieval are hand-written in `lib/` so they stay deterministic and testable.

## Models (Azure AI Foundry, server only)

Deployment name equals model name. Quotas are thousands of tokens per minute for the whole subscription, shared with other projects.

| Organ | Deployment | Used by | Quota | Limits we set |
|---|---|---|---|---|
| MOUTH | gpt-5.4-mini | `app/api/draft`, `app/api/voice`, the twin's game answer | 200k TPM | max 400 output tokens, 12 s timeout |
| MEMORY | text-embedding-3-small | `app/api/embed` | 200k TPM | `dimensions: 256`, max 96 inputs of 600 chars, 10 s timeout |
| EAR | gpt-4o-transcribe-diarize | `app/api/transcribe` | 100k TPM | max 4 MB audio, max 120 s, `chunking_strategy: auto`, 45 s timeout |
| VOICE BOX | gpt-4o-mini-tts | `app/api/speak` | 50k TPM | max 400 chars, stock voice only, 20 s timeout |

The deterministic organs have no model: TONGUE is `lib/style.ts` (profile and likeness), GUT is `lib/parse.ts` (WhatsApp and text parsing), MEMORY's offline half is `lib/retrieve.ts` (cosine over int8, lexical fallback), NERVES is `lib/game.ts` (pure round state machine) with `app/api/rooms/**`, and the offline MOUTH is `lib/fallback.ts`.

Embeddings are 256 dims, quantised to int8 per vector (scale by max abs value) and stored as base64 in `Twin.vectors`. A 2,000 message twin is about 500 KB of vectors.

## Secrets

- Env vars: `AZURE_FOUNDRY_KEY`, `AZURE_FOUNDRY_OPENAI_V1`, `AZURE_FOUNDRY_RESOURCE`, `DATABASE_URL`. They are read only in `lib/server/*`.
- Never prefix a secret with `NEXT_PUBLIC_`. Never import `lib/server/*` from a file with `"use client"`. Every file in `lib/server/` starts with `import "server-only"`.
- Add to Vercel by piping from the env file, never by echoing the value: `vercel env add AZURE_FOUNDRY_KEY production < <(grep ^AZURE_FOUNDRY_KEY= ~/.config/azure-burst/foundry.env | cut -d= -f2-)`.
- `.env.local` is gitignored. Do not print it.

## Offline fallback rule

Every API route returns a usable answer with `mode: "offline"` when any of these is true: the key is missing, the per-IP limit or daily cap is hit, the model times out, or the model returns something unusable. The fallback must be deterministic, so the same input gives the same output and tests can pin it.

| Route | Offline answer |
|---|---|
| `/api/draft` | `lib/fallback.ts` builds 3 drafts from the user's own openers, phrases, laughs and retrieved examples, scored by `likeness()` |
| `/api/embed` | empty `vectors`, and the client switches `lib/retrieve.ts` to lexical overlap |
| `/api/voice` | a 3-line description assembled from the StyleProfile numbers |
| `/api/transcribe` | `TranscribeResponse` with no segments, and the UI offers the bundled sample note's known transcript or typing instead |
| `/api/speak` | HTTP 204, and the client uses `speechSynthesis` with a default system voice |
| twin game answer | `lib/fallback.ts` single draft |

The UI always shows the mode. An offline draft carries the offline MOUTH label from `.kiro/steering/voice-and-tone.md`.

## Rate limits

Implemented in `lib/server/limit.ts` (`CAPS`, `limitModel(req, weight)`, `limitRoomCreate(req)`), keyed by `ipHash(req)` from `lib/server/http.ts`, a SHA-256 of the client IP. The raw IP is never stored.

- Model calls: 20 per IP per minute and 300 per IP per UTC day. Expensive routes pass a higher `weight`.
- Global cap: 6,000 weighted model calls per UTC day across all routes, counted in Neon.
- Room creation: 6 per IP per hour.
- When Neon is unreachable: an in-memory limiter per instance, 10 per minute and 100 per day.
- A limit result of `{ ok: false, reason }` (`ip_minute`, `ip_day`, `global_day`, `rooms_hour`) makes a model route answer offline with status 200, never an error.

Change the numbers only in `CAPS`, then update this section.

## Voice cloning

Refused by design. `app/api/speak` validates `voice` against `STOCK_VOICES` and rejects any other field. The transcription route never stores audio. No code path sends the user's audio to a speech model.

## Neon

- `lib/server/db.ts` creates tables on first use with `CREATE TABLE IF NOT EXISTS`: `rooms`, `rounds`, `usage`.
- Rooms expire 24 hours after creation. Every read filters `expires_at > now()`, and room creation deletes expired rows first.
- Clients poll `GET /api/rooms/[code]` every 1.5 s while the tab is visible, and stop when hidden.

## Commands

- `npm test` runs `node --test --experimental-strip-types lib/*.test.ts`. Tests cover `style.ts`, `parse.ts`, `retrieve.ts`, `fallback.ts`, `game.ts` and `replacement.ts` (the round state machine `waiting`, `guessing`, `revealed`). They need no network.
- `npm run fixtures` regenerates `lib/__fixtures__/mara-profile.json` from the seed corpus in `lib/seed.ts`. Tests compare against it, so a change to `lib/style.ts` shows up as a fixture diff you can read. The `fixtures-and-tests` hook runs both on save.
- `npm run typecheck` runs `tsc --noEmit`.
- `npm run build` builds locally. Prefer Vercel previews, because this Mac overheats. Run at most one local dev server.
- Deploy a preview: `vercel deploy --yes`. Deploy production: `vercel deploy --prod --yes`. The folder is already linked with `vercel link --yes --project kiroween-doppel`.
- The production URL must load without a Vercel login wall.
- Heavy jobs over 3 minutes of CPU, such as rendering the demo video, go through `burst`, never this Mac.
