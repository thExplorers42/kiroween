---
inclusion: always
---

# Tech stack and conventions

## Stack

- **Framework:** Next.js 15 App Router, TypeScript in strict mode.
- **Styling:** plain CSS with design tokens as CSS custom properties in `app/globals.css`. No Tailwind, no CSS-in-JS, no UI kit.
- **Database:** Neon Postgres through `@neondatabase/serverless`, provisioned from the Vercel marketplace. Connection string in `DATABASE_URL`.
- **Local fallback:** when `DATABASE_URL` is missing, `lib/store.ts` uses an in-memory store with the same interface, so `npm run dev` works with no setup. The in-memory store is per process and is lost on restart; that is fine for local work.
- **Pages:** `/`, `/setup`, `/pair`, `/home/[code]`, `/family/[code]`, `/demo`, `/share`. Her phone and the family view are one installable web app; there is no kitchen tablet.
- **Languages:** three only: en, hi, es.
- **Pure modules:** `lib/status.ts`, `lib/guard.ts`, `lib/intent.ts`, `lib/brief.ts`, `lib/day.ts`, `lib/memory.ts`. No I/O, tested with node:test.
- **Hosting:** Vercel project `kiroween-house-spirit`. API routes under `app/api/*` run as Vercel serverless functions (Node runtime, not Edge, because `web-push` needs Node crypto).
- **Cron:** one daily Vercel cron hitting `/api/cron/check`, configured in `vercel.json`. The Hobby plan does not allow more frequent crons. Protect it with `CRON_SECRET` (Vercel sends `Authorization: Bearer <CRON_SECRET>`).
- **Push:** `web-push` with VAPID keys: the public key is `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (also sent to the client), the private key `VAPID_PRIVATE_KEY`. Service worker at `public/sw.js`.

## AI models (Azure AI Foundry)

Called only from server routes. The browser never sees the key.

| Use | Model | Route | Fallback |
| --- | --- | --- | --- |
| Chat | gpt-5-mini | `/api/chat` | canned multilingual replies plus keyword dose detection |
| Speech to text | gpt-4o-transcribe-diarize | `/api/stt` | browser SpeechRecognition on the device |
| Text to speech | gpt-4o-mini-tts (speed about 0.9) | `/api/tts` | browser speechSynthesis on the device (rate 0.9) |

- Env vars: `AZURE_FOUNDRY_KEY`, `AZURE_FOUNDRY_OPENAI_V1` (the OpenAI-compatible v1 base URL) and `AZURE_FOUNDRY_RESOURCE` (for the transcription deployment URL). Never log or return them. Calls live in `lib/ai.ts`.
- Every AI route checks, in this order: per-IP rate limit (`lib/ratelimit.ts`, in-memory per instance), then the daily hard cap (`ai_usage` table, one row per day). If either fails, return the deterministic fallback with HTTP 200 and `fallback: true`, not an error. The elder should never hear an error.
- Chat requests ask for JSON output `{ "reply": string, "action": "dose_taken" | null }`. Parse defensively; if parsing fails, treat the raw text as `reply` and run keyword dose detection on the user's words.
- Set short timeouts (chat 12 s, TTS 10 s, STT 15 s). On timeout, fall back.

## Data model

The schema is created on first use by `lib/store.ts` (the `SCHEMA` array) and mirrored by the in-memory store. Ids are text household codes (8 characters), not uuids. The live types are the source of truth:

#[[file:lib/types.ts]]

- Tables: `households` (incl. `grace_min`, `knock_timeout_min`, `clock_offset_min` for demo time travel, `is_demo`), `meds`, `events` (kinds: dose_taken, voice, chat, heartbeat, wake, help, knock, knock_answered, alert, message_played), `messages` (family text and voice clips, `audio bytea`), `push_subs`, `alerts_sent`, `ai_usage`.
- `messages.audio` holds family voice messages only, max 400 KB, cleared by the cron 7 days after `played_at`.
- Child tables reference `households(id) on delete cascade`.

## Code conventions

- Keep pure logic in `lib/` with no I/O so it can be unit tested. `lib/status.ts` takes plain data plus a `now` argument and returns results; it never reads the clock or the database itself.
- All time logic uses the household timezone (`households.tz`, an IANA name). Use `Intl.DateTimeFormat` with `timeZone` to get local hour and date. Do not add a date library unless a real need appears.
- Dose slots are `"HH:MM"` strings in household local time.
- API routes validate input by hand with small guard functions; return `400` with `{ error }` on bad input. Do not add zod unless validation grows large.
- Household codes are 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0, O, 1, I, L). Display as `XXXX-XXXX`; accept input with or without the dash, any case.
- Client components are marked `"use client"` and kept at the leaves. Pages fetch initial state on the server where it is simple to do so.
- No new runtime dependencies without a reason written in the PR or commit. Current expected deps: `next`, `react`, `react-dom`, `@neondatabase/serverless`, `web-push`, `qrcode`.

## Testing

- Unit tests use `node:test` and `node:assert` in `tests/*.test.ts`, run with `npm test` (Node's built-in test runner with TypeScript stripping or `tsx`).
- `lib/status.ts` must have tests for: dose taken, due, missed at exactly 60 minutes, not missed at 59, quiet alert inside and outside waking hours, device offline at 10 minutes, timezone date boundaries.
- Before deploy: `npm run build` and `npm test` must pass.
- End to end checks are done by walking the deployed app with the Playwright MCP server (see `.kiro/settings/mcp.json`).

## Environment variables

All optional locally; the live list with comments is:

#[[file:.env.example]]
