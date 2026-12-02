---
inclusion: always
---

# Data rules

These are hard rules. A change that breaks one of them is a bug and must not ship. The `privacy-audit` and `copy-lint` hooks in `.kiro/hooks/` check them on save.

The file keeps its old name so the history in KIRO.md, LOG.md and the specs still links here. On 3 Dec 2026 the consent wall, the "drafted with Doppel" label, organ captions and the replacement meter were removed with the rest of the old product. The rules below are what still applies. Rule numbers are new; older specs cite the old numbering.

## Own messages only

1. A twin is built only from messages the player wrote or spoke. There is no consent screen. The build screen says it in one line: "Only messages you wrote."
2. In a WhatsApp export the player picks their own name. `lib/parse.ts` keeps only that sender's lines. Other people's lines are never stored as samples.
3. In a voice note the player picks which speaker is them. Only that speaker's segments become samples with `source: "voice"`.
4. When the host plays as Alex, their typed answers are never saved as samples.

## The twin is always revealed

5. In every round, after the guess, the reveal says which answer was the twin. The twin is never presented as human after the reveal.
6. The twin never sees the host's answer. It gets only its length.

## Where data lives

7. The twin (samples, profile, vectors) lives in the browser's localStorage under `doppel.*` keys. The server gets a `TwinBrief` per request and forgets it when the response is sent.
8. The only stored copy is a room. It keeps a short brief (style numbers and about 20 messages), the questions and the answers until `expires_at`, 24 hours after creation, or until the host closes it. Every room query filters `expires_at > now()`, and room creation deletes expired rows first.
9. Audio sent to `/api/transcribe` is never written to disk, Blob storage or Postgres.
10. `hostToken` is stored only as a SHA-256 hash. IPs are stored only as a salted SHA-256 hash, for rate limiting.

## Delete

11. "Delete everything" on Your data (`app/(app)/settings`) runs `wipeAll()` in `lib/store.ts`. It calls `DELETE /api/rooms/[code]` with the host token for every room this browser hosts, then removes every `doppel.*` localStorage key and clears sessionStorage. Your data is linked from the landing footer and from Your twin.

## No voice cloning

12. `/api/speak` accepts exactly `{ text, voice }` with `voice` in `STOCK_VOICES` from `lib/types.ts`. No route accepts reference audio or anything that conditions speech on the player's voice.

## Server logging

Never log, even in errors: message text, questions, answers, transcripts, any part of a `TwinBrief`, raw IPs, `hostToken`, API keys, request headers, or a model's response body. When a model call fails, log the error kind and HTTP status only. Use `lib/server/log.ts`. Set `Cache-Control: no-store` on every response that carries user text. Do not send a user identifier to the model provider.

## Works with no model

13. When the key is missing, a limit trips or a model times out, every feature falls back to a deterministic offline path (`.kiro/steering/tech.md`). The game keeps working and the screen does not announce it.
