# Implementation Plan

- [ ] 1. Pure replacement score
  - [ ] 1.1 Write `lib/replacement.ts` with `ReplacementInput`, `STAGES` and `replacement()`
    - Weights 10, 10, 20, 25, 35; saturation at 5, 3, 5; friend confidence over 5 guesses
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8_
  - [ ] 1.2 Write `lib/replacement.test.ts`: dormant at 0, first draft is drafting, full run is replaced, one lucky round is 14 or less, bounds
    - _Requirements: 1.1, 1.5, 1.6, 1.7_

- [ ] 2. Counters
  - [ ] 2.1 Add `Stats`, `getStats`, `updateStats` and `useReplacement` to `lib/store.ts`, stored as `doppel.stats.v1`
    - _Requirements: 2.5, 4.5_
  - [ ] 2.2 Count copied drafts on the draft screen, skipping the demo twin
    - _Requirements: 2.1, 2.4_
  - [ ] 2.3 Count hosted reveals on the room page, and solo reveals only as `soloRounds` and `soloFooled`
    - _Requirements: 2.3, 2.4_

- [ ] 3. Inbox escalation
  - [ ] 3.1 Add `INBOX_THREADS` to `lib/seed.ts`
    - _Requirements: 3.1_
  - [ ] 3.2 Build `stageOf(index)` and the three thread behaviours in `app/(app)/inbox/page.tsx`: draft on tap, offer unasked, type on arrival
    - _Requirements: 3.2, 3.3, 3.4, 3.7_
  - [ ] 3.3 Side-by-side likeness, the user's choice of reply, and the `Outcome` to `Stats` update
    - _Requirements: 2.2, 3.5_
  - [ ] 3.4 Inbox summary with the twin's share of replies, average likeness and the meter
    - _Requirements: 3.6_

- [ ] 4. Meter UI
  - [ ] 4.1 Build `ReplacementChip` in `components/Replacement.tsx` and place it in the app header
    - _Requirements: 4.1, 4.4_
  - [ ] 4.2 Build `ReplacementCard` on the anatomy screen at `#replacement`
    - _Requirements: 4.2, 4.3_
  - [ ] 4.3 Confirm Delete everything resets the meter to 0 and dormant
    - _Requirements: 4.5_
