---
inclusion: always
---

# Tech stack and conventions

## Stack

- **Framework:** Next.js 15 App Router, TypeScript in strict mode.
- **Styling:** plain CSS with design tokens as CSS custom properties in `app/globals.css`. No Tailwind, no CSS-in-JS, no UI kit.
- **Database:** Neon Postgres through `@neondatabase/serverless`, provisioned from the Vercel marketplace. Connection string in `DATABASE_URL`.
- **Local fallback:** when `DATABASE_URL` is missing, `lib/store.ts` uses an in-memory store with the same interface, so `npm run dev` works with no setup. The in-memory store is per process and is lost on restart; that is fine for local work.
- **Hosting:** Vercel project `kiroween-house-spirit`. API routes under `app/api/*` run as Vercel serverless functions (Node runtime, not Edge, because `web-push` needs Node crypto).
- **Cron:** one daily Vercel cron hitting `/api/cron/check`, configured in `vercel.json`. The Hobby plan does not allow more frequent crons. Protect it with `CRON_SECRET` (Vercel sends `Authorization: Bearer <CRON_SECRET>`).
- **Push:** `web-push` with VAPID keys in `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. The public key is exposed to the client as `NEXT_PUBLIC_VAPID_PUBLIC_KEY`. Service worker at `public/sw.js`.

## AI models (Azure AI Foundry)

Called only from server routes. The browser never sees the key.

| Use | Model | Route | Fallback |
| --- | --- | --- | --- |
| Chat | gpt-5-mini | `/api/chat` | canned multilingual replies plus keyword dose detection |
| Speech to text | gpt-4o-transcribe-diarize | `/api/stt` | browser SpeechRecognition on the device |
| Text to speech | gpt-4o-mini-tts (speed about 0.9) | `/api/tts` | browser speechSynthesis on the device (rate 0.9) |

- Env vars: `AZURE_AI_ENDPOINT`, `AZURE_AI_KEY`, plus per-model deployment names if they differ. Never log or return them.
- Every AI route checks, in this order: per-IP rate limit (`lib/ratelimit.ts`, in-memory per instance), then the daily hard cap (`ai_usage` table, one row per day). If either fails, return the deterministic fallback with HTTP 200 and `fallback: true`, not an error. The elder should never hear an error.
- Chat requests ask for JSON output `{ "reply": string, "action": "dose_taken" | null }`. Parse defensively; if parsing fails, treat the raw text as `reply` and run keyword dose detection on the user's words.
- Set short timeouts (chat 12 s, TTS 10 s, STT 15 s). On timeout, fall back.

## Data model

```sql
households(id uuid pk, code text unique, elder_name text, family_name text, spirit_name text,
           lang text, tz text, quiet_hours int default 4, wake_hour int default 8,
           sleep_hour int default 21, grace_min int default 60, is_demo bool default false,
           last_seen timestamptz, created_at timestamptz default now())
meds(id uuid pk, household_id uuid fk, name text, dose_label text, times text[], active bool default true)
events(id bigserial pk, household_id uuid fk, kind text, at timestamptz, data jsonb)
messages(id uuid pk, household_id uuid fk, from_name text, relation text, kind text check (kind in ('text','voice')),
         text text, audio bytea, audio_mime text, created_at timestamptz default now(), played_at timestamptz)
push_subs(endpoint text pk, household_id uuid fk, sub jsonb)
alerts_sent(household_id uuid fk, key text, at timestamptz, primary key (household_id, key))
ai_usage(day date pk, count int)
```

- `lang` is one of `en`, `hi`, `es`, `pl`. `spirit_name` defaults to the station's spirit from `lib/spirits.ts` (Hob, Rakhwala, Duende, Domowik).
- `messages.audio` holds family voice messages only, max 400 KB, deleted by the cron 7 days after `played_at`.
- Child tables reference `households(id) on delete cascade`.
- Index `events(household_id, at)` and `messages(household_id, played_at, created_at)`.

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

| Name | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | prod | Neon; missing means in-memory store |
| `AZURE_AI_ENDPOINT`, `AZURE_AI_KEY` | optional | missing means offline fallbacks only |
| `AI_DAILY_CAP` | optional | default 2000 calls per day across all households |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | for push | generate with `npx web-push generate-vapid-keys` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | for push | same value as `VAPID_PUBLIC_KEY` |
| `CRON_SECRET` | prod | checked by `/api/cron/check` |
