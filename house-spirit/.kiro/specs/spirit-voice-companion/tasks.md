# Tasks: spirit voice companion

- [ ] 1. Define the four spirits in `lib/spirits.ts`
  - Hob, Rakhwala, Duende, Domowik with name, native name, folklore note, offering, persona prompt, intro line, mischief lines, TTS voice.
  - Follow `lang-*.md` steering for register and taboos; Rakhwala never claims to be a deity.
  - Write `tests/spirits.test.ts` (fields present, banned words absent).
  - _Requirements: 2.1, 2.5, 2.6, 7.5_

- [ ] 2. Build i18n strings and helpers in `lib/i18n.ts`
  - Keys for greeting by time of day, listening, thinking, did not hear, no mic, medical deflection, station changed, button labels.
  - `t(lang, key, vars)`, `langCodes`, `confirmPhrases`, `cannedReplies`.
  - Write `tests/i18n.test.ts` for key parity, placeholder parity, and negation handling.
  - _Requirements: 2.4, 2.5, 4.9, 7.3_

- [ ] 3. Build the device shell
  - `AnsweringMachine`, `TuningDial`, `BigButton`, `Reels`, `Lcd` with CSS tokens and a module stylesheet.
  - Huge button at 40 percent of the short side, other targets 64 px, text 22 px, AA/AAA contrast, no scroll.
  - Reduced-motion variants for reels and needle.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.9_

- [ ] 4. Implement the state machine and audio unlock
  - asleep, idle, listening, thinking, speaking; one utterance at a time; queue for reminders and messages.
  - "Tap to wake the spirit" overlay; Wake Lock where supported.
  - _Requirements: 1.8, 4.8_

- [ ] 5. Implement the tuning dial behaviour
  - Tap station or dial half; tuning sound; new spirit intro within 2 s; clear turn history; PATCH `lang` and `spirit_name`.
  - _Requirements: 2.2, 2.3, 4.7_

- [ ] 6. Add the greeting
  - Time of day in household timezone; chain dose reminder and message notice.
  - _Requirements: 3.1, 3.2, 3.3_

- [ ] 7. Implement server AI wrappers in `lib/ai.ts` and `lib/ratelimit.ts`
  - Azure Foundry calls for gpt-5-mini, gpt-4o-transcribe-diarize, gpt-4o-mini-tts (speed 0.9) with 12 s, 15 s, 10 s timeouts.
  - Per-IP token bucket and `ai_usage` daily cap.
  - Prompt built from `spirits[lang]`; defensive JSON parsing.
  - _Requirements: 6.1, 7.1, 7.2, 7.3_

- [ ] 8. Add `/api/stt`, `/api/chat`, `/api/tts`
  - Input validation and size limits; `fallback: true` instead of errors.
  - Chat records only a `chat_turn` count; ignore `action` when no dose is due; nothing logged but route, status, latency, fallback flag.
  - _Requirements: 4.3, 4.4, 5.4, 7.4, 7.6_

- [ ] 9. Implement client speech in `lib/speech.ts`
  - Tap-to-start MediaRecorder with 2.5 s silence stop and 30 s cap; mic permission on first tap.
  - SpeechRecognition and speechSynthesis fallbacks at rate 0.9 with station language codes.
  - Pause VAD while speaking; caption every line.
  - _Requirements: 4.1, 4.2, 4.10, 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 6.4_

- [ ] 10. Wire the chat turn end to end
  - Last 6 turns in memory only; empty transcript path; hand `dose_taken` to medicine-reminders.
  - _Requirements: 4.4, 4.5, 4.6, 4.7, 4.9_

- [ ] 11. Demo controls
  - Simulate voice, "Say 'I took it'" in current language, "Ask the spirit a question"; shown for demo households or `?demo=1`.
  - _Requirements: 8.1, 8.2, 8.3, 8.4_

- [ ] 12. Verify fallbacks and walk the device with Playwright MCP
  - No `AZURE_AI_KEY`; mic denied; each station; reduced motion emulated; phone and tablet sizes.
  - _Requirements: 1.6, 1.9, 2.2, 5.2, 6.2, 7.3_
