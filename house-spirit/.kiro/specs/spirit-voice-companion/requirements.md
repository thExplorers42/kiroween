# Requirements Document

## Status after the December 2026 rebuild

The companion is now the lantern, and the answering machine, tuning dial and Polish are gone (three languages: en, hi, es). Chat runs intents first through `lib/intent.ts`, then the model. Fallbacks, the no-storage rule and the help words still hold.

## Introduction

Feature: spirit voice companion. The grandparent device at `/home/[code]` is a 1990s cassette answering machine paired with a kitchen radio, rebuilt as a web page. A tuning dial picks the station. Each station is a language with its own household spirit from that culture's folklore (Hob, Rakhwala, Duende, Domowik). The elder taps one huge button to talk and hears the spirit answer. Every AI step has a browser or canned fallback, so the device keeps working when Azure is slow, capped, or unreachable.

Medicine confirmation is specified in `medicine-reminders`, message playback in `family-messages`, and the knock in `knock-check-in`. This spec covers the device shell, the spirits, conversation, the help words, and the effects tiers.

This document was reconciled against the built code. Every criterion is written so that it can be checked by a unit test, a route call, or a named file. Where the code does not meet a criterion, the criterion is kept and followed by a `Known gap` line. Nothing is marked as met unless the code does it.

### Assumptions made during reconciliation

- A "tap" on the wake overlay counts as the user gesture that unlocks audio and starts the microphone prompt.
- "Shorter viewport side" means `min(window.innerWidth, window.innerHeight)`.
- The event kind the code stores for a conversation turn is `chat` (not `chat_turn`). The privacy steering table still says `chat_turn`; the code is treated as the source of truth.
- The device may use the device code or the family code; AI routes accept both.

## Glossary

- **System**: the House Spirit web app, device side plus its API routes.
- **Device**: the browser tab at `/home/[code]` on a tablet or phone in the elder's home.
- **Station**: one position of the tuning dial. Each station is one language (`en`, `hi`, `es`, `pl`) and one spirit.
- **Spirit**: the persona for the current station, defined in `lib/spirits.ts` (`SPIRITS[lang]`).
- **Big_Button**: the single primary control on the device (`.big` in `components/machine/Machine.tsx`).
- **Phase**: the device state `asleep`, `idle`, `listening`, `thinking` or `speaking`.
- **Turn**: one elder utterance and one spirit reply.
- **Fallback**: a deterministic path that does not call Azure.
- **Caption**: the large text line on the device that shows what the spirit or the elder just said.
- **Haunt_Tier**: the value of `html[data-haunt]`: `full`, `calm` or `off`.
- **Daily_Cap**: the maximum number of Azure calls per day, `AI_DAILY_CAP` (default 2500), counted in the `ai_usage` table.

## Requirements

### Requirement 1: device shell

**User Story:** As an elder, I want a device that looks and works like the answering machine and kitchen radio I remember, so that I can use it without learning anything new.

#### Acceptance Criteria

1. WHEN the device page loads for a known code, THE System SHALL render four station buttons, a tape window with two reels, an LCD showing a clock, a message button with the count of unplayed messages, and one Big_Button.
2. THE System SHALL render the Big_Button with a diameter of at least 40 percent of the shorter viewport side.
   - Known gap: `.big` in `app/home/home.css` is `clamp(140px, 38vw, 210px)`. That is 38 percent of the viewport width, capped at 210 px, so it is below 40 percent on any tablet.
3. THE System SHALL render every interactive control on the device at least 64 by 64 CSS pixels.
   - Known gap: `.type-toggle` has `min-height: 48px`, and `scripts/ui-check.mjs` checks `min-height` only for five selectors, not widths.
4. THE System SHALL render device body text at 22 CSS pixels or larger and Big_Button labels at 28 CSS pixels or larger.
   - Known gap: secondary text in `app/home/home.css` is smaller (for example `.big-hint` 16 px, `.type-toggle` 18 px, `.lcd-time` falls to 40 px on narrow phones). The Big_Button label is `clamp(28px, 7.5vw, 34px)` and meets the rule.
5. THE System SHALL set the contrast of device text to at least 4.5:1, and of the Big_Button label and the LCD to at least 7:1.
   - Known gap: `scripts/ui-check.mjs` checks token pairs for 4.5:1 and 3:1 only. No check proves 7:1 for the Big_Button label or the LCD.
6. WHILE the device page is open, THE System SHALL refresh the LCD clock every 1 second in the household timezone, shifted by the household `clockOffsetMin` when the household is a demo.
7. WHILE the Phase is `speaking`, THE System SHALL rotate both reels once every 2.4 seconds; WHEN the Phase leaves `speaking`, THE System SHALL remove the rotation class in the same render.
8. WHILE the user agent reports `prefers-reduced-motion: reduce`, THE System SHALL keep the reels still and SHALL show a steady amber ring on the tape window while speaking, a steady red ring while listening, and a dashed outline while thinking.
9. WHEN the device page loads, THE System SHALL show one full-screen wake button, and WHEN the elder taps it, THE System SHALL unlock audio, post a `wake` event, and speak the greeting.
10. THE System SHALL make every control operable with a single tap, without long press, swipe, drag or hover.
11. THE System SHALL fit the device UI on one screen without scrolling at 390 by 844 and 1024 by 768 CSS pixels in portrait and landscape.
   - Known gap: not verified. The `.below` section (room line, typing toggle, Movement control, demo panel) sits under the machine, so phones very likely scroll. No test or script measures it.
12. WHILE the Phase is not `asleep`, THE System SHALL hold a screen Wake Lock where the browser supports it.
   - Known gap: not built. There is no `navigator.wakeLock` call in the code.
13. WHEN the elder presses a control, THE System SHALL show a pressed state within 100 ms and play a short click sound.
   - Known gap: the pressed state exists (`.big:active`, 90 ms transition) but no click sound is built. A vibration of 8 ms (`navigator.vibrate`) fires only on a station change and on "I took it".

### Requirement 2: tuning dial and spirits

**User Story:** As an elder whose first language is not English, I want to turn the radio to my station and hear a spirit from my own tradition, so that it feels like it belongs in my home.

#### Acceptance Criteria

1. THE System SHALL offer exactly four stations: `en` Hob at 88.1, `hi` Rakhwala (रखवाला) at 92.7, `es` Duende at 97.3, `pl` Domowik at 101.5.
2. WHEN the elder taps a station button for a different station, THE System SHALL show the new language and spirit in the same render, send `PATCH /api/household/[code]` with `{ lang }`, clear the in-memory turn history, and speak the greeting for that language.
   - Known gap: no radio tuning sound is built. Tapping the left or right half of the dial is not built (only the four station buttons respond). The line spoken is the time-of-day greeting, not a separate spirit introduction, and nothing bounds it to 2 seconds.
3. WHEN the server receives `PATCH` with a valid `lang`, THE System SHALL save `lang` and set `spiritName` to the name of `SPIRITS[lang]`.
4. IF a `PATCH` made with the device code contains any key other than `lang`, THEN THE System SHALL return HTTP 403.
5. THE System SHALL use the BCP-47 tags `en-GB`, `hi-IN`, `es-ES` and `pl-PL` for browser speech recognition and browser speech synthesis, and the two-letter code (`en`, `hi`, `es`, `pl`) for server transcription.
6. THE System SHALL include the station's `persona` text in every chat system prompt, and each persona SHALL name its register (plain English, "आप" Hindi, "usted" Spanish, polite Polish).
7. THE Rakhwala persona SHALL state that the spirit is not a deity (the text `देवता नहीं`).
8. THE System SHALL define every string in `lib/i18n.ts` in `en`, `hi`, `es` and `pl` with the same keys and value types, and no string SHALL contain an en dash or em dash.

### Requirement 3: greeting

**User Story:** As an elder, I want the spirit to greet me, so that the device feels like company rather than a gadget.

#### Acceptance Criteria

1. WHEN the elder taps the wake button, THE System SHALL speak a greeting that contains the elder's name, chosen by the household-local hour from the server's `status.now`: before 12 morning, 12 to 16 afternoon, 17 and later evening.
2. WHEN the elder taps the wake button and `unplayed` is greater than 0, THE System SHALL append the `messagesWaiting(unplayed)` line to the greeting.
3. WHEN a dose is due or missed less than 3 hours ago and the Phase is `idle`, THE System SHALL speak the reminder line, at most 3 times per slot set per device, at least 15 minutes apart.
   - Known gap: the counter lives in `localStorage` on the device, so clearing storage resets it. No test covers it.

### Requirement 4: talking to the spirit

**User Story:** As an elder, I want to tap one button and talk, so that I can chat when the house feels quiet.

#### Acceptance Criteria

1. WHILE the Phase is `idle` and no dose is due and no knock is pending, WHEN the elder taps the Big_Button, THE System SHALL start recording, set the Phase to `listening`, and show the `listening` text on the Big_Button and the Caption.
   - Known gap: the LCD line does not change. It shows the station frequency, `MSG n`, or `KNOCK`.
2. WHILE the Phase is `listening`, THE System SHALL stop recording on a second tap of the Big_Button or after 12 seconds.
   - Known gap: the draft asked for a stop after 2.5 seconds of silence and a 30 second cap. Neither is built; the cap is 12 seconds.
3. WHEN recording stops with a clip of at least 1200 bytes, THE System SHALL post it as multipart `audio` plus `lang` to `/api/stt`; WHEN the clip is smaller, THE System SHALL speak `couldNotHear` and not call `/api/stt`.
4. WHEN text is obtained, THE System SHALL post `{ code, lang, text, history }` to `/api/chat`, where `history` holds at most the last 6 turns from device memory.
5. WHEN `/api/chat` returns a `reply`, THE System SHALL show it in the Caption and speak it.
6. WHEN the chat action is `dose_taken`, THE System SHALL record `dose_taken` events with `via: "voice"` for the slots returned by `slotsToConfirm`, and SHALL replace the model's reply with the line built by `doseLine` from what was recorded.
7. WHEN the chat action is `play_messages`, THE System SHALL play the waiting messages in order.
8. THE System SHALL keep turn history only in device memory and SHALL clear it on a station change and on page close.
9. WHILE the Phase is `thinking`, THE System SHALL disable the Big_Button and the side button.
   - Known gap: the draft asked for a "thinking" word on the LCD. The Big_Button label shows `thinking` instead.
10. IF the transcript is empty, THEN THE System SHALL speak `couldNotHear` and SHALL NOT call `/api/chat`.
11. THE System SHALL request microphone permission when the elder taps the wake button, and SHALL NOT request it on page load.
   - Known gap: the draft said "on the first tap of the button". The built flow asks at the wake tap, because the room listener starts there.
12. IF the microphone is denied or unavailable, THEN THE System SHALL show the `micOff` note and open the typing box on the next Talk tap.

### Requirement 5: speech in with fallback

**User Story:** As an elder, I want the spirit to understand me even when the internet is poor, so that it does not let me down.

#### Acceptance Criteria

1. WHEN `/api/stt` returns HTTP 200 with a non-empty `text`, THE System SHALL use that text as the transcript.
2. IF `/api/stt` returns a non-200 status (503 when the key is missing, the Daily_Cap is reached or the model fails; 429 when rate limited; 413 for a clip over 1,500,000 bytes), THEN THE System SHALL speak `couldNotHear` for that turn, and WHEN the status was 503, SHALL use browser speech recognition with the station tag for later turns.
   - Known gap: the draft returned `{ fallback: true }` with status 200. The built route returns 503, and the failed clip is not re-run through browser recognition, so the elder must tap again.
3. IF neither server nor browser recognition produces text, THEN THE System SHALL speak `couldNotHear` and open the typing box.
4. THE System SHALL drop the audio clip after the request on the device and SHALL NOT write the clip or the transcript to any store or log on the server.
   - Known gap: no test asserts this. It holds by reading `app/api/stt/route.ts` and `lib/ai.ts`.
5. WHILE the Azure transcription call is running, THE System SHALL abort it after 15 seconds and return 503.

### Requirement 6: speech out with fallback

**User Story:** As an elder, I want to hear the spirit clearly and slowly, so that I can follow what it says.

#### Acceptance Criteria

1. WHEN `/api/tts` returns HTTP 200 audio, THE System SHALL play it; THE System SHALL request `speed` 0.9 from `gpt-4o-mini-tts`.
   - Known gap: `lib/ai.ts` requests `speed: 0.92`.
2. IF `/api/tts` returns HTTP 204 or fails, THEN THE System SHALL speak the same text with browser `speechSynthesis` at `rate` 0.9, using a voice that matches the station tag when one exists.
   - Known gap: the code sets `rate = 0.88` and `pitch = 0.95`. The draft said a `fallback: true` body; the route returns 204.
3. THE System SHALL abort the Azure speech call after 10 seconds.
   - Known gap: `TIMEOUT_MS` in `lib/ai.ts` is 15 seconds for chat, speech and transcription alike.
4. WHEN a line is spoken, THE System SHALL show it in the Caption, and SHALL keep it there until the next line replaces it, which is at least 5 seconds after the speech ends.
5. WHILE the Phase is `speaking` or `listening`, THE System SHALL mute the room voice counter so that no seconds are counted.

### Requirement 7: chat model, persona, and fallback

**User Story:** As a family member, I want the spirit to stay kind and safe even when the AI is unavailable, so that my parent is never confused or alarmed.

#### Acceptance Criteria

1. WHEN `/api/chat` receives a request, THE System SHALL apply the per-IP limit of 20 requests per 60 seconds first, and SHALL count the call against the Daily_Cap before calling `gpt-5-mini`.
2. THE System SHALL build the system prompt from `SPIRITS[lang].persona`, the shared rules, the elder name, the family name, the local `HH:MM`, the names of due medicines, the next medicine, and the count of waiting messages, and SHALL request JSON `{ reply, action }` with `action` one of `dose_taken`, `help`, `play_messages`, or `null`.
3. IF the key is missing, the Daily_Cap is exceeded, the model call fails, the call exceeds 15 seconds, or the output is not valid JSON, THEN THE System SHALL return an offline answer: `help` for help phrases, `dose_taken` for took-it phrases, `play_messages` for a message phrase when `unplayed` is above 0, otherwise one of the `fallback` lines of that language chosen by the sum of the character codes of the elder's words.
   - Known gap: the draft and `tech.md` say 12 seconds, and say to treat unparsable model text as the reply. The code uses 15 seconds and discards unparsable text for an offline line.
4. IF the per-IP limit is exceeded, THEN THE System SHALL return HTTP 200 with an offline-style answer.
   - Known gap: `app/api/chat/route.ts` returns HTTP 429 with an `error`, and the device then speaks `offline` ("No connection"), which is wrong for a rate limit.
5. IF the elder asks a medical question, THEN THE System SHALL reply that it is a question for the doctor or family, and SHALL NOT give a dose, diagnosis or advice.
   - Known gap: this is enforced only by a rule in the model prompt. The offline path has no medical check. No test covers it.
6. THE System SHALL ask for replies of at most two sentences and under 35 words, and SHALL cut `reply` to 400 characters and replace dashes with commas.
   - Known gap: the word limit is not enforced in code; the draft said under 40 words.
7. WHEN the model returns no action, the elder's words match a took-it phrase, and at least one dose is due or missed, THE System SHALL set the action to `dose_taken`.
8. IF the elder's words negate a took-it phrase (for example "I did not take it", "no la tomé", "nahi le li", "nie wzięłam"), THEN THE System SHALL NOT set `dose_taken`.
   - Known gap: `saysTookIt` in `lib/i18n.ts` has no negation handling. "no la tomé", "nahi le li" and "nie wzięłam" all match. `saysFine` does handle negation. This is a real bug and is tracked in `tasks.md`.
9. WHEN a turn completes, THE System SHALL store one `chat` event with `{ seconds, turns: 1, source }` and SHALL NOT store the transcript or the reply.
   - Known gap: the event kind is `chat`, but `privacy.md` lists `chat_turn { count }`. The data also carries an estimated `seconds`.

### Requirement 8: demo controls

**User Story:** As a hackathon judge without a microphone, I want buttons that simulate the elder, so that I can see the whole flow.

#### Acceptance Criteria

1. WHERE the household is a demo household, THE System SHALL show a panel titled "Demo controls" below the machine with the buttons "Pretend someone spoke" and, while a knock is pending, "Pretend I said I am fine", and a link "See both sides at once" when not embedded.
2. WHEN "Pretend someone spoke" is pressed, THE System SHALL post a `voice` event with `seconds: 30` and `simulated: true`, and SHALL refresh the device state from the response.
   - Known gap: the draft asked for a 1 minute button, a "Say 'I took it'" button and an "Ask the spirit a question" button. Only the 30 second voice button is built. A judge confirms a dose with the Big_Button, which needs no microphone.
3. WHEN "Pretend I said I am fine" is pressed, THE System SHALL run the same path as a spoken fine phrase (`knock_answered` with `via: "voice"`).
4. WHERE the household is not a demo household, THE System SHALL hide the demo panel.
   - Known gap: the draft allowed `?demo=1` to show it on any household. That parameter is not read. Only `?embed=1` exists, and it hides the Movement control and the "See both sides" link.

### Requirement 9: help words

**User Story:** As an elder who has fallen or feels unwell, I want to say "help" and have the family told, so that someone comes.

#### Acceptance Criteria

1. WHEN the elder's words match a help phrase in any of the four languages (for example "I fell", "मदद करो", "ayuda", "pomocy"), THE System SHALL answer with `helpOnTheWay` in the station language before any cap check or model call.
2. WHEN the chat action is `help`, THE System SHALL store a `help` event with `{ via: "voice" }` and SHALL dispatch the alerts whose reason is `help`.
3. THE System SHALL NOT treat a greeting such as "hello" as a help phrase.

### Requirement 10: effects tiers and motion control

**User Story:** As an elder or carer sensitive to motion, I want to turn the movement down, so that the device stays calm and readable.

#### Acceptance Criteria

1. WHEN a page loads, THE System SHALL set `html[data-haunt]` before first paint from `localStorage["hs:haunt"]` when it holds `full`, `calm` or `off`; otherwise to `off` when the user agent reports `prefers-reduced-motion: reduce`, `prefers-contrast: more`, or `hardwareConcurrency` of 4 or fewer; otherwise to `full`.
2. WHERE the Haunt_Tier is `calm` or `off`, THE System SHALL stop every looping animation on the device (reels, spirit eyes, message light, Big_Button ring) and SHALL show steady markers in their place.
3. WHERE the Haunt_Tier is `off`, THE System SHALL also remove the needle transition, the dial and tape-window overlays, and the wake overlay blur.
4. WHEN the elder taps one of three buttons labelled with `motionFull`, `motionCalm` or `motionOff` in the station language, THE System SHALL change the Haunt_Tier and store it in `localStorage["hs:haunt"]`.
5. WHILE the page is embedded (`?embed=1`), THE System SHALL hide the motion control.
   - Known gap: no unit test covers the tier script or the toggle. `npm run ui-check` covers reduced-motion rules, flashing and token contrast only.
