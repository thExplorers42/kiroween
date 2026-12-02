---
inclusion: always
---

# Tech

## Stack

- Next.js 16 App Router, React 19, TypeScript in strict mode.
- Plain CSS with design tokens in `app/globals.css` and CSS modules per screen. No Tailwind, no CSS-in-JS, no UI kit.
- Neon Postgres through `@neondatabase/serverless`, added from the Vercel marketplace. Only rooms and rate-limit counters live there.
- Vercel project `kiroween-doppel`, live at https://kiroween-doppel.vercel.app. All model calls run in serverless functions under `app/api/`.
- No other runtime dependencies without a reason written in the commit message. The style profile, likeness score, voiceprint, retrieval and fallback are hand-written in `lib/` so they stay deterministic and testable.

## Models (Azure AI Foundry, server only)

Deployment name equals model name. Quotas are shared with other projects. Model names never appear on user screens.

| Deployment | Used by | Limits we set |
|---|---|---|
| gpt-5.4-mini | `app/api/draft` (the twin's answer, `kind: "answer"`), the room's twin answer in `lib/server/rooms.ts`, `app/api/voice` | max 400 output tokens, 12 s timeout |
| text-embedding-3-small | `app/api/embed` | `dimensions: 256`, max 96 inputs of 600 chars, 10 s timeout |
| gpt-4o-transcribe-diarize | `app/api/transcribe` | max 4 MB audio, max 120 s, 45 s timeout |
| gpt-4o-mini-tts | `app/api/speak` (no screen uses it today) | max 400 chars, stock voice only, 20 s timeout |

Embeddings are quantised to int8 per vector and stored as base64 in `Twin.vectors` in the browser. Only the newest 800 samples are embedded.

## The twin's answer

- The twin gets the host's style profile, the past messages closest to the question (`briefWithMemory`, about 20), and the length of the host's answer. Never the host's answer itself.
- If the model hedges ("idk", "hard one"), the server asks again with a "commit to one concrete answer" steer. If the answer equals the human's, it falls back to `fallbackDrafts`.
- The human answer's slot is chosen by `pickHumanIndex` with the room's earlier slots, so the same slot never comes up three times running. Solo play uses `positionDeck` for all five rounds, which also uses both slots.

## Offline fallback rule

Every API route returns a usable answer with `mode: "offline"` when the key is missing, the per-IP limit or daily cap is hit, the model times out, or the model returns something unusable. The fallback is deterministic: the same input gives the same output, and tests pin it.

| Route | Offline answer |
|---|---|
| `/api/draft`, room twin answer | `lib/fallback.ts`. With `kind: "answer"` every question is open: reuse a closely matching own message first, else `topicOf()` picks a topic bank (food, films, music, places, plans, habits, sleep, work, gifts, opinions, names, skills, ratings, laugh, cry and more, plus a catch-all that still commits). The answer is restyled to the person's casing, punctuation, laughs, shorthand, emoji and length. |
| `/api/embed` | empty `vectors`; `lib/retrieve.ts` switches to lexical overlap |
| `/api/voice` | a description built from the StyleProfile numbers |
| `/api/transcribe` | no segments; the build screen asks the player to try again or paste text |
| `/api/speak` | HTTP 204 |

The UI never names the mode. The game just keeps working.

## Secrets

- Env vars: `AZURE_FOUNDRY_KEY`, `AZURE_FOUNDRY_RESOURCE`, `DATABASE_URL`. They are read only in `lib/server/*`.
- Never prefix a secret with `NEXT_PUBLIC_`. Never import `lib/server/*` from a file with `"use client"`. Every file in `lib/server/` starts with `import "server-only"`.
- Add to Vercel by piping from the env file, never by echoing the value: `vercel env add AZURE_FOUNDRY_KEY production < <(grep ^AZURE_FOUNDRY_KEY= ~/.config/azure-burst/foundry.env | cut -d= -f2-)`.
- `.env.local` is gitignored. Do not print it.

## Rate limits

In `lib/server/limit.ts` (`CAPS`, `limitModel(req, weight)`, `limitRoomCreate(req)`), keyed by `ipHash(req)`, a salted SHA-256 of the client IP. The raw IP is never stored.

- Model calls: 20 per IP per minute and 300 per IP per day. Expensive routes pass a higher `weight`.
- Global cap: 6,000 weighted model calls per UTC day.
- Room creation: 6 per IP per hour.
- When Neon is unreachable: an in-memory limiter per instance, 10 per minute and 100 per day.
- A failed limit makes a model route answer offline with status 200, never an error.

Change the numbers only in `CAPS`, then update this section.

## Rooms in Neon

- `lib/server/db.ts` creates tables on first use with `CREATE TABLE IF NOT EXISTS`: `rooms`, `rounds`, `hits`.
- Rooms expire 24 hours after creation. Every read filters `expires_at > now()`, and room creation deletes expired rows first. The host can close a room at once.
- `hostToken` is stored only as a SHA-256 hash.
- Clients poll `GET /api/rooms/[code]` every 1.5 s while the tab is visible.
- A room holds at most 50 rounds (`MAX_ROUNDS`).

## Server logging

Allowed: route name, mode, status code, latency, offline reason, counts, room code. Never: message text, questions, answers, transcripts, any part of a `TwinBrief`, raw IPs, `hostToken`, keys, request headers, or a model's response body. Use `lib/server/log.ts`. Set `Cache-Control: no-store` on every response that carries user text.

## Commands

- `npm test` runs `node --test --experimental-strip-types lib/*.test.ts`. 80 tests, no network. They cover the pure modules in `lib/`, including the fallback topic banks, the game state machine and slot streaks, the voiceprint, and the style fixture.
- `npm run fixtures` regenerates `lib/__fixtures__/mara-profile.json` from Alex's corpus in `lib/seed.ts`. A change to `lib/style.ts` shows up as a fixture diff. The `fixtures-and-tests` hook runs both on save.
- `npm run typecheck` runs `tsc --noEmit`.
- `npm run build` builds locally. Prefer Vercel previews, because this Mac overheats. Run at most one local dev server.
- Deploy a preview: `vercel deploy --yes`. Production: `vercel deploy --prod --yes`. The shared Vercel quota is tight, so deploy only verified builds.
- The production URL must load without a Vercel login wall.
- Heavy jobs over 3 minutes of CPU, such as rendering the demo video, go through `burst`, never this Mac.
