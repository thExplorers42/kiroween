# Implementation Plan: organ-mouth-drafting

## Overview

Most of the MOUTH already exists in code. This plan does three things. It makes the pure parts reachable from `node --test` with small extractions that change no behaviour. It fixes the six open issues in design.md (OI-1 to OI-6), one Fix task each. It adds verification tests and audits for behaviour that already works, so the requirements are pinned and not rebuilt. All tests run with `npm test` and need no network.

## Tasks

- [ ] 1. Shared helpers and pure modules (no behaviour change)
  - [ ] 1.1 Create `lib/testkit.ts` with a seeded generator
    - Export a mulberry32 generator, `pick`, `int`, and builders for a random `StyleProfile`, random text and a random `TwinBrief`
    - Import with `.ts` extensions, no dependencies, not matched by the `lib/*.test.ts` glob
    - _Requirements: 5.5, 5.6, 5.9, 6.8_
  - [ ] 1.2 Create `lib/labels.ts` with the exact label strings
    - Export `MOUTH_LABEL`, `MOUTH_OFFLINE_LABEL`, `TONGUE_LABEL`, `VOICE_BOX_LABEL`, a system-voice variant of the voice box label, and `COPY_LINE = "drafted with Doppel"`
    - Write them in sentence case so the `.label` CSS class does the uppercasing, as `voice-and-tone.md` requires
    - _Requirements: 1.15, 2.3, 3.2, 4.3, 6.9_
  - [ ] 1.3 Create `lib/meter.ts` and use it in `components/Meter.tsx`
    - Export `clampPct(value)` (clamp and round to 0 to 100, treat NaN as 0) and `band(value)` ("uncanny" 80 or more, "close" 60 to 79, "off" 40 to 59, "stranger" below 40)
    - `Meter.tsx` calls these and keeps its `role="meter"` attributes unchanged
    - _Requirements: 2.1, 2.5_
  - [ ] 1.4 Create `lib/drafts.ts` by moving pure helpers out of `lib/server/ai.ts`
    - Move `polish()`, `parseDrafts()`, `score()`, `offlineTexts()`, `draftSystem()`, `draftUser()` and the voice-notes cleanup, and add `draftMaxTokens(count)` returning `300 + 200 * count`
    - Add `resolveDrafts(raw, brief, incoming, count)` that holds the current model-or-fallback decision, and `cleanVoiceNotes(raw)` (3 sentences, dashes to commas, at most 600 characters)
    - Let `score()` and `offlineTexts()` take an optional scorer or drafter argument so tests can make them throw
    - `lib/server/ai.ts` imports from `lib/drafts.ts`. No `server-only` and no `@/` value imports in the new file
    - _Requirements: 1.7, 1.8, 1.10, 1.12, 2.6, 5.1, 5.2, 5.3, 5.10, 5.11, 6.5, 6.6, 6.10_
  - [ ] 1.5 Make request parsing testable in `lib/server/validate.ts`
    - Change the imports in `lib/server/validate.ts` and `lib/server/http.ts` to `.ts` extensions
    - Add `parseDraftRequest(body)`, `parseVoiceRequest(body)` and `parseSpeakBody(body)` that hold the checks now inline in the three routes, with the same error codes
    - The three routes call them, so status codes and bodies stay the same
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 6.3, 6.4, 7.3, 7.4, 7.5_

- [ ] 2. Fix OI-1: copy label is optional and the button does not state it
  - [x] 2.1 Make the copy line mandatory in `app/(app)/draft/page.tsx`
    - Remove `labelOn`, its checkbox and the "Without the label" notice, and the local `LABEL`
    - `copy(i)` always writes the edited text, a new line and `COPY_LINE` from `lib/labels.ts`
    - The copy button text states the line before the tap, for example "Copy, labelled drafted with Doppel", and the "Copied" state still shows
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [ ] 3. Fix OI-2: organ labels missing or reworded
  - [ ] 3.1 Keep the mode of the voice notes
    - Add `voiceNotesMode?: "model" | "offline"` to `Twin` in `lib/types.ts` first
    - In `app/(app)/feed/page.tsx` store both `notes` and `mode` from `describeVoice()` (line 126)
    - _Requirements: 6.1, 6.9_
  - [ ] 3.2 Show the right label on the anatomy page
    - In `app/(app)/anatomy/page.tsx` replace "mouth, describing you" with `MOUTH_LABEL` or `MOUTH_OFFLINE_LABEL` chosen by `twin.voiceNotesMode`, in a `.label` element
    - Twins saved before this change have no mode. Treat a missing mode as offline so the label never claims a model wrote it
    - _Requirements: 6.9_
  - [ ] 3.3 Use the exact labels on the draft page
    - Replace the drafts header wording with `MOUTH_LABEL` for `"model"` and `MOUTH_OFFLINE_LABEL` for `"offline"`
    - Keep the offline tag for `"offline"`
    - Put `TONGUE_LABEL` next to every `Meter`
    - _Requirements: 1.15, 1.16, 2.3_

- [ ] 4. Fix OI-3: offline-padded drafts are labelled as model drafts
  - [x] 4.1 Return `mode: "offline"` when any slot came from the fallback
    - In `resolveDrafts()` (moved in 1.4), track whether `offlineTexts()` filled a slot and return `mode: "offline"` for the whole response in that case
    - `generateDrafts()` in `lib/server/ai.ts` uses `resolveDrafts()` and keeps the 12 second timeout and the token limit
    - Status: done with the pure `fillDrafts()` in `lib/drafts.ts` (tested in `lib/drafts.test.ts`), used by `generateDrafts()`. `resolveDrafts()` from 1.4 was not used.
    - _Requirements: 1.11, 5.11_

- [ ] 5. Fix OI-4: read-aloud has no offline path and no label during playback
  - [x] 5.1 Return an offline result from `speak()` in `lib/client.ts`
    - On a non-200 response or a thrown error, return `{ kind: "offline" }`. On success return `{ kind: "audio", url }`
    - Update every caller of `speak()` found by searching `app/`, `lib/` and `components/`
    - _Requirements: 4.12_
  - [x] 5.2 Add the system-voice fallback and the playback label in `app/(app)/draft/page.tsx`
    - On `{ kind: "offline" }` and when `"speechSynthesis" in window`, speak with `new SpeechSynthesisUtterance(text)` and the default system voice. Show the system-voice variant of the Voice_Box_Label and say the voice is a system voice, not the user's
    - When `speechSynthesis` is missing, show a notice that read-aloud is unavailable and the drafts still work
    - Show `VOICE_BOX_LABEL` from the moment "Read aloud" is tapped until playback ends, for both audio and system voice
    - Keep "Read aloud" disabled while playing, and on unmount pause the audio and call `speechSynthesis.cancel()`
    - _Requirements: 4.3, 4.12, 4.13, 4.14, 4.15_

- [ ] 6. Fix OI-5: speak route accepts extra keys
  - [ ] 6.1 Reject unknown keys in `parseSpeakBody()` and use it in `app/api/speak/route.ts`
    - After the object check, return 400 `body_invalid` if any key is not `text` or `voice`
    - Keep `voice_invalid`, `text_required` and `text_too_long` as they are
    - Status: done inline in `app/api/speak/route.ts` (any key other than `text` and `voice` returns 400 `field_unexpected`), not via `parseSpeakBody()`. Left unticked because the task names `parseSpeakBody()` and the error code `body_invalid`.
    - _Requirements: 4.4, 4.5, 4.6, 4.7, 4.16, 7.4_

- [ ] 7. Fix OI-6: server logs can echo model output
  - [ ] 7.1 Create `lib/logsafe.ts`
    - Export `safeErr(e)` returning only `{ name, status? }`, where status is parsed from the `foundry_<status>` pattern, and `offlineReason` type with the five reasons from `consent-and-labelling.md`
    - No `server-only`, so tests can load it
    - _Requirements: 8.1, 8.2_
  - [ ] 7.2 Use it in `lib/server/ai.ts`
    - Status 2 Dec: the lead replaced the `e.message` logs with `errKind(e)` from `lib/server/http.ts`, which logs only the error name and status. The offline reason field and the `res.json()` guards are not done yet
    - Replace every `e.message` in `console.warn` calls with `safeErr(e)`, and log the offline reason (`no_key`, `rate_limited`, `daily_cap`, `timeout`, `bad_output`) with the route name and mode
    - Wrap `res.json()` in `chat()`, `embed()` and `transcribe()` in a `try`/`catch` that rethrows `new Error("bad_output")`
    - Status: `res.json()` in `chat()`, `embed()` and `transcribe()` now goes through `readModelJson()`, which rethrows `new Error("bad_output")`. `safeErr` and offline-reason logging are still open.
    - _Requirements: 5.12, 8.1, 8.2_
  - [ ] 7.3 Use it in `app/api/speak/route.ts` and `handle()` in `lib/server/http.ts`
    - Status 2 Dec: both now log `errKind(e)` (name and status, no message), which meets 8.1 and 8.3 in effect. `safeErr` from `lib/logsafe.ts` does not exist, so the task as written stays open
    - Log `safeErr(e)` for a failed synthesis, and `err.name` only for an unexpected error in `handle()`
    - _Requirements: 8.1, 8.3_
  - [ ]* 7.4 Write unit tests for `safeErr()` in `lib/logsafe.test.ts`
    - A `SyntaxError` whose message quotes a body, an error with a prompt in its message, a `foundry_429` error and a non-Error value all give no message text
    - _Requirements: 8.1, 8.2, 8.3_

- [ ] 8. Verification tests for behaviour that already exists
  - [ ]* 8.1 Write property test for fallback determinism in `lib/fallback.props.test.ts`
    - **Property 1: Fallback drafts are deterministic**
    - 100 or more seeded cases from `lib/testkit.ts`, comment tag `// Feature: organ-mouth-drafting, Property 1`
    - **Validates: Requirements 5.5**
  - [ ]* 8.2 Write property test for distinct drafts within count in `lib/fallback.props.test.ts`
    - **Property 2: Fallback drafts are distinct and within count**
    - Counts 1 and 3, compare after removing case and non-alphanumerics
    - **Validates: Requirements 5.6**
  - [ ]* 8.3 Write property test for lowercase profiles in `lib/fallback.props.test.ts`
    - **Property 3: Lowercase profile yields lowercase drafts**
    - Profiles with `lowercaseRate` above 0.6
    - **Validates: Requirements 5.9**
  - [ ]* 8.4 Write property test for fallback voice notes in `lib/fallback.props.test.ts`
    - **Property 6: Fallback voice notes come from profile numbers alone**
    - Include the exact empty text "Not enough writing yet to describe a voice." when `sampleCount` is 0
    - **Validates: Requirements 6.8**
  - [ ]* 8.5 Review and extend `lib/fallback.test.ts`
    - Confirm the Mara test asserts an average likeness of 70 or more, and raise it from any lower number, because 5.13 needs 70
    - Add or confirm examples for context reuse at 0.45 and 240 characters, the skeleton length bound of 2 to 25 words, and three drafts from a brief with no examples
    - _Requirements: 1.17, 5.7, 5.8, 5.13, 6.8_
  - [ ]* 8.6 Write unit tests and Property 4 for `lib/drafts.ts` in `lib/drafts.test.ts`
    - **Property 4: Likeness score is always in range**
    - Use a throwing scorer to check likeness 0 and that the draft is kept
    - Examples for `polish()` (quotes, dashes, curly quotes, lowercase at 0.85, final period), `parseDrafts()` (string and `{text}` items, 1,000 character cap), dedupe, `offlineTexts()` returning `ok` when the drafter throws, `draftMaxTokens(3) === 900`, prompts containing profile facts, voice notes and examples and treating the incoming text as data, `cleanVoiceNotes()`
    - **Validates: Requirements 2.6**
    - _Requirements: 1.7, 1.8, 1.10, 1.12, 2.6, 5.10, 5.11, 6.5, 6.6, 6.10_
  - [ ]* 8.7 Write unit tests for `resolveDrafts()` in `lib/drafts.test.ts`
    - No output, unusable output and a model failure give `mode: "offline"`. Fewer usable drafts than `count` gives `mode: "offline"` for the whole response (OI-3). Full output gives `"model"`
    - Offline drafts are scored the same way as model drafts
    - _Requirements: 1.11, 5.1, 5.2, 5.3, 5.11_
  - [ ]* 8.8 Write property test for the meter in `lib/meter.test.ts`
    - **Property 5: Meter clamps and rounds any value**
    - Random numbers including NaN, negatives and above 100, plus band boundaries 39, 40, 59, 60, 79, 80
    - **Validates: Requirements 2.5**
    - _Requirements: 2.1, 2.5_
  - [ ]* 8.9 Write unit tests for request parsing in `lib/validate.test.ts` and `lib/http.test.ts`
    - One example per row of the design's error table that the parsers own: `incoming_required`, `incoming_too_long`, `count_invalid`, `lengthHint_invalid`, `steer_too_long`, `samples_too_many`, `sample_too_long`, `voice_invalid`, `text_required`, `text_too_long`, an unknown key in a speak body, non-object and invalid JSON bodies
    - `sanitizeBrief()` keeps at most 24 examples of 600 characters, a 40 character name and ranked lists of 12 items of 40 characters. `readJson()` answers 413 `too_large` over its cap
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 4.4, 4.5, 4.6, 4.7, 6.3, 6.4, 7.1, 7.3, 7.4, 7.5_
  - [ ]* 8.10 Write source-scan tests for the UI rules in `lib/ui-rules.test.ts`
    - Read the page and component files as text and assert the rules that have no browser test: `maxLength={1500}` on the incoming field, the submit button disabled while busy with three placeholder cards, editable draft fields, the `role="meter"` attributes, a likeness recompute on edit with no fetch, no `labelOn` and a mandatory copy line, the clipboard notice, the `draftsCopied` update on non-demo twins, no send control, a voice selector built from `STOCK_VOICES` with `coral` default, Read aloud disabled while playing and cleanup on unmount
    - _Requirements: 1.2, 1.13, 1.14, 2.2, 2.4, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.14, 4.15_

- [ ] 9. Audit wiring that tests cannot reach
  - [ ] 9.1 Audit `lib/client.ts` against the requirements
    - Check `briefWithMemory()` with `count: 3` and the steer chip in `draft()`, the local fallback with scoring on failure, `describeVoice()` posting 20 examples and their texts as `samples` with the local fallback, and `speak()` cutting text to 600 characters
    - Fix only real drift, and note the result in the commit message
    - _Requirements: 1.1, 1.9, 4.2, 5.4, 6.1, 6.2, 6.7_
  - [ ] 9.2 Audit the three routes and `lib/server/ai.ts`
    - Check 12 second and 20 second timeouts, JSON mode, MP3 output, the `audio/mpeg` and `x-doppel-label` headers, 503 and 429 on speak, 200 offline answers on draft and voice, the 96,000 and 8,000 byte caps, `cache-control: no-store` on every response, and `ipHash(req)` as the only caller identity with no `user` field sent to the provider
    - Fix only real drift
    - _Requirements: 1.7, 1.9, 4.8, 4.9, 4.10, 4.11, 5.1, 5.2, 5.3, 6.5, 6.6, 7.1, 7.2, 7.6, 7.7, 7.8_

- [ ] 10. Checkpoint - Ensure all tests pass
  - Run `npm test` and `npm run typecheck`. Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional test sub-tasks. The Fix tasks (2 to 7) and the audits (9) are not optional.
- Deviation from design.md: `fast-check` is not added. Property tests use plain `node:test` and the seeded generator in `lib/testkit.ts`, because `tech.md` says tests run with `node --test` and no strong reason for a new dependency was found. design.md's testing strategy carries the same note.
- Task 1 extracts pure helpers so `node --test` can load them. This is needed for testing and changes no behaviour. design.md's testing strategy lists the same extractions.
- The doc drift items in design.md (speak limit 400 vs 600, 204 vs 503, token limit, meter style) need no code change and have no task.
- Fix tasks: OI-1 is task 2, OI-2 is task 3, OI-3 is task 4, OI-4 is task 5, OI-5 is task 6, OI-6 is task 7. design.md has no extra open issues.
- Run at most one local dev server and prefer Vercel previews, as `tech.md` says.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1", "5.1", "6.1", "7.1", "8.1", "8.5", "8.6", "8.8"] },
    { "id": 2, "tasks": ["3.2", "3.3", "7.2", "7.3", "7.4", "8.2", "8.7", "8.9"] },
    { "id": 3, "tasks": ["5.2", "8.3"] },
    { "id": 4, "tasks": ["8.4", "8.10", "9.1", "9.2"] },
    { "id": 5, "tasks": ["10"] }
  ]
}
```
