# Implementation Plan

## Overview

This plan was reconciled against the built code. A task is ticked only when its code exists and either a test covers it or reading the code shows it was built as described. Tasks that are not built stay unticked and end with `(not built: reason)`. Parent tasks are ticked only when every sub-task is ticked. Requirement numbers refer to `requirements.md` in this folder.

## Tasks

- [ ] 1. Define the four spirits in `lib/spirits.ts`
  - [x] 1.1 Add Hob, Rakhwala, Duende and Domowik with `station`, `frequency`, `name`, `lore`, `bcp47`, `ttsVoice`, `ttsInstructions` and `persona`
    - Follow `lang-*.md` steering; the Rakhwala persona says it is not a deity.
    - _Requirements: 2.1, 2.5, 2.6, 2.7_
  - [x] 1.2 Test required spirit fields, the Rakhwala "not a deity" text and the no-dash rule in `tests/i18n.test.ts`
    - _Requirements: 2.7, 2.8_
  - [ ] 1.3 Add `tests/spirits.test.ts` with a banned-word check for persona text (ghost, curse, death, bhoot, fantasma, upiór) (not built: no such file or test; spirit checks live in `tests/i18n.test.ts` and none checks banned words)
    - _Requirements: 2.6_

- [ ] 2. Build strings and keyword helpers in `lib/i18n.ts`
  - [x] 2.1 Add `DICTS`, `t(lang)`, `saysTookIt`, `saysFine` and `saysHelp` for `en`, `hi`, `es`, `pl`
    - _Requirements: 2.8, 7.7, 9.1_
  - [x] 2.2 Test key and type parity, relation maps, `fallback` lengths, dash-free text, took-it and help positives, fine-phrase negations
    - _Requirements: 2.8, 7.7, 9.1, 9.3_
  - [x] 2.3 Make `saysTookIt` reject negated phrases and test it in all four languages (see `negated-dose-confirmation` spec)
    - _Requirements: 7.8_

- [ ] 3. Build the device shell (`components/machine/Machine.tsx`, `app/home/home.css`)
  - [x] 3.1 Render dial, two reels, spirit eyes, LCD, caption, message button, Big_Button and side button; reels turn while speaking; steady markers under reduced motion; all controls are taps
    - _Requirements: 1.1, 1.6, 1.7, 1.8, 1.10_
  - [ ] 3.2 Size the Big_Button to at least 40 percent of the shorter viewport side (not built: `.big` is `clamp(140px, 38vw, 210px)`)
    - _Requirements: 1.2_
  - [ ] 3.3 Raise every device control to 64 by 64 px and device text to 22 px, and extend `scripts/ui-check.mjs` to check widths and `.type-toggle` (not built: `.type-toggle` is 48 px, `.big-hint` 16 px, secondary text 13 to 20 px)
    - _Requirements: 1.3, 1.4_
  - [ ] 3.4 Add a 7:1 contrast check for the Big_Button label and the LCD to `scripts/ui-check.mjs` (not built: the script checks 4.5:1 and 3:1 only)
    - _Requirements: 1.5_
  - [ ] 3.5 Make the device fit one screen at 390 by 844 and 1024 by 768 in both orientations, and measure it (not built: no measurement; the `.below` section is under the machine)
    - _Requirements: 1.11_

- [ ] 4. Implement the state machine and audio unlock in `Device.tsx`
  - [x] 4.1 Phases `asleep`, `idle`, `listening`, `thinking`, `speaking`; wake overlay that unlocks audio and posts `wake`; one utterance at a time through `say()`
    - _Requirements: 1.9, 4.9_
  - [ ] 4.2 Hold a screen Wake Lock while awake (not built: no `navigator.wakeLock` call)
    - _Requirements: 1.12_
  - [ ] 4.3 Play a short click sound on press (not built: only the `:active` pressed state and an 8 ms vibration on station change and "I took it" exist)
    - _Requirements: 1.13_

- [ ] 5. Implement the tuning dial behaviour
  - [x] 5.1 Station buttons switch language at once, send `PATCH { lang }`, clear turn history, and speak the greeting; the route saves `lang` and `spiritName` and limits the device code to `lang`
    - _Requirements: 2.2, 2.3, 2.4, 4.8_
  - [ ] 5.2 Add the radio tuning sound, tap on the left or right half of the dial, and a bounded introduction line (not built: only the four station buttons respond, there is no sound, and no 2 second bound)
    - _Requirements: 2.2_

- [x] 6. Add the greeting and reminders
  - [x] 6.1 Greeting by household-local hour with the elder's name, plus the `messagesWaiting` line
    - _Requirements: 3.1, 3.2_
  - [x] 6.2 Spoken reminder for due or recently missed doses, at most 3 per slot set, 15 minutes apart, kept in `localStorage`
    - _Requirements: 3.3_

- [ ] 7. Implement server AI wrappers in `lib/ai.ts` and `lib/ratelimit.ts`
  - [x] 7.1 Azure calls for gpt-5-mini, gpt-4o-transcribe-diarize and gpt-4o-mini-tts with a key check, a Daily_Cap through `bumpAiUsage`, persona-based prompt, JSON output, offline answers, and the took-it keyword backup; per-IP sliding window in `lib/ratelimit.ts`
    - _Requirements: 2.6, 5.5, 7.1, 7.2, 7.3, 7.7_
  - [ ] 7.2 Set timeouts to chat 12 s, speech 10 s, transcription 15 s and TTS speed to 0.9 (not built: every call uses a 15 s `TIMEOUT_MS` and speed 0.92)
    - _Requirements: 6.1, 6.3, 7.3_
  - [ ] 7.3 Treat unparsable model text as the reply and run keyword dose detection on the elder's words (not built: a parse failure goes to the offline canned line)
    - _Requirements: 7.3_
  - [ ] 7.4 Add `tests/ai.test.ts` for parsing (valid JSON, fenced JSON, plain text, unknown action), `offlineChat`, and the daily cap with the memory store (not built: no test of `lib/ai.ts`, `lib/ratelimit.ts` or `bumpAiUsage`)
    - _Requirements: 7.1, 7.3_

- [ ] 8. Add `/api/stt`, `/api/chat`, `/api/tts`
  - [x] 8.1 `/api/stt` and `/api/tts` with per-IP limits, size limits, 503 and 204 as the fallback signals, and no storage of clips or text
    - _Requirements: 4.3, 5.1, 5.2, 5.4, 6.2_
  - [x] 8.2 `/api/chat` with limit, household lookup, dose and help handling, reply replaced by `doseLine`, and one `chat` event without text
    - _Requirements: 4.4, 4.5, 4.6, 7.1, 7.9_
  - [ ] 8.3 Return HTTP 200 with an offline-style answer when the chat per-IP limit is exceeded, and a fitting line on the device (not built: the route returns 429 and the device speaks "No connection")
    - _Requirements: 7.4_
  - [ ] 8.4 Add route tests for `/api/chat`, `/api/stt` and `/api/tts` using the `tests/route-hooks.mjs` loader and the memory store (not built: no such tests)
    - _Requirements: 4.3, 5.2, 7.9_
  - [ ] 8.5 Deflect medical questions in code on the offline path and test it (not built: only a prompt rule exists)
    - _Requirements: 7.5_
  - [ ] 8.6 Enforce the reply word limit on the server (not built: only a 400 character cut)
    - _Requirements: 7.6_

- [ ] 9. Implement client speech in `lib/client/voice.ts`
  - [x] 9.1 `Recorder` (tap to start and stop, 1200 byte minimum), `getMic`, `browserRecognition`, `speak` with `speechSynthesis` fallback, `VoiceActivity` muted while speaking or listening, typing box when no microphone or recognition
    - _Requirements: 2.5, 4.1, 4.3, 4.11, 4.12, 5.3, 6.2, 6.4, 6.5_
  - [ ] 9.2 Stop recording after 2.5 seconds of silence and cap it at 30 seconds (not built: second tap or a 12 s cap only)
    - _Requirements: 4.2_
  - [ ] 9.3 Re-run the failed clip through browser recognition, or keep it for a retry, after a 503 from `/api/stt` (not built: the turn ends with "could not hear")
    - _Requirements: 5.2_
  - [ ] 9.4 Set the browser speech rate to 0.9 (not built: `rate = 0.88`)
    - _Requirements: 6.2_
  - [ ] 9.5 Show "Listening" and "Thinking" on the LCD line (not built: the LCD shows frequency, `MSG n` or `KNOCK`)
    - _Requirements: 4.1, 4.9_

- [x] 10. Wire the chat turn end to end
  - [x] 10.1 Last 6 turns held in memory only, empty transcript path, `dose_taken` through `confirmDoses`, `play_messages` through `playMessages`, big button disabled while thinking, caption kept until the next line
    - _Requirements: 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 6.4_

- [ ] 11. Demo controls
  - [x] 11.1 Demo panel for demo households with "Pretend someone spoke" (30 s simulated voice), "Pretend I said I am fine" while a knock is pending, and a link to `/demo`; hidden for other households
    - _Requirements: 8.1, 8.2, 8.3, 8.4_
  - [ ] 11.2 Add "Say 'I took it'", "Ask the spirit a question", a 60 second voice button, and a `?demo=1` switch (not built: none of these exist; the 30 second button is the only voice simulation)
    - _Requirements: 8.2, 8.4_

- [ ] 12. Verify fallbacks and walk the device with Playwright MCP (not built: no recorded walk of the device with no `AZURE_FOUNDRY_KEY`, microphone denied, each station, reduced motion, and phone and tablet sizes)
  - _Requirements: 1.8, 1.11, 2.2, 5.2, 6.2, 7.3_

- [ ] 13. Help words
  - [x] 13.1 Answer help phrases before the cap and model, write a `help` event with `via: "voice"`, and dispatch `help` alerts
    - _Requirements: 9.1, 9.2_
  - [ ] 13.2 Add a route test that a help phrase sends `helpOnTheWay`, stores one `help` event and works with no key (not built: only the `saysHelp` keyword test exists)
    - _Requirements: 9.2_

- [ ] 14. Effects tiers and the Movement control
  - [x] 14.1 Inline tier script in `app/layout.tsx`, `calm` and `off` rules in `home.css`, `paper.css`, `spirit-cut.css`, `HauntToggle` with the device labels and `?embed=1` hiding
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_
  - [ ] 14.2 Test the tier choice (stored value, reduced motion, more contrast, 4 cores) and the toggle (not built: only `npm run ui-check` covers reduced-motion rules)
    - _Requirements: 10.1, 10.4_

- [ ] 15. Align steering with the code (not built: `privacy.md` lists `chat_turn { count }`, `tech.md` and the product notes say 12 s and 10 s timeouts, and `structure.md` lists `lib/vad.ts`, `lib/speech.ts` and tests that do not exist)
  - Decide per item whether to change the code or the document, then record it here.
  - _Requirements: 7.3, 7.9_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "3.1", "7.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "2.2", "2.3", "3.2", "3.3", "3.4", "4.1", "7.2", "7.3", "9.1"] },
    { "id": 2, "tasks": ["3.5", "4.2", "4.3", "5.1", "6.1", "7.4", "8.1", "9.2", "9.4", "13.1", "14.1"] },
    { "id": 3, "tasks": ["5.2", "6.2", "8.2", "9.3", "9.5", "11.1", "13.2", "14.2"] },
    { "id": 4, "tasks": ["8.3", "8.4", "8.5", "8.6", "10.1", "11.2"] },
    { "id": 5, "tasks": ["12", "15"] }
  ]
}
```

## Notes

- Count: 17 of 42 leaf tasks are ticked (a leaf is a sub-task, or a task with no sub-tasks such as 12 and 15). Parents 6 and 10 are ticked because all their sub-tasks are; every other parent has an unbuilt sub-task.
- The code stores the `chat` event kind. `privacy.md` lists `chat_turn`; task 15 records the choice.
- The routes return 204 (speech out), 503 (speech in) and `source: "offline"` (chat) instead of `fallback: true`. The requirements follow the code.
- The 30 second voice button in the demo is the only voice simulation. Judges confirm a dose with the Big_Button.
- Tasks 3.2 to 3.5 and 4.2 to 4.3 come from elder-UX rules in `.kiro/steering/elder-ux.md` that the first draft also asked for.
