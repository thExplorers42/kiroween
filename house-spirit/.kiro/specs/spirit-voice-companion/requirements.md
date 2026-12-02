# Requirements: spirit voice companion

## Introduction

The grandparent device at `/home/[code]` is a 1990s cassette answering machine paired with a kitchen radio, rebuilt as a web page. A big tuning dial picks the station; each station is a language with its own household spirit from that culture's folklore (Hob, Rakhwala, Duende, Domowik). The elder taps one huge button to talk and hears the spirit answer. Every AI step has a browser or canned fallback, so the device keeps working when Azure is slow, capped, or unreachable.

Medicine confirmation is specified in `medicine-reminders`, and message playback in `family-messages`. This spec covers the device shell, the spirits, and conversation.

## Glossary

- **Device**: the browser tab at `/home/[code]` on a tablet or phone in the elder's home.
- **Station**: one position of the tuning dial. Each station is one language and one spirit.
- **Spirit**: the persona for the current station, defined in `lib/spirits.ts`.
- **Huge button**: the single primary control on the device.
- **Turn**: one elder utterance and one spirit reply.
- **Fallback**: a deterministic path that does not call Azure.

## Requirement 1: device shell

**User story:** As an elder, I want a device that looks and works like the answering machine and kitchen radio I remember, so that I can use it without learning anything new.

### Acceptance criteria

1. WHEN the device page loads THE SYSTEM SHALL show a tuning dial with four stations, a cassette window with two reels, a 7-segment LCD clock, a red message light, and one huge button.
2. THE SYSTEM SHALL make the huge button the only primary action and at least 40 percent of the shorter screen side; all other targets SHALL be at least 64 by 64 CSS pixels.
3. THE SYSTEM SHALL render all device text at 22 CSS pixels or larger and meet WCAG AA contrast, AAA for the huge button label and LCD.
4. THE SYSTEM SHALL show the time on the LCD in the household timezone, updating at least every 10 seconds.
5. WHILE the spirit is speaking THE SYSTEM SHALL spin both reels; WHEN speech ends THE SYSTEM SHALL stop them within 300 ms.
6. WHILE the user agent reports `prefers-reduced-motion: reduce` THE SYSTEM SHALL not spin the reels and SHALL show a static playing marker instead.
7. THE SYSTEM SHALL require only taps; no control SHALL depend on long press, swipe, drag, or hover.
8. IF the browser blocks audio autoplay THEN THE SYSTEM SHALL show one full-screen "Tap to wake the spirit" overlay and start audio after the first tap.
9. THE SYSTEM SHALL fit the device UI on one screen without scrolling at phone and tablet sizes in both orientations.

## Requirement 2: tuning dial and spirits

**User story:** As an elder whose first language is not English, I want to turn the radio to my station and hear a spirit from my own tradition, so that it feels like it belongs in my home.

### Acceptance criteria

1. THE SYSTEM SHALL offer four stations: English with Hob, Hindi with Rakhwala, Spanish with Duende, Polish with Domowik.
2. WHEN the elder taps a station name or the left or right half of the dial THE SYSTEM SHALL move to that station, play a short radio tuning sound, and have the new spirit introduce itself in its language within 2 seconds.
3. WHEN the station changes THE SYSTEM SHALL save `lang` and `spirit_name` to the household.
4. THE SYSTEM SHALL use the station's language code (`en-GB`, `hi-IN`, `es-ES`, `pl-PL`) for speech in, speech out, and browser fallbacks.
5. THE SYSTEM SHALL use the register defined for each language: plain English, "aap" Hindi in Devanagari, "usted" Spanish, formal or neutral Polish.
6. THE Rakhwala spirit SHALL NOT claim to be a deity or perform religious acts.

## Requirement 3: greeting

**User story:** As an elder, I want the spirit to greet me, so that the device feels like company rather than a gadget.

### Acceptance criteria

1. WHEN the device is woken for the first time in a session THE SYSTEM SHALL speak a greeting with the elder's name, the spirit's name, and the time of day (morning, afternoon, evening) in the household timezone.
2. WHEN a dose is due at wake time THE SYSTEM SHALL follow the greeting with the dose reminder.
3. WHEN a family message is waiting at wake time THE SYSTEM SHALL mention it after the greeting.

## Requirement 4: talking to the spirit

**User story:** As an elder, I want to tap one button and talk, so that I can chat when the house feels quiet.

### Acceptance criteria

1. WHILE no dose is due WHEN the elder taps the huge button THE SYSTEM SHALL start listening and show "Listening" on screen and on the LCD.
2. WHILE listening THE SYSTEM SHALL stop on a second tap, after 2.5 seconds of silence following speech, or after 30 seconds.
3. WHEN listening stops THE SYSTEM SHALL send the clip to `/api/stt` and receive text.
4. WHEN text is received THE SYSTEM SHALL send it, the station language, and the last 6 turns held in device memory to `/api/chat` and receive `{reply, action}`.
5. WHEN a reply is received THE SYSTEM SHALL speak it and spin the reels while it plays.
6. IF `action` is `"dose_taken"` and a dose is due THEN THE SYSTEM SHALL hand off to the medicine-reminders confirmation path.
7. THE SYSTEM SHALL keep turn history only in device memory and clear it when the page closes or the station changes.
8. WHILE a reply is being fetched THE SYSTEM SHALL show a "thinking" state on the LCD and ignore further taps.
9. IF the transcript is empty THEN THE SYSTEM SHALL say a short "I did not catch that" line and not call `/api/chat`.
10. THE SYSTEM SHALL request microphone permission on the first tap, not on page load.

## Requirement 5: speech in with fallback

**User story:** As an elder, I want the spirit to understand me even when the internet is poor, so that it does not let me down.

### Acceptance criteria

1. WHEN `/api/stt` returns text within 15 seconds THE SYSTEM SHALL use it.
2. IF `/api/stt` fails, times out, or returns `fallback: true` THEN THE SYSTEM SHALL use browser SpeechRecognition with the station language code when available.
3. IF neither server nor browser recognition is available THEN THE SYSTEM SHALL say it could not hear and remind the elder that tapping the button works for medicine.
4. THE SYSTEM SHALL discard the clip after transcription on both device and server.

## Requirement 6: speech out with fallback

**User story:** As an elder, I want to hear the spirit clearly and slowly, so that I can follow what it says.

### Acceptance criteria

1. WHEN `/api/tts` returns audio within 10 seconds THE SYSTEM SHALL play it; the server SHALL request speed about 0.9.
2. IF `/api/tts` fails, times out, or returns `fallback: true` THEN THE SYSTEM SHALL speak the same text with browser speechSynthesis at rate 0.9 using a voice for the station language.
3. THE SYSTEM SHALL show every spoken line as large text for its duration and 5 seconds after.
4. WHILE the spirit is speaking THE SYSTEM SHALL pause ambient voice detection.

## Requirement 7: chat model, persona, and fallback

**User story:** As a family member, I want the spirit to stay kind and safe even when the AI is unavailable, so that my parent is never confused or alarmed.

### Acceptance criteria

1. WHEN `/api/chat` is called THE SYSTEM SHALL apply the per-IP rate limit and the daily AI cap before calling gpt-5-mini.
2. THE SYSTEM SHALL build the system prompt from the station's spirit in `lib/spirits.ts` and the voice-and-tone rules, plus the elder's name, local time of day, due dose, and waiting messages, and require JSON `{reply, action}`.
3. IF the model is unavailable, over the cap, rate limited, times out after 12 seconds, or returns unparseable output THEN THE SYSTEM SHALL return a canned reply from the station's spirit and run keyword dose detection on the elder's words.
4. IF the elder asks a medical question THEN THE SYSTEM SHALL reply that it is a question for the doctor or pharmacist and SHALL NOT give medical advice.
5. THE SYSTEM SHALL keep replies under 40 words and never frightening.
6. THE SYSTEM SHALL store at most a `chat_turn` event with a count and SHALL NOT store the transcript or reply.

## Requirement 8: demo controls

**User story:** As a hackathon judge without a microphone, I want buttons that simulate the elder, so that I can see the whole flow.

### Acceptance criteria

1. WHERE the household is a demo household THE SYSTEM SHALL show a demo panel below the device with "Simulate voice for 1 minute", "Say 'I took it'", and "Ask the spirit a question".
2. WHEN "Say 'I took it'" is pressed THE SYSTEM SHALL run the same path as a transcript of that phrase in the current station language.
3. WHEN "Simulate voice" is pressed THE SYSTEM SHALL post a `voice` event with a plausible seconds count, as the VAD would.
4. WHERE the household is not a demo household THE SYSTEM SHALL hide the demo panel unless `?demo=1` is in the URL.
