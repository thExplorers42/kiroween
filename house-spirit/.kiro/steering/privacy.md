---
inclusion: fileMatch
fileMatchPattern: ["app/api/**", "lib/**"]
---

# Privacy rules

The House Spirit lives on an older person's own phone. Trust is the product. These rules are not optional.

## Never store

- Her audio, in any form: not in the database, not in blob storage, not in logs, not in `/tmp`.
- Transcripts of what she said.
- The spirit's replies or any conversation text.
- The text of a message she asked the spirit to check ("Is this a trick?"), or any words matched in it.
- Message text or audio inside events. `message_played` carries only the message id.
- IP addresses beyond the in-memory rate limiter window.

## What may be stored

Only these event kinds go into `events`. They match `EventKind` in `lib/types.ts`.

| kind | data |
| --- | --- |
| `dose_taken` | `{ medId, slot, date, via: "voice" \| "button" }` |
| `snooze` | `{ medId, slot, date }`. She tapped "Later" on a medicine card. |
| `voice` | `{ seconds, simulated? }`. Seconds of voice on her phone in one minute, 0 to 60. Only a number, never audio. `simulated` is set by the demo controls. |
| `chat` | `{ seconds, turns }`. A rough length and a turn count. No text. |
| `heartbeat` | `{ simulated? }`. Her phone is open. |
| `wake` | `{}`. She started the spirit. |
| `help` | `{ via: "voice" \| "button" }`. A red-flag phrase or the help button. The words are not kept. |
| `alert` | `{ key, reason, title }`. Written when an alert is sent to the family. |
| `message_played` | `{ messageId }` |
| `knock` | `{ fromName, relation }`. The family typed the name on purpose. She said nothing. |
| `knock_answered` | `{ knockId, via: "voice" \| "button" }`. One tap or a keyword match. No words are kept. |
| `ack` | `{ key, by }`. The family pressed "I've checked" on an alert. `by` is the name the family typed on purpose. |
| `trick` | `{ verdict: "trick" \| "careful" \| "safe", kind, via: "paste" \| "share" \| "voice" \| "type", label, source: "rules" \| "ai" }`. Stored for every check. `kind` and `label` come from a fixed list. The checked text, the transcript and the matched words are never stored. |
| `opened` | `{ what: "call" \| "music" \| "directions", label }`. Her phone opened the dialer, music or maps after her yes. `label` is the name of the person or place the family saved, at most 60 characters. |
| `task` | `{ type: "remind" \| "call_me", fromName }`. The family asked for a reminder or a call. |
| `task_done` | `{ taskId, how }`. Her phone answered the task. `how` is a short fixed word. |
| `reminders` | `{ state: "on" \| "off" \| "denied" \| "unsupported" }`. Her phone's reminder setting. |

If you need a new kind, add it here first and say why it does not reveal what was said.

## What the family writes (Household.memory)

- `Household.memory` holds people (name, relation, phone), places (name, address) and short notes. It is written only by the family, on the dashboard, on purpose.
- The spirit may use it to answer ("Call Priya", "Take me to the clinic"). It is never learned from what she says, and nothing she says is added to it.
- Phone numbers and addresses are shown only to the matching household and are never put in events, logs or push text.

## Family voice messages (the one stored audio)

- Recorded by a family member on the dashboard, on purpose, as a treat for her.
- Stored in `messages.audio` (Postgres `bytea`) with `audio_mime`. Reject anything over 400 KB or longer than 30 seconds.
- Served only through `/api/household/[code]/messages/[id]/audio` to the matching household.
- Deleted by the daily cron 7 days after `played_at`. Unplayed clips older than 30 days are also deleted.
- Never sent to a transcription model.

## Audio and text handling

- Voice detection runs on her phone. It measures energy locally and posts one number per minute. No buffer leaves the browser.
- Push-to-talk clips go to `/api/stt` as a request body, are forwarded to Azure for transcription, and the route returns the text to her phone. The route must not write the clip or the text anywhere.
- `/api/chat` and `/api/trick` receive text, use it for that request, and drop it. They record only the events above.
- `/api/tts` receives text and returns audio. Do not cache audio server-side.
- A model second opinion on a checked message may only make the verdict stricter. The text is not kept by us.

## Logging

- Log route name, status, latency, and whether a fallback was used. Do not log request bodies, transcripts, replies, checked messages, message text, phone numbers, addresses, push endpoints, or keys.
- Errors from Azure are logged by status code and error code only.

## Every API route must

1. Validate the household code and return 404 for unknown codes without revealing whether a code exists in other ways.
2. For AI routes: apply the per-IP rate limit and the daily cap before calling Azure, and return a deterministic fallback.
3. Never return secrets or other households' data. Her phone's view (`forDevice`) must not include the family code.
4. Keep request body size limits small (`/api/stt` 2 MB, voice message upload 400 KB, others 16 KB).
5. Never call, open or send anything for her without her yes. Store only that it was opened (`opened`).

## Retention

- Demo households and all their rows are deleted by the daily cron after 2 days.
- Real households keep events for as long as the code in `lib/store.ts` `cleanup` says; keep this line and that code in step.
- Deleting a household removes its meds, events, messages, push subscriptions and alerts.

## Not a medical device

Every surface that shows medicine data carries a short note: reminders do not replace a carer or medical advice.
