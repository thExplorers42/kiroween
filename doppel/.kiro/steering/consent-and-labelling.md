---
inclusion: always
---

# Consent and labelling

These are hard rules. A change that breaks one of them is a bug, and the build must not ship with it. The `privacy-audit` and `copy-lint` hooks in `.kiro/hooks/` check them on every save.

## Consent

1. Own writing only. Doppel ingests text and voice that the user wrote or spoke. It never builds a twin of someone else on purpose.
2. Consent before ingest. `app/consent/page.tsx` gates `app/feed/page.tsx`. The user ticks three boxes: these are my own messages, my twin lives in this browser, outputs I share are labelled. Consent is stored as `doppel.consent.v1` with a timestamp in localStorage. No sample is saved before it exists.
3. In a WhatsApp export the user picks their own sender name. `lib/parse.ts` keeps only that sender's lines and uses the line before each one as `context`. Other people's lines are never stored as samples.
4. In a voice note the user picks which diarized speaker is them. Only that speaker's segments become samples with `source: "voice"`.

## Labelling

5. Every model or algorithm output shows the organ that made it, as listed in `.kiro/steering/voice-and-tone.md`. When `mode` is `"offline"` the offline label shows instead.
6. Copy to clipboard appends a new line and "drafted with Doppel". The button says so before you tap it.
7. Read-aloud is announced as a stock voice that is not yours, before and while it plays.
8. In Who's real? the reveal says which answer was the twin. The twin is never presented as human after the reveal. The room page footer says the twin's answers are machine-made.
9. The replacement meter is a story the app tells about the user's own usage. It is computed in the browser from local counters and never leaves the device. Delete everything resets it to zero.

## Delete and retention

10. One-tap delete of everything. `wipeAll()` in `lib/store.ts` removes every `doppel.*` key in localStorage and calls `DELETE /api/rooms/[code]` with the host token for every room this browser hosts. The delete control is reachable from every screen in at most two taps. After it runs, the app returns to the landing page with nothing left.
11. The twin lives in the browser. Samples, profile and vectors stay in localStorage. The server gets a `TwinBrief` per request and forgets it when the response is sent.
12. The only stored copy is a game room. A room keeps its brief, questions and answers until `expires_at`, 24 hours after creation, or until the host deletes it. Every room query filters `expires_at > now()`, and room creation deletes expired rows first.
13. Audio sent to `/api/transcribe` is never written to disk, Blob storage or Postgres.
14. `hostToken` is stored only as a SHA-256 hash. IPs are stored only as a SHA-256 hash with a daily salt, for rate limiting, for one day.

## No voice cloning

15. `/api/speak` accepts exactly `{ text, voice }` with `voice` in `STOCK_VOICES` from `lib/types.ts`. Any other key returns 400. No route accepts reference audio, a custom voice id, or anything that conditions speech on the user's voice. No code path sends the user's audio to a speech synthesis model.

## Server logging

Allowed in logs: route name, `mode`, status code, latency in ms, offline reason (`no_key`, `rate_limited`, `daily_cap`, `timeout`, `bad_output`), counts, room code.

Never log, even in errors: message text, incoming messages, drafts, questions, answers, transcripts, voice notes, voice descriptions, any part of a `TwinBrief`, raw IPs, `hostToken`, API keys, request headers, or a model's raw response body. When a model call fails, log `err.name` and the HTTP status only, because SDK error messages can echo the prompt. Set `Cache-Control: no-store` on every response that carries user text. Do not send a user identifier to the model provider.

## Works with no model

16. Per-IP rate limits and a global daily cap protect the budget, as set in `.kiro/steering/tech.md`. When either trips, or the key is missing, or a model times out, every feature falls back to a deterministic offline path and the UI says so.
