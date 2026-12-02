# Implementation Plan

- [ ] 1. Offline MOUTH first, so every later step has a fallback
  - [ ] 1.1 Write `applyStyle`, `fallbackDrafts` and `fallbackVoiceNotes` in `lib/fallback.ts`
    - FNV-1a seeding, intent regex table, the three draft shapes
    - _Requirements: 5.2, 5.3, 6.2_
  - [ ] 1.2 Write `lib/fallback.test.ts`
    - Determinism, distinctness, Mara offline average likeness 65 or more on the 12 seed questions
    - _Requirements: 5.3, 5.4_

- [ ] 2. Model client
  - [ ] 2.1 Add `chat()` to `lib/server/ai.ts`: gpt-5.4-mini, JSON response format, 12 s abort, no `user` field, errors reduced to name and status
    - _Requirements: 1.2, 5.1_
  - [ ] 2.2 Add `speak()` to `lib/server/ai.ts` for gpt-4o-mini-tts with a 15 s abort
    - _Requirements: 4.1, 4.4_

- [ ] 3. Draft route
  - [ ] 3.1 Write `app/api/draft/route.ts`: validation, `limit(req, "draft")`, prompt from profile and examples, JSON parse
    - _Requirements: 1.1, 1.2, 1.3, 5.1_
  - [ ] 3.2 Score with `likeness()`, retry one slot below 50, drop duplicates, refill from fallback, sort by likeness
    - _Requirements: 1.2, 1.4, 5.4_
  - [ ] 3.3 Every failure path returns `fallbackDrafts` with `mode: "offline"`, status 200, and logs only the offline reason
    - _Requirements: 5.1_

- [ ] 4. Voice description route
  - [ ] 4.1 Write `app/api/voice/route.ts` with the offline description, and call it from the feed flow once a twin reaches 20 samples
    - _Requirements: 6.1, 6.2_
  - [ ] 4.2 Show `voiceNotes` on the anatomy screen with its organ label
    - _Requirements: 6.3_

- [ ] 5. VOICE BOX route
  - [ ] 5.1 Write `app/api/speak/route.ts`: reject unknown keys, check `STOCK_VOICES`, 400 character limit, stream mp3, 204 on any failure
    - _Requirements: 4.1, 4.3, 4.4, 4.5_

- [ ] 6. Draft screen
  - [ ] 6.1 Build `components/LikenessMeter.tsx` with the 20 cells, reasons popover and meter ARIA
    - _Requirements: 2.1, 2.2, 2.4_
  - [ ] 6.2 Build `components/DraftCard.tsx`: editable text with live rescoring, organ label by real source, "Copy with label", "Speak"
    - _Requirements: 1.7, 2.3, 3.1, 3.2, 3.3, 3.4, 4.2_
  - [ ] 6.3 Build `app/draft/page.tsx`: incoming box, steer chips, skeleton cards, MEMORY then MOUTH organ pulses
    - _Requirements: 1.1, 1.5, 1.6_
  - [ ] 6.4 Browser-side fallback on network error and `speechSynthesis` on 204
    - _Requirements: 4.4, 5.1_

- [ ] 7. Review drafts against the persona
  - [ ] 7.1 Run the `twin-voice-reviewer` agent on model drafts for the 12 seed questions and fix the prompt until none are flagged
    - _Requirements: 1.3_
