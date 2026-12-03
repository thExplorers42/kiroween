# Implementation Plan: Multi-match Chat

## Overview

Build the pure logic first with property tests next to it: types, voices, then `src/lib/replies.ts`, then matching and thread helpers. Then the client and API, then the store, and last the screens. The Clone's beats, `finish` mode, reveal and report are not edited, apart from the typed-message acknowledgement in `Chat.tsx`.

Notes on the current repo: `src/lib/fallback.ts` does not exist (the Clone fallback is in `src/lib/beats.ts`), the store is `useState` in `src/app/App.tsx`, and `fast-check` is already installed.

## Tasks

- [ ] 1. Shared types
  - [ ] 1.1 Add `PersonaId`, `MatchId`, `Intent`, `INTENTS`, `PersonaVoice`, `ThreadMsg`, `Thread`, `MatchState`, `ReplyInput`, `PersonaChatRequest`, `PersonaChatResponse` to `src/lib/types.ts`
    - _Requirements: 4.2, 8.1, 9.1, 11.1_

- [ ] 2. Persona voices
  - [ ] 2.1 Create `src/data/voices.ts` with a voice description, `opensChat`, prompt keywords, date ideas, question-back and phrase banks of at least 4 variants per Intent for each of the six Personas
    - _Requirements: 4.1, 4.2, 4.3, 4.6, 4.7_
  - [ ] 2.2 Set `opensChat` true for exactly three Personas
    - _Requirements: 4.4_
  - [ ] 2.3 Add the Clone voice with warm acknowledgement banks
    - _Requirements: 12.4_
  - [ ] 2.4 Keep every date idea in a public place before 6 pm
    - _Requirements: 9.10, 16.4_
  - [ ] 2.5 `src/data/voices.test.ts`: variant counts, no em dash, URL or emoji, no WhatsApp, Telegram or Signal, three openers
    - _Requirements: 4.2, 4.4, 4.5, 16.3_

- [ ] 3. Reply engine (`src/lib/replies.ts`)
  - [ ] 3.1 `normalise` and `classify` with the fixed priority order and the rude word list
    - _Requirements: 8.1 to 8.8_
  - [ ] 3.2 `replyFor` with seeded variant choice, token fill, `questionBack` second line, `previous` exclusion and `clampLine`
    - _Requirements: 9.1 to 9.13_
  - [ ] 3.3 `cloneAck` for typed messages to the Clone
    - _Requirements: 12.1, 12.4, 12.5_
  - [ ] 3.4 Example tests: priority order, one example per Intent, date answer content, rude and is_real answers
    - _Requirements: 8.3, 9.8, 9.9, 9.10_
  - [ ]* 3.5 Write property test for determinism (P5)
    - _Requirements: 9.2, 9.3_
  - [ ]* 3.6 Write property test for intent coverage (P6)
    - _Requirements: 8.1, 8.2, 4.3_
  - [ ]* 3.7 Write property test that the fallback always returns non-empty text under 220 characters with no em dash or emoji (P7)
    - _Requirements: 9.4, 9.13_
  - [ ]* 3.8 Write property test for no repeat of `previous` (P8)
    - _Requirements: 9.5_
  - [ ]* 3.9 Write property test that Persona and `cloneAck` lines never echo a Clone beat line (P9)
    - _Requirements: 16.2, 12.5_
  - [ ]* 3.10 Write property test that no Persona or `cloneAck` line hits a scam red flag (P10)
    - _Requirements: 16.1, 16.3, 12.7_

- [ ] 4. Matching engine (`src/lib/matching.ts`)
  - [ ] 4.1 `hash32`, `hash01`, `profileSeed` without the photo
    - _Requirements: 1.3_
  - [ ] 4.2 `matchScore` and `decideMatches` with clamp to 2..4 and id tie-break
    - _Requirements: 1.1, 1.2, 1.4, 1.5_
  - [ ] 4.3 `cloneSlot`, `buildDeck`, `deckWrongness`
    - _Requirements: 2.1, 2.2, 2.6, 2.7, 2.8_
  - [ ]* 4.4 Write property test for match rate bounds (P1)
    - _Requirements: 1.4_
  - [ ]* 4.5 Write property test for determinism and photo independence (P2)
    - _Requirements: 1.3_
  - [ ]* 4.6 Write property test for the shared-interest bonus (P3)
    - _Requirements: 1.2_
  - [ ]* 4.7 Write property test for Clone slot and Persona order (P4)
    - _Requirements: 2.1, 2.2_
  - [ ] 4.8 Example tests: Jordan gives 2 to 4 matches, `deckWrongness` boundaries
    - _Requirements: 1.4, 2.6 to 2.8_

- [ ] 5. Thread helpers (`src/lib/threads.ts`)
  - [ ] 5.1 `addMessage` with the 100 message cap, `lastActivity`, `isUnread`, `markRead`
    - _Requirements: 6.4, 6.5, 7.7_
  - [ ] 5.2 `sortRows` by latest activity then id
    - _Requirements: 6.2, 6.3_
  - [ ] 5.3 `openingFor` from the greeting bank, seeded by id and first name
    - _Requirements: 5.1 to 5.3_
  - [ ]* 5.4 Write property test for cap and sort (P11)
    - _Requirements: 6.2, 6.3, 7.7_
  - [ ]* 5.5 Write property test for unread (P12)
    - _Requirements: 6.4, 6.5_
  - [ ]* 5.6 Write property test for opening messages (P13)
    - _Requirements: 5.1, 5.2, 5.3_

- [ ] 6. Chat client
  - [ ] 6.1 `askPersona` in `src/lib/chatApi.ts` with explicit field picks, 6.5 s abort, 220 character cut and `?offline=1`
    - _Requirements: 10.2, 10.3, 10.4, 10.6, 10.10, 14.1, 14.2_
  - [ ]* 6.2 Write property test that the request never contains the photo (P14)
    - _Requirements: 14.1_

- [ ] 7. API persona mode
  - [ ] 7.1 Add `persona` branch in `api/chat.ts`: body size check, field caps, prompt with style and safety blocks
    - _Requirements: 11.1 to 11.5, 11.9_
  - [ ] 7.2 Filter model output with `analyse` from `src/lib/redflags.ts` and the 220 character cap, then answer `ai` or `fallback`
    - _Requirements: 11.6, 11.7, 11.10_
  - [ ] 7.3 Keep `limited` response and logging to mode, status and latency
    - _Requirements: 11.8, 11.11_
  - [ ] 7.4 Leave `reply` and `finish` branches untouched, with a regression test using a mocked model
    - _Requirements: 11.12, 13.2_

- [ ] 8. Store
  - [ ] 8.1 Add `matches`, `activeMatch`, `cloneMatchedAt`, `Screen` value `persona-chat` and its hash in `src/app/App.tsx`
    - _Requirements: 7.1, 7.4, 7.8_
  - [ ] 8.2 `likePersona`, `passPersona`, `openThread` with opener creation and no duplicate threads
    - _Requirements: 1.1, 3.1, 3.6, 5.1, 5.2, 5.4, 5.5, 6.5_
  - [ ] 8.3 `sendToPersona` with the model-then-fallback flow, one pending reply per thread, one queued send, 600 ms minimum typing, writes by id after the screen is left
    - _Requirements: 7.3, 10.1, 10.5, 10.7, 10.8, 10.9_
  - [ ] 8.4 Tab bar unread from the Clone or any Persona thread, and use `deckWrongness` for the deck
    - _Requirements: 2.6 to 2.8, 6.6_
  - [ ] 8.5 Confirm `chat`, `beat`, `revealed` are not touched by Persona actions
    - _Requirements: 13.5_

- [ ] 9. Discover screen
  - [ ] 9.1 Build the deck with `buildDeck` and show Clone at its slot
    - _Requirements: 2.1, 2.2_
  - [ ] 9.2 Persona like: match overlay or "No match yet. Keep swiping." toast
    - _Requirements: 1.6, 1.7, 1.8, 1.9_
  - [ ] 9.3 Add the optional `persona` prop to `src/components/MatchOverlay.tsx`, plain photo and shared-interest line
    - _Requirements: 1.7, 7.9_
  - [ ] 9.4 Clone like and pass keep existing behavior; "Keep swiping" advances one card
    - _Requirements: 2.3, 2.4, 2.5_
  - [ ] 9.5 Passed list, "See people you passed" rebuild, and the empty-passed end state
    - _Requirements: 3.1 to 3.6_
  - [ ] 9.6 Keep Pass and Like buttons visible in every state
    - _Requirements: 15.8_

- [ ] 10. Matches screen
  - [ ] 10.1 Rows for Personas and the Clone, sorted with `sortRows`, preview and time
    - _Requirements: 6.1, 6.2, 6.3, 13.7_
  - [ ] 10.2 Unread dot per row and the empty state
    - _Requirements: 6.4, 6.7_
  - [ ] 10.3 Row navigation: Persona to `persona-chat`, Clone to chat or report
    - _Requirements: 6.8, 6.9, 6.10_
  - [ ] 10.4 Row height at least 48px
    - _Requirements: 6.11_

- [ ] 11. Persona chat screen
  - [ ] 11.1 `src/screens/PersonaChat.tsx` with header, back button, log with `aria-live="polite"`, input and Send
    - _Requirements: 7.2, 7.4, 7.5, 15.1, 15.3_
  - [ ] 11.2 Real timestamps, plain-text rendering and no Clone effects
    - _Requirements: 7.6, 7.9, 10.11, 15.5_
  - [ ] 11.3 Typing indicator, with static text under reduced motion
    - _Requirements: 7.10, 15.6_
  - [ ] 11.4 Opener chips for an empty thread
    - _Requirements: 15.4_
  - [ ] 11.5 Text size, contrast, and plain-English copy
    - _Requirements: 15.2, 15.7_
  - [ ] 11.6 No photo upload control
    - _Requirements: 14.5_

- [ ] 12. Clone typed answers
  - [ ] 12.1 Pass `typed` from the input and chips to `send` in `src/screens/Chat.tsx`
    - _Requirements: 12.1, 12.2_
  - [ ] 12.2 Prepend `cloneAck` only for typed messages with scripted lines, at most one extra line
    - _Requirements: 12.1, 12.3, 12.6_
  - [ ] 12.3 Regression tests for beats, `finish`, skew, reveal and report data
    - _Requirements: 13.1 to 13.4, 13.6_

- [ ] 13. Checks and docs
  - [ ] 13.1 Confirm no storage, no image data in any request, and no logging of text
    - _Requirements: 11.11, 14.1, 14.3, 14.4_
  - [ ] 13.2 Extend `.kiro/steering/playwright-walk.md` with the multi-match walk
    - _Requirements: 1.4, 10.5, 13.5, 14.1_
  - [ ] 13.3 Run `npm test`, `npm run lint` and `npm run build`

## Notes

- Tasks marked with `*` are property tests and are optional for a first pass, but P5 to P10 guard the safety requirements and should run before merge.
- Run tests with `npm test` (single run). Do not start the dev server from a task.
- Do not edit `src/lib/beats.ts`, `Reveal.tsx`, `Backstage.tsx` or `Report.tsx`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4"] },
    { "id": 2, "tasks": ["2.5", "3.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "4.1"] },
    { "id": 4, "tasks": ["3.4", "3.5", "3.6", "3.7", "3.8", "3.9", "3.10", "4.2", "4.3", "5.1", "5.3"] },
    { "id": 5, "tasks": ["4.4", "4.5", "4.6", "4.7", "4.8", "5.2", "5.4", "5.5", "5.6", "6.1", "7.1"] },
    { "id": 6, "tasks": ["6.2", "7.2", "7.3", "7.4", "8.1"] },
    { "id": 7, "tasks": ["8.2", "8.3", "8.4", "8.5"] },
    { "id": 8, "tasks": ["9.1", "9.3", "10.1", "11.1"] },
    { "id": 9, "tasks": ["9.2", "9.4", "9.5", "9.6", "10.2", "10.3", "10.4", "11.2", "11.3", "11.4", "11.5", "11.6", "12.1"] },
    { "id": 10, "tasks": ["12.2", "12.3"] },
    { "id": 11, "tasks": ["13.1", "13.2", "13.3"] }
  ]
}
```

