# Implementation Plan

- [ ] 1. GUT: parse pasted text and WhatsApp exports
  - [ ] 1.1 Write `lib/parse.ts` with `detectAndParse`, `samplesFromPlain`, `samplesFromWhatsApp`, `dedupe`
    - Android and iOS line regexes, U+200E stripping, continuation lines, media and system line filter
    - Stable FNV-1a ids, 600 character cut, 6 hour context window
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.3, 2.4, 2.5, 2.6_
  - [ ] 1.2 Write `lib/parse.test.ts` with small Android and iOS export fixtures inline
    - Cover day first and month first dates, multiline messages, media lines, other senders never stored
    - _Requirements: 2.1, 2.3, 2.4, 2.5, 2.6_

- [ ] 2. TONGUE: compute the style profile
  - [ ] 2.1 Add `lib/english.ts` with the 2,000 most common English words as one string constant
    - _Requirements: 3.3_
  - [ ] 2.2 Write `computeProfile` in `lib/style.ts`
    - Tokeniser with emoji tokens, rates rounded to 3 decimals, stable ranked lists, length buckets 1-3, 4-7, 8-15, 16-30, 31+
    - Laugh regexes and the shorthand list
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_
  - [ ] 2.3 Write `likeness` and `whisperFor` in `lib/style.ts` with `LIKENESS_WEIGHTS` exported
    - _Requirements: 4.1, 4.2, 4.5, 5.4_
  - [ ] 2.4 Write `lib/style.test.ts`
    - Order invariance, bounds, held-out average of 70 or more on Mara, formal sentence 35 or less
    - _Requirements: 3.1, 4.1, 4.3, 4.4_

- [ ] 3. Mara fixture
  - [ ] 3.1 Add `scripts/fixtures.ts` and the `fixtures` npm script that writes `lib/__fixtures__/mara-profile.json` with sorted keys
    - _Requirements: 3.8_
  - [ ] 3.2 Add a fixture comparison test to `lib/style.test.ts` that fails with a readable field-by-field diff
    - _Requirements: 3.8_

- [ ] 4. Store
  - [ ] 4.1 Write `loadTwin`, `saveTwin`, `addSamples` in `lib/store.ts`, with the 3,000 sample cap and quota error handling
    - _Requirements: 1.3, 1.5_

- [ ] 5. Feed screen
  - [ ] 5.1 Build `app/feed/page.tsx` with the paste box, `.txt` upload and the consent redirect
    - _Requirements: 1.1, 1.4, 1.5, 1.6_
  - [ ] 5.2 Build the sender picker sheet for WhatsApp exports, with the one-sender "Is this you?" case
    - _Requirements: 2.2, 2.3_
  - [ ] 5.3 Show the parse summary with the GUT organ label and pulse the GUT organ while parsing
    - _Requirements: 1.5, 5.2_

- [ ] 6. Anatomy screen
  - [ ] 6.1 Build `components/Specimen.tsx` and `components/OrganDiagram.tsx` with `lib/organs.ts` `pulse()`
    - _Requirements: 5.1, 5.2_
  - [ ] 6.2 Build `app/anatomy/page.tsx` with all cards, organ labels, the twin whisper and the thin specimen stamp
    - _Requirements: 3.7, 5.1, 5.3, 5.4, 5.7_
  - [ ] 6.3 Empty state with "Feed it" and "Look at Mara instead"
    - _Requirements: 5.5_
  - [ ] 6.4 Check at 390 px with the Playwright MCP server: one column, no horizontal scroll, every rate readable as text
    - _Requirements: 5.6, 5.7_
