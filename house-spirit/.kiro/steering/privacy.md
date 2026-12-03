---
inclusion: fileMatch
fileMatchPattern: ["app/api/**", "lib/**"]
---

# Privacy rules

The House Spirit sits in someone's kitchen. Trust is the product. These rules are not optional.

## Never store

- The elder's audio, in any form: not in the database, not in blob storage, not in logs, not in `/tmp`.
- Transcripts of what the elder said.
- The spirit's replies or any conversation text.
- Message text or audio inside events. `message_played` carries only the message id.
- IP addresses beyond the in-memory rate limiter window.

## What may be stored

Only these event kinds go into `events`:

| kind | data |
| --- | --- |
| `dose_taken` | `{ medId, slot, date, via: "voice" \| "button" }` |
| `voice` | `{ seconds }` (voiced seconds in one minute, 0 to 60) |
| `chat_turn` | `{ count }` (number of turns, no text) |
| `heartbeat` | `{ mic }` (whether the microphone is available) |
| `alert` | `{ key, type }` |
| `message_played` | `{ messageId }` |
| `knock` | `{ fromName, relation }`. The family typed the name on purpose. The elder said nothing. |
| `knock_answered` | `{ knockId, via: "voice" \| "button" }`. One tap or a keyword match on the device. No words are kept. |
| `ack` | `{ key, by }`. The family pressed "I've checked in" on an alert. `key` is the alert key (for example `help:12`, `missed:3:08:00:2026-12-02`), `by` is the name the family typed on purpose. The elder said nothing. |
| `trick` | `{ verdict: "trick" \| "careful", kind, via: "paste" \| "share" \| "voice" }`. Three enum values. The checked text, the transcript and the matched words are never stored. A `safe` verdict stores nothing. |

If you need a new kind, add it here first and say why it does not reveal what was said.

## Family voice messages (the one stored audio)

- Recorded by a family member on the dashboard, on purpose, to be played to the elder.
- Stored in `messages.audio` (Postgres `bytea`) with `audio_mime`. Reject anything over 400 KB or longer than 30 seconds.
- Served only through `/api/household/[code]/messages/[id]/audio` to the matching household.
- Deleted by the daily cron 7 days after `played_at`. Unplayed clips older than 30 days are also deleted.
- Never sent to a transcription model.

## Audio handling

- Ambient voice detection runs entirely on the device in `lib/vad.ts`. It measures energy from a WebAudio `AnalyserNode` and never creates a buffer that leaves the browser. It posts one number per minute.
- Push-to-talk clips go to `/api/stt` as a request body, are forwarded to Azure for transcription, and the route returns the text to the device. The route must not write the clip or the text anywhere. No `console.log` of the body or the transcript.
- `/api/chat` receives the transcript and recent turns from the device memory, returns a reply, and records at most a `chat_turn` count.
- `/api/tts` receives text and returns audio. Do not cache audio server-side.

## Logging

- Log route name, status, latency, and whether a fallback was used. Do not log request bodies, transcripts, replies, message text, push subscription endpoints, or keys.
- Errors from Azure are logged by status code and error code only.

## Every API route must

1. Validate the household code and return 404 for unknown codes without revealing whether a code exists in other ways.
2. For AI routes: apply the per-IP rate limit and the daily cap before calling Azure.
3. Never return secrets or other households' data.
4. Keep request body size limits small (`/api/stt` 2 MB, voice message upload 400 KB, others 16 KB).

## Retention

- Demo households and all their rows are deleted by the daily cron after 2 days.
- Real households keep events for 30 days; the cron deletes older events.
- Deleting a household removes its meds, events, messages, push subscriptions, and alerts.

## Not a medical device

Every surface that shows medicine data carries a short note: reminders do not replace a carer or medical advice.
