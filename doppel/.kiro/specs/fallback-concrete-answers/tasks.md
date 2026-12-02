# Implementation Plan

Only `lib/fallback.ts` and `lib/fallback.test.ts` change. Run `npm test` (no network). Do not run `next build`.

- [x] 1. Add the failing test first
  - In `lib/fallback.test.ts`, add "open questions lead with a concrete answer, not a hedge": for every question in
    `FRIEND_QUESTIONS` and `SOLO_ROUNDS` (from `lib/seed.ts`) and a hand brief with no examples, assert the first
    draft does not match the hedge regex from design.md
  - Add a `topicOf` table test (export `topicOf` from `lib/fallback.ts`)
  - Run `npm test` and confirm the new test fails on the current code
  - _Requirements: 1.1, 1.4_

- [x] 2. Implement `topicOf` and `OPEN_TOPICS`
  - Topics and keywords per requirements 1.2; at least 6 clause arrays per topic, concrete and varied
  - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2_

- [x] 3. Wire the topic bank into `fallbackDrafts` ahead of `BANK.open`
  - _Requirements: 1.4, 3.1, 3.3_

- [x] 4. Verify
  - `npm test` all green, `npx tsc --noEmit` clean
  - Print the first draft for each FRIEND_QUESTIONS question with Mara's brief, read them, and fix any that do not
    answer the question
  - _Requirements: 3.1, 3.2, 3.4_
