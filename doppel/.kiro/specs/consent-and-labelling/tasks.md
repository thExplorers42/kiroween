# Implementation Plan

## Overview

Most of the consent, delete, limit and offline code already exists. Tasks marked "Check" confirm that code against the requirements and add the missing tests. Tasks marked "Fix OI-n" close the open issues at the end of `requirements.md` and `design.md`, one task per issue. Types change first, as `lib/types.ts` is the contract. Every checkbox starts unchecked.

## Tasks

- [ ] 1. Shared label source (Fix OI-1)
  - [ ] 1.1 Add `Mode`, `Twin.voiceNotesMode` and `RoundPublic.twinMode` to `lib/types.ts`
    - _Requirements: 3.1, 4.4, 4.10_
  - [x] 1.2 Write `lib/labels.ts` with `organLabel(organ, mode)`, `COPY_LINE` and `withCopyLine()`, importing types only, and `lib/labels.test.ts` covering every organ and mode pair, sentence case, and the last line of `withCopyLine` over generated text
    - _Requirements: 3.1, 3.2, 3.3, 3.5_
  - [x] 1.3 Write `components/OrganLabel.tsx` that renders `organLabel()` in a `.label` span
    - _Requirements: 3.2_
  - [ ] 1.4 Replace every hand-written label with `OrganLabel`, and add the missing ones
    - Status: done for three places: draft copy line, twin and sitter stamps in `components/Guess.tsx` (via `twinStamp` and `sitterStamp`), and the room footer, which now says the twin's answers are machine-made. Still open: draft caption and memory list with `OrganLabel`, `Meter` organ prop, inbox, anatomy, feed, `copy-lint.sh` grep
    - Draft_Screen drafts (MOUTH) and memory list (MEMORY), with `briefWithMemoryMode` and `DraftResult.memoryMode` in `lib/client.ts`
    - `components/Meter.tsx` optional `organ` prop (TONGUE) used by the Draft and Inbox screens
    - Inbox_Screen twin reply (MOUTH) and "sent by your twin" text kept
    - Anatomy_Screen voice description with `twin.voiceNotesMode`, and the Feed_Screen storing `voiceNotesMode` from `VoiceResponse.mode`
    - Feed_Screen speaker list (EAR) with the existing "stored transcript" tag, and parsed chat summary (GUT)
    - Add a grep for `MOUTH gpt-5.4-mini`, `stand-in built` and `drafted with my` to `.kiro/hooks/scripts/copy-lint.sh`
    - _Requirements: 3.4, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.11_
  - [ ] 1.5 Check the organ list and the offline marks
    - `ORGANS` in `lib/organs.ts` holds the seven ids and the landing page and `OrganStrip` use it
    - `using()` marks an organ offline when the response has `mode: "offline"`, and `draft()` and `describeVoice()` call `pulse(id, ms, true)` on browser fallback
    - _Requirements: 3.6, 3.7, 3.8_

- [ ] 2. Reveal names the real author of the twin answer (Fix OI-2)
  - [ ] 2.1 Add `twin_mode text` to the `DDL` array in `lib/server/db.ts` with `ALTER TABLE rounds ADD COLUMN IF NOT EXISTS twin_mode text`
    - _Requirements: 4.10_
  - [ ] 2.2 Make `twinAnswerFor` in `lib/server/rooms.ts` return `{ text, mode }`, write `twin_mode` in `answerRound`, and read it in `toRound`
    - _Requirements: 4.8, 4.10_
  - [ ] 2.3 Add `twinMode` to `RoundState` in `lib/game.ts` and copy it to `RoundPublic` only when the round is revealed, then extend `lib/game.test.ts`
    - _Requirements: 4.8, 4.10_
  - [ ] 2.4 Replace the `twinBy` prop of `components/Guess.tsx` with `twinMode`, show "TWIN · machine-made" when it is unset, and pass `d.mode` from the Solo_Game and the Room_Page
    - Status 2 Dec: the stamp now reads "the double" and names a model only when `twinBy` is passed, so it no longer claims gpt-5.4-mini for offline answers. `twinMode` is not added yet
    - _Requirements: 4.8_
  - [ ] 2.5 Confirm the Room_Page footer sentence is shown in the host and friend views
    - _Requirements: 4.9_

- [ ] 3. Copy line (Fix OI-3)
  - [x] 3.1 In `app/(app)/draft/page.tsx` remove `LABEL`, `labelOn` and the checkbox row, and copy with `withCopyLine(texts[i])` so edited text is used
    - _Requirements: 5.1, 5.3, 5.4_
  - [x] 3.2 Put "adds drafted with Doppel" and a matching `aria-label` on the Copy button
    - _Requirements: 5.2_
  - [ ] 3.3 Keep the blocked-clipboard notice and the `draftsCopied` update for non-demo twins, and check both in the QA walk
    - _Requirements: 5.5, 5.6_

- [ ] 4. Stock voice and no stored audio (Fix OI-7, Fix OI-8)
  - [ ] 4.1 Fix OI-7: in `app/api/speak/route.ts` reject keys other than `text` and `voice` with 400 `field_unexpected`, and add an example test for an extra key, a bad voice and a valid body
    - Status: route rejects keys other than `text` and `voice` with 400 `field_unexpected`. The example test is not written, because the route imports `lib/server/*`
    - _Requirements: 6.1, 6.2, 6.3_
  - [ ] 4.2 Fix OI-8: show `OrganLabel organ="voicebox"` next to "Read aloud" and as a `role="status"` inside the draft card while it plays
    - _Requirements: 6.6_
  - [ ] 4.3 Check that no route accepts reference audio and that audio responses carry `x-doppel-label` and `cache-control: no-store`
    - _Requirements: 6.4, 6.5_
  - [ ] 4.4 Check that a non-OK speak response shows "The voice box is offline right now. The drafts still work."
    - _Requirements: 6.7_
  - [ ] 4.5 Add example tests for the Transcribe_Route: 413 over 8 MB, 415 for an unknown MIME type, and no file write in the route
    - _Requirements: 6.8, 6.9, 6.10_

- [ ] 5. Delete everything (Fix OI-9, Fix OI-10)
  - [ ] 5.1 Check the Settings_Screen list and delete control, the Shell twin chip link and the landing "Privacy and delete" link
    - _Requirements: 7.1, 7.2, 7.3_
  - [ ] 5.2 Fix OI-9: add a "Privacy and delete" link to `/settings` in `app/consent/page.tsx`, `app/error.tsx` and `app/not-found.tsx`
    - _Requirements: 7.4_
  - [x] 5.3 Change `wipeAll()` in `lib/store.ts` to return `{ roomsDeleted, roomsFailed }`, add `.ts` extensions to its imports, and write `lib/store.test.ts` with a fake `localStorage`, `sessionStorage` and `fetch`
    - One DELETE per hosted room with the host token, 404 counted as deleted, a thrown fetch counted as failed
    - No `doppel.` key left for any stored key set, subscribers notified, consent, twin, rooms and stats keys gone
    - _Requirements: 7.5, 7.6, 7.7, 7.8, 7.9, 7.14_
  - [x] 5.4 Fix OI-10: in `app/(app)/settings/page.tsx` keep the disabled "Deleting…" state, show the "Gone." status with the room count, redirect with `router.replace("/")` after 1.5 seconds when `roomsFailed` is zero, and otherwise stay and show how many rooms remain and that they delete themselves within 24 hours
    - _Requirements: 7.10, 7.11, 7.12, 7.13_
  - [ ] 5.5 Add example tests for `DELETE /api/rooms/[code]` (403 `not_host`, 404 `room_not_found`, cascade of rounds) and check `expires_at > now()` filters, the delete of expired rooms on create, `TTL_MS` and `tokenHash`
    - _Requirements: 7.15, 7.16, 7.17, 7.18_

- [ ] 6. Rate limits and offline answers (Fix OI-4)
  - [ ] 6.1 Move `CAPS`, `Window`, `windowEnd`, `memHit` and a pure `firstExceeded` into `lib/limitcore.ts`, re-export `CAPS` from `lib/server/limit.ts`, and write `lib/limitcore.test.ts`
    - Cap reached returns the matching `reason`, weights add up, memory windows have no global window, `utc_day` ends at the next UTC midnight
    - _Requirements: 8.1, 8.3, 8.5, 8.6, 8.15, 8.18_
  - [ ] 6.2 Check the weights (1 for draft, voice, embed and room answer, 3 for speak and transcribe) and the 429 `rate_limited` answer of `POST /api/rooms`, with example tests
    - _Requirements: 8.2, 8.4_
  - [ ] 6.3 Add route example tests with no `AZURE_FOUNDRY_KEY` and with a stubbed limiter: draft, voice, embed and room answer give status 200 with an offline answer, speak and transcribe give 503 or 429, and a stubbed timeout gives the offline answer
    - _Requirements: 8.7, 8.8, 8.9, 8.10, 8.11, 8.12, 8.13_
  - [ ] 6.4 Check that `draft()` in `lib/client.ts` falls back to `fallbackDrafts` when `/api/draft` is unreachable
    - _Requirements: 8.14_
  - [x] 6.5 Fix OI-4: add `ipHashFor(ip, utcDay)` to `lib/privacy.ts`, call it from `ipHash()` in `lib/server/http.ts`, and write `lib/privacy.test.ts` for length, no raw IP, day change and equal inputs
    - _Requirements: 8.16, 8.17_
  - [ ] 6.6 Check that the UI shows the offline Mode through the Organ_Label and the Organ_Strip, and that the Feed_Screen shows the 429 message and the stored sample transcript
    - _Requirements: 8.19, 8.20_

- [ ] 7. Server logging and secrets (Fix OI-5, Fix OI-6)
  - [ ] 7.1 Fix OI-5: add `LogFields`, `safeErrName` and `formatLog` to `lib/privacy.ts` and tests that unknown keys and error messages never reach the output
    - _Requirements: 9.1, 9.2, 9.3_
  - [ ] 7.2 Fix OI-5: write `lib/server/log.ts` and replace the six `console` calls in `app/api/speak`, `app/api/embed`, `app/api/transcribe`, `lib/server/ai.ts` (two) and `handle()` in `lib/server/http.ts`
    - Status 2 Dec: the six calls now log `errKind(e)` (name and status, no message), which closes the leak. `lib/server/log.ts` is not written yet
    - _Requirements: 9.3, 9.4_
  - [ ] 7.3 Check `cache-control: no-store` in `json()` and on audio, that `lib/server/ai.ts` bodies hold no user field, that secrets are read only in `lib/server/`, and the `readJson` 413 answer
    - _Requirements: 9.5, 9.6, 9.7, 9.9_
  - [ ] 7.4 Fix OI-6: add the `server-only` package with the reason in the commit message and put `import "server-only"` first in `ai.ts`, `db.ts`, `http.ts`, `limit.ts`, `rooms.ts`, `validate.ts` and `log.ts`
    - Status: `import "server-only"` is first in every existing `lib/server/*.ts` file with no new dependency. Next 16 aliases `server-only` to `next/dist/compiled/server-only` (`create-compiler-aliases.js`), and `next build` passes. `lib/server/log.ts` does not exist yet, so it gets the import when 7.2 writes it. The task text asks for the package, which was not installed
    - _Requirements: 9.8_
  - [ ] 7.5 Re-read the Settings_Screen server section and the consent text against the fixed code
    - _Requirements: 9.10_

- [ ] 8. Consent tests and checks
  - [ ] 8.1 Check in the QA walk at 390 px that the consent screen has three statements with the required wording, a disabled button with "Tick all three to continue", the agreed-date line, and the demo link
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.7, 1.8_
  - [ ] 8.2 In `lib/store.test.ts` check that `setConsent` writes `{ at, ownWriting: true, labelling: true }` under `doppel.consent.v1`
    - _Requirements: 1.5, 1.6_
  - [ ] 8.3 Check that `/feed` without a Consent_Record shows "Consent comes first." and no ingest controls, and shows them after consent
    - _Requirements: 2.1, 2.2_
  - [ ] 8.4 Add a grep check that `saveTwin(` is called with user samples only in `app/(app)/feed/page.tsx` and with `getDemoTwin()` elsewhere
    - _Requirements: 2.3, 2.4_
  - [ ] 8.5 Extend `lib/parse.test.ts` so `samplesFromChat(chat, me)` keeps only the chosen sender and keeps other lines only as `context`
    - _Requirements: 2.5, 2.6_
  - [ ] 8.6 Check in the QA walk that only the chosen speaker of a voice note becomes samples with `source: "voice"`
    - _Requirements: 2.7_

- [ ] 9. Checkpoint
  - [ ] 9.1 Run `npm test` and `npm run typecheck`, then ask the user if questions arise

## Notes

- Fix tasks map to the open issues: OI-1 is 1.1 to 1.4, OI-2 is 2.1 to 2.4, OI-3 is 3.1 and 3.2, OI-4 is 6.5, OI-5 is 7.1 and 7.2, OI-6 is 7.4, OI-7 is 4.1, OI-8 is 4.2, OI-9 is 5.2, OI-10 is 5.3 and 5.4.
- Tasks 1.4, 3.1 and 4.2 all edit `app/(app)/draft/page.tsx`, and 5.3 and 6.5 edit `lib/store.ts` and `lib/server/http.ts`, so they sit in different waves.
- `lib/server/*` files import `server-only`, which throws under plain Node, so unit tests target `lib/privacy.ts`, `lib/limitcore.ts` and `lib/labels.ts`. Route tests run against a Vercel preview.
- Run `npm test` and `npm run typecheck` after each wave. Run at most one local dev server and prefer a Vercel preview for the Playwright checks.
- Copy changes follow `.kiro/steering/voice-and-tone.md`: no em dashes, sentence case, labels set with the `.label` class.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.5", "4.1", "4.5", "5.2", "5.3", "6.1", "6.5", "8.5"] },
    { "id": 1, "tasks": ["1.2", "2.1", "2.3", "5.1", "5.4", "7.1", "8.2"] },
    { "id": 2, "tasks": ["1.3", "2.2", "6.2", "8.1"] },
    { "id": 3, "tasks": ["1.4", "5.5", "7.2"] },
    { "id": 4, "tasks": ["2.4", "3.1", "7.3", "7.4"] },
    { "id": 5, "tasks": ["2.5", "3.2", "6.3", "6.4", "6.6", "7.5", "8.3", "8.4", "8.6"] },
    { "id": 6, "tasks": ["3.3", "4.2"] },
    { "id": 7, "tasks": ["4.3", "4.4"] },
    { "id": 8, "tasks": ["9.1"] }
  ]
}
```
