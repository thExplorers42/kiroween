# Implementation Plan

- [ ] 1. Segments to samples
  - [ ] 1.1 Add `samplesFromSegments` to `lib/parse.ts`
    - Merge same-speaker runs, split over 40 words, context from the other speaker, FNV-1a ids
    - _Requirements: 4.3, 4.4_
  - [ ] 1.2 Add tests to `lib/parse.test.ts`: only the chosen speaker survives, context set, long runs split
    - _Requirements: 4.3, 4.4_

- [ ] 2. Transcribe route
  - [ ] 2.1 Add `transcribe()` to `lib/server/ai.ts` with `diarized_json`, `chunking_strategy=auto`, 30 s abort and the one-speaker `json` retry
    - _Requirements: 3.1_
  - [ ] 2.2 Write `app/api/transcribe/route.ts`: size and type checks, `limit(req, "transcribe")`, speaker label normalising, offline answer on any failure
    - Audio stays in memory; logs carry counts and sizes only
    - _Requirements: 2.2, 3.1, 3.2, 3.3, 3.4_

- [ ] 3. Recorder
  - [ ] 3.1 Build `components/Recorder.tsx` with type detection, level meter, 120 s stop and track cleanup
    - _Requirements: 1.1, 1.2, 1.3, 1.5_
  - [ ] 3.2 Permission denied and unsupported paths with the sample note and upload offers
    - _Requirements: 1.4_
  - [ ] 3.3 Upload input for `audio/*` up to 4 MB on the feed screen
    - _Requirements: 2.1, 2.2_

- [ ] 4. Speaker pick
  - [ ] 4.1 Build `components/SpeakerPicker.tsx` with the one-speaker "Is this you?" case, "None of these is me" and the own-words reminder
    - _Requirements: 4.1, 4.2, 4.5, 4.6_
  - [ ] 4.2 Wire the feed screen: transcript with the EAR label, picker, `addSamples`, offline message with stored transcript or type-it-in
    - _Requirements: 3.5, 3.6, 4.3_

- [ ] 5. Sample note
  - [ ] 5.1 Generate `public/samples/mara-note.mp3` from a two-voice script using two stock TTS voices, and add `MARA_NOTE_TRANSCRIPT` to `lib/seed.ts`
    - _Requirements: 5.1, 5.2_
  - [ ] 5.2 "Try the sample note" plays and transcribes it, and adds results only to the Mara demo twin
    - _Requirements: 5.1, 5.2, 5.3_
  - [ ] 5.3 Check with Playwright: microphone denied shows the fallbacks, sample note runs end to end at 390 px
    - _Requirements: 1.4, 5.1_
