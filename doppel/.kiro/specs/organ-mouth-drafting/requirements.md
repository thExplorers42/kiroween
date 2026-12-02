# Requirements Document

## Introduction

The MOUTH is the reason people keep Doppel after Halloween. The user pastes a message they received and gets three replies in their own voice, each with a likeness meter from the TONGUE. They copy one, labelled, and send it themselves. The VOICE BOX can read a draft aloud in a stock voice that is clearly not theirs. The inbox, where the twin starts typing before the user has finished reading, is specified in `.kiro/specs/escalation-and-replacement/` and reuses the draft call from this spec.

Drafts come from gpt-5.4-mini through `app/api/draft/route.ts`. When the model is unavailable, `lib/fallback.ts` stitches drafts from the user's own phrases, so the feature never stops working.

## Glossary

- Incoming: the message the user received and wants to answer.
- Steer: an optional instruction such as "shorter", "warmer" or "say no politely".
- Voice notes: the 3-line description of the user's voice from `app/api/voice/route.ts`, stored as `Twin.voiceNotes`. Not audio.

## Requirements

### Requirement 1: three drafts in your voice

**User Story:** As a tired person with a backlog of chats, I want three replies that already sound like me, so that I can answer in seconds instead of not answering.

#### Acceptance Criteria

1. WHEN the user pastes an incoming message of 1 to 1,000 characters and taps "Draft replies", THE SYSTEM SHALL send a `DraftRequest` with `count: 3` and a `TwinBrief` from `buildBrief()`.
2. WHEN the model answers, THE SYSTEM SHALL return three distinct drafts, each scored with `likeness()` on the server against the brief's profile, sorted by likeness, as `DraftResponse` with `mode: "model"`.
3. THE SYSTEM SHALL instruct the model to match the profile's length, casing, punctuation, laughs, shorthand and openers, to reuse phrasing from the examples, and to never claim to be an AI or mention Doppel.
4. WHEN a draft scores below 50, THE SYSTEM SHALL ask the model once more for that slot and keep the higher of the two.
5. WHEN the user picks a steer chip, THE SYSTEM SHALL request a fresh set with that `steer`.
6. WHILE drafts are loading, THE SYSTEM SHALL light the MEMORY then the MOUTH organ and show three skeleton cards.
7. THE SYSTEM SHALL label each draft `ORGAN: MOUTH (GPT-5.4-MINI)` or, in offline mode, `ORGAN: MOUTH (OFFLINE, STITCHED FROM YOUR PHRASES)`.

### Requirement 2: likeness meter

**User Story:** As someone who rewrites replies over and over, I want to see how much each draft sounds like me, so that I can stop second-guessing.

#### Acceptance Criteria

1. THE SYSTEM SHALL show each draft's likeness as a 20-cell meter and a number from 0 to 100, labelled `ORGAN: TONGUE (STYLOMETRY)`.
2. WHEN the user taps the meter, THE SYSTEM SHALL show the reasons returned by `likeness()`.
3. WHEN the user edits a draft in place, THE SYSTEM SHALL rescore it in the browser on every change, with no network call.
4. THE SYSTEM SHALL expose the meter with `role="meter"`, `aria-valuenow`, `aria-valuemin="0"` and `aria-valuemax="100"`.

### Requirement 3: copy, labelled

**User Story:** As a user, I want to copy a draft and send it myself, so that I stay the one who sends it.

#### Acceptance Criteria

1. WHEN the user taps "Copy", THE SYSTEM SHALL write the draft text, a new line and "drafted with Doppel" to the clipboard.
2. THE SYSTEM SHALL show the label on the button before the tap, as "Copy with label".
3. WHEN the clipboard API is unavailable, THE SYSTEM SHALL select the text in a read-only field and tell the user to copy it.
4. THE SYSTEM SHALL never send a message on the user's behalf.

### Requirement 4: read aloud with a stock voice

**User Story:** As a user with low energy or RSI, I want to hear a draft before I send it, so that I can check it without reading.

#### Acceptance Criteria

1. WHEN the user taps "Speak", THE SYSTEM SHALL post `SpeakRequest { text, voice }` to `/api/speak` with a voice from `STOCK_VOICES`, chosen in settings and defaulting to `sage`.
2. THE SYSTEM SHALL label playback `ORGAN: VOICE BOX (STOCK VOICE, NOT YOURS)` before and while it plays.
3. IF the request body has any key other than `text` and `voice`, or `voice` is not in `STOCK_VOICES`, THEN THE SYSTEM SHALL return 400.
4. IF the key is missing, the limit of 20 per IP per hour or the daily cap is hit, or the model takes longer than 15 s, THEN THE SYSTEM SHALL return 204 and the client SHALL use `speechSynthesis` with a default system voice, labelled the same way.
5. THE SYSTEM SHALL refuse text over 400 characters with 400.

### Requirement 5: offline drafts

**User Story:** As a user on a day the model budget is spent, I want drafts anyway, so that the app is still useful.

#### Acceptance Criteria

1. IF the key is missing, the limit of 20 drafts per IP per 10 minutes or the daily cap is hit, the model takes longer than 12 s, or the output does not parse, THEN THE SYSTEM SHALL return drafts from `fallbackDrafts()` in `lib/fallback.ts` with `mode: "offline"` and status 200.
2. THE SYSTEM SHALL build offline drafts only from the brief: the closest example reply, an opener plus a signature phrase plus a short answer shaped by whether the incoming is a question, and a laugh or shorthand variant.
3. WHEN the same brief and incoming are given, THE SYSTEM SHALL return the same offline drafts.
4. THE SYSTEM SHALL score offline drafts with `likeness()` like model drafts.

### Requirement 6: voice description

**User Story:** As a user looking at my anatomy, I want a short plain description of how I write, so that I can check the twin understood me.

#### Acceptance Criteria

1. WHEN a twin has 20 or more samples and no `voiceNotes`, THE SYSTEM SHALL post a `VoiceRequest` and store the 3-line `notes` as `Twin.voiceNotes`.
2. THE SYSTEM SHALL fall back to a description assembled from profile numbers, such as "short messages, about 8 words. almost never uses capitals. laughs with hahaha.", with `mode: "offline"`.
3. THE SYSTEM SHALL show the notes on the anatomy screen labelled with the organ that wrote them.
