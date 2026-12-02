# Implementation Plan: organ-ear-voice-ingest

## Overview

Most of the EAR already exists in code. This plan does four things. It extracts pure functions so `npm test` can reach them, with no behaviour change. It fixes the four open issues in design.md (OI-1 to OI-4), one Fix task each. It adds the upload path from the brief. It pins the behaviour that already works with tests and a Playwright walk. All unit tests run with `npm test` and need no network. Browser and route checks run against a Vercel preview, not a local server.

## Tasks

- [ ] 1. Pure modules (no behaviour change)
  - [ ] 1.1 Create `lib/segments.ts` and move `mapSegments`, `Segment` and `RawSeg` into it from `lib/server/ai.ts`
    - No imports in the new file, so Node's strip-types mode can load it
    - `lib/server/ai.ts` imports them back; `transcribe()` keeps calling `mapSegments`
    - _Requirements: 3.7, 3.8_
  - [ ] 1.2 Add `samplesFromVoice(segments, speaker): Sample[]` to `lib/parse.ts`
    - Keep trimmed non-empty segments of the chosen speaker, `source: "voice"`, new id from `newId()`, no `context`
    - Make `app/(app)/feed/page.tsx` call it in the `SpeakerPick` `onPick` handler
    - _Requirements: 4.3_
  - [ ] 1.3 Create `lib/audio.ts` with the type table, `MAX_AUDIO_BYTES = 8 * 1024 * 1024` and `checkAudioFile(file)`
    - Move the `EXT` table and `MAX_BYTES` out of `app/api/transcribe/route.ts` and import them back
    - `checkAudioFile` strips type parameters, lowercases, and returns `{ ok: true, ext }` or `{ ok: false, reason }` in plain words
    - _Requirements: 2.2, 2.3, 3.4_
  - [ ] 1.4 Extract the dedupe and cap step of `add()` in the feed page into `mergeSamples(existing, pending, incoming, max)` in `lib/parse.ts`
    - Keep the 2,000 cap and the skip of texts already present
    - _Requirements: 4.4_
  - [ ] 1.5 Write tests for the extractions
    - `lib/segments.test.ts`: properties for adjacent speakers differing, first-appearance labels "A" to "Z" then "S27", text order preserved, empty input, non-number times omitted, `start` at least 0, 100 seeded iterations
    - `lib/parse.test.ts`: properties that `samplesFromVoice` returns only the picked speaker with unique ids and `source: "voice"`, count equals non-empty segments of that speaker, whitespace-only segment skipped, `mergeSamples` skips duplicates and keeps the last 2,000
    - `lib/audio.test.ts`: each supported type with parameters and uppercase, an unsupported type, size 0, exactly 8 MiB, 8 MiB plus 1
    - _Requirements: 2.2, 2.3, 3.4, 3.7, 3.8, 4.3, 4.4_

- [ ] 2. Fix OI-1: the offline path is an answer, not an error
  - [ ] 2.1 Change `app/api/transcribe/route.ts` to answer status 200 with `{ segments: [], text: "", mode: "offline" }`
    - Cases: key missing, `limitModel(req, 3)` not ok, model error or timeout, and a model answer with no text and no segments
    - Keep 400, 413 and 415 for bad requests
    - Keep `Cache-Control: no-store` through `json()`
    - _Requirements: 3.9, 3.10, 3.13_
  - [ ] 2.2 Update `app/(app)/feed/page.tsx` so an offline or empty answer for the user's own recording shows an offline notice, not the picker
    - Copy in the EAR's plain voice, two actions: use the sample note, or paste text instead
    - Remove the "enough for today" copy tied to status 429, because limits now arrive as offline answers
    - Keep the 4xx message "The Ear couldn't hear that one. Try a shorter note, or paste text instead."
    - _Requirements: 6.5, 6.6_
  - [ ] 2.3 Keep the sample note on the stored transcript when the answer is offline
    - `runTranscribe` treats `mode: "offline"` like a failure when `demo` is true, and calls `pulse("ear", 900, true)`
    - _Requirements: 5.2_
  - [ ] 2.4 Check on a preview with `AZURE_FOUNDRY_KEY` removed that `/api/transcribe` answers 200 with `mode: "offline"` and that both paths in 2.2 and 2.3 behave
    - _Requirements: 3.10, 5.2, 6.6_

- [ ] 3. Fix OI-2: label the transcript with its organ
  - [ ] 3.1 Add the offline EAR label to the table in `.kiro/steering/voice-and-tone.md`
    - Proposed text: `Fig. 1 · Ear, stored transcript`
    - Confirm the wording with the owner before merging, because it is a steering change outside this spec folder
    - _Requirements: 6.2_
  - [ ] 3.2 Show the organ label in `SpeakerPick`
    - Model answers show the `Fig. 1 · Ear, transcribe-diarize` label, offline answers show the offline label
    - Use a `.label` element written in sentence case, so CSS does the uppercasing
    - Replace the "stored transcript" tag with the label
    - _Requirements: 6.1, 6.2_
  - [ ] 3.3 Light the EAR through `using("ear", ...)` for the whole request and mark it offline for offline answers, and show the "the ear is listening" status while busy
    - Verify the existing behaviour in `lib/client.ts` and the feed page and fix any gap
    - _Requirements: 6.3, 6.4_

- [ ] 4. Fix OI-3: the sample note must not feed a user's twin
  - [ ] 4.1 Track whether the transcript came from the sample note in the feed page state
    - `runTranscribe(blob, filename, demo)` sets `voiceIsDemo`, which `setVoice(null)` clears with the transcript
    - _Requirements: 5.3_
  - [ ] 4.2 In the `SpeakerPick` `onPick` handler, skip `add()` when `voiceIsDemo` is true
    - Close the picker and show a notice: these are Mara's words, nothing was added, borrow Mara's twin or record your own note
    - Reuse the existing "borrow Mara's twin" action
    - _Requirements: 5.3, 5.4_
  - [ ] 4.3 Check on a preview that after the sample note and a pick, "Collected" still reads 0 messages and no `doppel.twin.v1` change happens
    - _Requirements: 5.3, 5.4_

- [ ] 5. Fix OI-4: log only what the rules allow
  - [ ] 5.1 Add `class FoundryError extends Error { status: number }` in `lib/server/ai.ts` and throw it from `foundryFetch()` instead of `foundry_${status}`
    - Keep the existing `foundry_400` check in `transcribe()` working by testing `status === 400`
    - _Requirements: 3.6, 3.12_
  - [ ] 5.2 Replace the `console.warn` in `app/api/transcribe/route.ts` with a line that holds route name, mode, offline reason (`no_key`, `rate_limited`, `daily_cap`, `timeout`, `bad_output`), `err.name`, the upstream status and latency in milliseconds
    - Status 2 Dec: the route now logs `errKind(e)`, with no message text. The route, mode, reason and latency fields are not added yet
    - No `e.message`, no text, no body
    - _Requirements: 3.12_
  - [x] 5.3 Tell the owner of `lib/server/http.ts` that `handle()` logs `e.message.slice(0, 200)` for unexpected errors, and decide there whether to change it
    - Status 2 Dec: done: the lead changed `handle()` to log `errKind(e)`
    - No edit in this spec
    - _Requirements: 3.12_
  - [ ] 5.4 Check Vercel logs for a failing transcription (bad key in a preview) and confirm no message text appears
    - _Requirements: 3.11, 3.12_

- [ ] 6. Upload a voice note
  - [ ] 6.1 Add a hidden audio file input and the button "Upload a voice note" to the Voice note tab in `app/(app)/feed/page.tsx`
    - `accept` covers the types in `lib/audio.ts`
    - Disabled while `voiceBusy`
    - _Requirements: 2.1, 1.7_
  - [ ] 6.2 On file pick, call `checkAudioFile`
    - On `ok` call `runTranscribe(file, file.name)`
    - On failure show the reason in `voiceErr` and send nothing
    - _Requirements: 2.2, 2.3_
  - [ ] 6.3 Check at 390 px that the button is at least 44 by 44 px, has a visible focus ring, and that a 9 MB file and a `.txt` file are rejected before upload
    - _Requirements: 2.1, 2.3_

- [ ] 7. Pin the behaviour that already works
  - [ ] 7.1 Playwright walk of `components/Recorder.tsx` at 390 px on a preview, with Chromium fake media flags
    - Start, level ring, "Stop recording" label, elapsed seconds, stop, tracks released, `onDone` filename
    - Auto stop at 90 seconds, using a clock override
    - Denied permission and missing `MediaRecorder`, with the exact messages
    - Disabled while a transcription runs
    - Idle hint says the audio is sent once and dropped
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 7.1_
  - [ ] 7.2 Route checks against the preview with `curl`
    - 413 for 9 MB and for a large `content-length`, 400 for non-multipart, bad multipart, no file and an empty file, 415 for `text/plain`
    - A valid `audio/webm;codecs=opus` file reaches the model path and answers `mode: "model"`
    - An extra `voice` field is ignored
    - Response has `Cache-Control: no-store`
    - A diarize rejection is retried once with `json` and gives one speaker "A" (use a unit-level stub of `foundryFetch` if the preview cannot force it)
    - Weight 3 is counted per call
    - Read the route and `lib/server/ai.ts` once more to confirm no `fs`, Blob or `db()` call on this path
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.8, 3.9, 3.11, 3.13, 7.2_
  - [ ] 7.3 Playwright walk of the feed screen at 390 px
    - No consent: the consent link shows and no recorder renders
    - With consent: the sample note runs, the picker lists segments with the voice count, one button per speaker, picking a real-note speaker adds only that speaker's lines
    - A reload after a pick leaves no transcript, and Delete everything leaves no EAR data
    - An error answer shows the "couldn't hear that one" copy and keeps the other tabs usable
    - _Requirements: 4.1, 4.2, 4.5, 5.1, 5.2, 6.5, 7.3_
  - [ ] 7.4 Run the `privacy-audit` and `copy-lint` hooks on the files touched by this spec and fix what they report
    - _Requirements: 3.11, 3.12, 6.1, 7.1, 7.2_

- [ ] 8. Final checks
  - [ ] 8.1 Run `npm test` and `npm run typecheck`, and fix failures
    - _Requirements: 3.7, 3.8, 4.3, 4.4_
  - [ ] 8.2 Update the numbers in `.kiro/steering/tech.md` for the voice limits, 8 MiB upload and 90 seconds of recording, so the steering matches the code
    - _Requirements: 1.3, 3.2_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.3"] },
    { "id": 1, "tasks": ["1.2", "1.4", "2.1", "5.1"] },
    { "id": 2, "tasks": ["1.5", "2.2", "2.3", "3.1", "4.1", "5.2", "6.1"] },
    { "id": 3, "tasks": ["2.4", "3.2", "3.3", "4.2", "5.3", "6.2"] },
    { "id": 4, "tasks": ["4.3", "5.4", "6.3", "7.1", "7.2", "7.3"] },
    { "id": 5, "tasks": ["7.4", "8.1", "8.2"] }
  ]
}
```

## Notes

- Tasks 2, 3, 4 and 5 are the Fix tasks for open issues OI-1, OI-2, OI-3 and OI-4 in design.md. Each one changes code that breaks a rule in `.kiro/steering/consent-and-labelling.md`.
- Task 3.1 and task 8.2 edit files in `.kiro/steering/`. Treat them as steering changes that need the owner's agreement.
- Browser and route checks run against a Vercel preview with `vercel deploy --yes`. Do not run more than one local dev server.
- Leave every checkbox unchecked until the task is done and verified.
