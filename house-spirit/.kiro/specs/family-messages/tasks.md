# Implementation Plan: family messages

## Overview

Reconciled against the built code. A task is ticked only when its code exists and the behaviour is either covered by a test or was clearly built (read in code). Only the relation strings have an automated test today, so most ticks mean "built, untested"; the testing tasks at the end are open.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["11", "12", "13", "14", "15", "16", "17", "18"] },
    { "id": 1, "tasks": ["19", "20"] },
    { "id": 2, "tasks": ["10"] }
  ]
}
```

Tasks 1 to 9 are done and are not scheduled. Task 20 depends on 15; tasks 19 and 10 are best run after the fixes in wave 0.

## Tasks

- [x] 1. Add `messages` table and store methods
  - Columns `from_name`, `relation`, `text`, `audio bytea`, `audio_mime`, `duration_sec`, `created_at`, `played_at`; index `messages_house`; cascade on household delete; Neon and memory implementations in `lib/store.ts`.
  - `addMessage`, `listMessages` (metadata only, `audio is not null as has_audio`), `getMessageAudio`, `markMessagePlayed` (only when `played_at` is null).
  - _Requirements: 1.1, 2.5, 4.7, 6.3, 6.7_

- [x] 2. Messages API
  - `GET /messages` lists up to 30; `POST` JSON text and multipart voice with 400 KB (413) and mime (415) checks and 20 per hour per IP (429); `POST /messages/[id]/played` writes `message_played` with `{ messageId }` only, once per message.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 2.5, 2.6, 2.7, 2.11, 4.6, 4.7_

- [x] 3. Audio route
  - `GET /api/household/[code]/messages/[id]/audio` returns the stored mime; household must match, else 404.
  - _Requirements: 4.3, 6.4_

- [x] 4. Relation and playback strings in `lib/i18n.ts`
  - `relation` map (8 relations, with possessive), `messageIntro`, `messageIntroNoName`, `messagesWaiting`, `noMessages`, `messagesDone` in en, hi, es, pl. Covered by `tests/i18n.test.ts` ("relation maps cover all 8 relations", key parity, function strings).
  - _Requirements: 3.6, 4.2, 4.8, 4.9_

- [x] 5. Dashboard composer
  - `components/family/LeaveMessage.tsx` and `VoiceRecorder.tsx`: relation select, name (remembered in localStorage), 500-char text with counter, 30 s countdown, preview, record again, remove, 48 kbps MediaRecorder, unsupported and denied notes, sent confirmation. One form for text, voice or both (no tabs).
  - _Requirements: 1.7, 2.1, 2.2, 2.3, 2.4, 2.8, 2.9, 2.10, 5.5_

- [x] 6. Device message light
  - `Machine.tsx` message button with LED and count; LCD "MSG n"; 20 s poll while visible; greeting appends `messagesWaiting(n)`; LED blink in `full`, steady in `calm` and `off`; reduced motion and more contrast default the tier to `off` in `app/layout.tsx`.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.8_

- [x] 7. Device playback queue
  - `playMessages` in `Device.tsx`: oldest first; spirit intro with relation and name; audio via `playUrl` or text via `say` with caption; POST played after each full play; stop on second press; `noMessages` and `messagesDone` lines; `play_messages` chat action; counter muted while speaking.
  - _Requirements: 1.5, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.8, 4.9, 4.10, 4.11, 4.13_

- [x] 8. Dashboard message list
  - `MessageItem` in `LeaveMessage.tsx`: latest 20 newest first, sender, relative time, audio player, "Waiting on the machine" or "Played {time}" in the household timezone; status hero sentence about the red light; diorama LED driven by `unplayed`.
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.7_

- [x] 9. Retention in the daily cron (partial)
  - `PgStore.cleanup()` nulls `audio` 7 days after `played_at`; demo households are deleted after 2 days and cascade to messages. The unplayed-30-day deletion and the memory store are separate open tasks below.
  - _Requirements: 6.1, 6.3, 6.6_

- [ ] 10. Walkthrough on a demo household (not built: no Playwright walk of the message flow is recorded in the repo)
  - Type a message on the dashboard, see the device light, press it, see "Played" on the dashboard.
  - _Requirements: 3.1, 4.1, 4.6, 5.2, 5.3, 5.5_

- [ ] 11. Serve family audio with `Cache-Control: private, no-store` (not built: the route sends `private, max-age=3600`)
  - Change the header in `app/api/household/[code]/messages/[id]/audio/route.ts`.
  - _Requirements: 6.5_

- [ ] 12. Announce a new message once while the device is idle (not built: the spirit only mentions waiting messages in the wake greeting)
  - Compare unplayed ids between polls in `Device.tsx`; say `messagesWaiting` once per new id when idle and awake.
  - _Requirements: 3.7_

- [ ] 13. Keep a message unplayed when its audio fails (not built: `playMessages` ignores the result of `playUrl` and marks the message played anyway)
  - Check the boolean from `playUrl`; on false, skip the played POST, say a short try-later line, and keep the queue going.
  - _Requirements: 4.12_

- [ ] 14. Push receipt "Your message was played" (not built: `lib/push.ts` has no message receipt)
  - Add `notifyMessagePlayed` using `claimAlert` key `message_played:<id>`; call it from the played route only when `markMessagePlayed` returned true.
  - _Requirements: 5.6_

- [ ] 15. Delete unplayed messages older than 30 days and make the memory store clean up (not built: `cleanup()` never deletes unplayed rows; `MemoryStore.cleanup()` returns zeros)
  - Add the delete to the Neon query and implement audio clearing and the 30-day delete in the memory store, taking `now` as a parameter so it can be tested.
  - _Requirements: 6.1, 6.2_

- [ ] 16. Validation per the first draft (not built: no name requirement, no URL rejection, relation fallback is silent, limit is 500 not 280)
  - Decide whether to keep the built limits. If not, add guard functions in `Messages_API` and return 400 with a plain explanation. Update requirement 1 either way.
  - _Requirements: 1.2, 1.3, 1.4_

- [ ] 17. Replay the latest played message when nothing is unplayed (not built: the spirit says there are no new messages)
  - Optional. Only add if the requirement is restored; otherwise delete this task.
  - _Requirements: 4.9_

- [ ] 18. Reject a non-numeric message id in the played and audio routes (not built: `Number(p.id)` becomes NaN and reaches the store)
  - Return 404 for ids that are not positive integers.
  - _Requirements: 4.6, 6.4_

- [ ] 19. Route and store tests (not built: no tests for messages exist besides the i18n relation map)
  - `node:test` in `tests/messages-routes.test.ts` using the memory store and `tests/route-hooks.mjs`: 201 for text; 400 for empty; text and name trimmed; unknown relation becomes `family`; 413 above 409,600 bytes; 415 for an unsupported type; 429 after 20 posts; `listMessages` has no audio bytes; played route is idempotent and writes one `message_played` event with only `messageId`; audio route 404 for another household; audio cache header.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 2.5, 2.6, 2.7, 4.6, 4.7, 6.4, 6.5, 6.7_

- [ ] 20. Retention test (not built: depends on task 15)
  - Memory store with a fixed `now`: audio cleared 7 days after played, unplayed deleted after 30 days, played text kept.
  - _Requirements: 6.1, 6.2_

## Notes

- Ticks mean the code exists and was read. Only task 4 has an automated test today.
- Task 16 and task 17 are decisions: either build them or edit requirements 1 and 4 to match the code, then delete the task.
- The first draft referred to `createText`, `createVoice` and PATCH played; the shipped names are `addMessage` and `POST /messages/[id]/played`.
