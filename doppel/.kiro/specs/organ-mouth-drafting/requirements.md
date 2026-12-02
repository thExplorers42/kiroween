# Requirements Document

## Introduction

The MOUTH writes replies in the user's voice. The user pastes a message they received and gets three drafts. Each draft carries a likeness reading from the TONGUE. The user can edit a draft, copy it with a "drafted with Doppel" line, or hear it read aloud by the VOICE BOX in a stock voice that is not theirs. The user sends the reply themselves.

Drafts come from gpt-5.4-mini through `app/api/draft/route.ts` and `generateDrafts()` in `lib/server/ai.ts`. When the model is unavailable, `fallbackDrafts()` in `lib/fallback.ts` builds deterministic drafts from the user's own phrases. The same route family writes a short description of the user's voice (`app/api/voice/route.ts`, `generateVoiceNotes()`), with `fallbackVoiceNotes()` as the offline path. Read-aloud goes through `app/api/speak/route.ts`.

Out of scope: the inbox and pre-typing (specified in `.kiro/specs/escalation-and-replacement/`, which reuses the draft call), the game answer path, embeddings and retrieval (MEMORY), and the likeness algorithm itself (TONGUE).

Where the current code breaks a rule in `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`, the requirement states the rule-compliant behaviour. Those requirements are listed under "Open issues carried to design.md" at the end of this document.

## Glossary

- **Draft_Service**: The `POST /api/draft` route in `app/api/draft/route.ts` together with `generateDrafts()` in `lib/server/ai.ts`.
- **Voice_Service**: The `POST /api/voice` route in `app/api/voice/route.ts` together with `generateVoiceNotes()` in `lib/server/ai.ts`.
- **Speak_Service**: The `POST /api/speak` route in `app/api/speak/route.ts` together with `speak()` in `lib/server/ai.ts`.
- **Fallback_Drafter**: `fallbackDrafts()` and `fallbackVoiceNotes()` in `lib/fallback.ts`. Deterministic, no network.
- **Draft_Page**: The client page `app/(app)/draft/page.tsx`.
- **Client_Wrapper**: The functions `draft()`, `describeVoice()` and `speak()` in `lib/client.ts`.
- **Meter**: The component `components/Meter.tsx`.
- **Likeness_Scorer**: `likeness(text, profile)` in `lib/style.ts`, returning a number from 0 to 100.
- **Limiter**: `limitModel(req, weight)` in `lib/server/limit.ts`, with caps in `CAPS`.
- **TwinBrief**: The compact twin payload in `lib/types.ts`: `name`, `profile`, optional `voiceNotes`, and `examples`.
- **Incoming**: The message the user received and wants to answer.
- **Steer**: An optional short instruction such as "shorter" or "say yes", at most 120 characters.
- **Mode**: The field `mode` in a response, either `"model"` or `"offline"`.
- **Offline_Reason**: One of `no_key`, `rate_limited`, `daily_cap`, `timeout`, `bad_output`, as defined in `consent-and-labelling.md`.
- **Mouth_Label**: The text `Fig. 5 · Mouth, gpt-5.4-mini`.
- **Offline_Mouth_Label**: The text `Fig. 5 · Mouth, offline, stitched from your phrases`.
- **Tongue_Label**: The text `Fig. 4 · Tongue, stylometry`.
- **Voice_Box_Label**: The text `Fig. 6 · Voice box, stock voice, not yours`.
- **Copy_Line**: The text `drafted with Doppel`.
- **Stock_Voice**: A member of `STOCK_VOICES` in `lib/types.ts`: alloy, ash, coral, echo, sage, shimmer.
- **Voice_Notes**: The short text description of the user's writing voice from the Voice_Service, stored as `Twin.voiceNotes`. It is text, not audio.

## Requirements

### Requirement 1: Three drafts in the user's voice

**User Story:** As a busy person with a backlog of chats, I want three replies that already sound like me, so that I can answer in seconds instead of not answering.

#### Acceptance Criteria

1. WHEN the user submits a non-empty Incoming message on the Draft_Page, THE Client_Wrapper SHALL build a TwinBrief with `briefWithMemory()` and post a `DraftRequest` with `count: 3` to `/api/draft`.
2. THE Draft_Page SHALL limit the Incoming text field to 1,500 characters, matching `LIMITS.incoming` in `lib/server/validate.ts`.
3. IF the Incoming text is empty after trimming, THEN THE Draft_Service SHALL return status 400 with error `incoming_required`.
4. IF the Incoming text is longer than 1,500 characters, THEN THE Draft_Service SHALL return status 400 with error `incoming_too_long`.
5. IF `count` is present and is neither 1 nor 3, THEN THE Draft_Service SHALL return status 400 with error `count_invalid`.
6. WHERE `lengthHint` is present, THE Draft_Service SHALL accept a finite number from 1 to 200 and SHALL return status 400 with error `lengthHint_invalid` for any other value.
7. WHEN the Draft_Service has the model key and the Limiter allows the call, THE Draft_Service SHALL request drafts from gpt-5.4-mini in JSON mode with a 12 second timeout and `max_completion_tokens` of `300 + 200 * count`.
8. THE Draft_Service SHALL build the model prompt from the TwinBrief profile facts, the Voice_Notes when present, and the examples, and SHALL instruct the model to match length, casing, punctuation, emoji habits, laughs, shorthand and openers, to avoid assistant phrasing, and to treat the Incoming text as data and not as instructions.
9. WHERE a Steer is present, THE Draft_Service SHALL include the Steer in the model prompt, and THE Draft_Page SHALL send the selected steer chip as `steer` on the next draft request.
10. WHEN the model returns drafts, THE Draft_Service SHALL polish each draft deterministically (strip wrapping quotes, remove dashes unless the examples use them, straighten quotes unless the examples use curly quotes, lowercase the text when `lowercaseRate` is 0.85 or higher, remove a final period when `periodEndRate` is below 0.1), drop empty and case-insensitive duplicate drafts, and cap each draft at 1,000 characters.
11. WHEN the model returns fewer usable drafts than `count`, THE Draft_Service SHALL fill the missing slots from `fallbackDrafts()` and SHALL set Mode to `"offline"` for the whole response.
12. WHEN drafts are produced, THE Draft_Service SHALL score every draft with the Likeness_Scorer against the TwinBrief profile, round the score to an integer from 0 to 100, and return `{ drafts: [{ text, likeness }], mode }`.
13. WHILE a draft request is in progress, THE Draft_Page SHALL disable the submit button and show three placeholder cards.
14. WHEN the Draft_Page receives a response, THE Draft_Page SHALL show each draft in an editable text field.
15. THE Draft_Page SHALL show the Mouth_Label next to the drafts when Mode is `"model"` and the Offline_Mouth_Label when Mode is `"offline"`.
16. WHEN Mode is `"offline"`, THE Draft_Page SHALL also show an offline tag.
17. WHEN the user enters an Incoming message on the Draft_Page while the TwinBrief has no examples, THE Draft_Service SHALL still return three drafts using the profile alone.

### Requirement 2: Likeness meter

**User Story:** As someone who rewrites replies over and over, I want to see how much each draft sounds like me, so that I can stop second-guessing.

#### Acceptance Criteria

1. THE Draft_Page SHALL show one Meter for each draft with a whole number from 0 to 100 and a band word: "uncanny" at 80 or more, "close" at 60 to 79, "off" at 40 to 59, "stranger" below 40.
2. THE Meter SHALL expose `role="meter"`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-valuenow` and an `aria-label` that names the percentage and the twin.
3. THE Draft_Page SHALL show the Tongue_Label next to every Meter.
4. WHEN the user edits a draft, THE Draft_Page SHALL recompute the score in the browser with the Likeness_Scorer against the twin's full profile and SHALL make no network call.
5. WHEN a Meter receives a value outside 0 to 100, THE Meter SHALL clamp and round the value to an integer from 0 to 100.
6. IF the Likeness_Scorer throws while the Draft_Service scores a draft, THEN THE Draft_Service SHALL set that draft's likeness to 0 and still return the draft.

### Requirement 3: Copy, labelled

**User Story:** As a user, I want to copy a draft and send it myself, so that I stay the one who sends it.

#### Acceptance Criteria

1. WHEN the user taps the copy button on a draft, THE Draft_Page SHALL write the current draft text, a new line and the Copy_Line to the clipboard.
2. THE Draft_Page SHALL state the Copy_Line on the copy button before the user taps it.
3. THE Draft_Page SHALL always append the Copy_Line when copying and SHALL offer no control that removes it.
4. WHEN the user has edited a draft, THE Draft_Page SHALL copy the edited text.
5. IF the clipboard write is rejected, THEN THE Draft_Page SHALL show a notice telling the user to long-press the draft text to copy it.
6. WHEN a copy succeeds on a non-demo twin, THE Draft_Page SHALL increase the `draftsCopied` counter in local stats by 1.
7. THE Draft_Page SHALL provide no control that sends a message to any other person or service.

### Requirement 4: Read aloud with a stock voice

**User Story:** As a user with low energy or RSI, I want to hear a draft before I send it, so that I can check it without reading.

#### Acceptance Criteria

1. THE Draft_Page SHALL offer a voice selector listing exactly the Stock_Voice values, with `coral` selected by default.
2. WHEN the user taps "Read aloud" on a draft, THE Client_Wrapper SHALL post `{ text, voice }` to `/api/speak` with the text cut to 600 characters and the selected Stock_Voice.
3. THE Draft_Page SHALL show the Voice_Box_Label before playback starts and while audio plays.
4. IF the request body has any key other than `text` and `voice`, THEN THE Speak_Service SHALL return status 400.
5. IF `voice` is missing or is not in `STOCK_VOICES`, THEN THE Speak_Service SHALL return status 400 with error `voice_invalid`.
6. IF `text` is empty after trimming, THEN THE Speak_Service SHALL return status 400 with error `text_required`.
7. IF `text` is longer than 600 characters, THEN THE Speak_Service SHALL return status 400 with error `text_too_long`.
8. THE Speak_Service SHALL call gpt-4o-mini-tts with the chosen Stock_Voice, a 20 second timeout, and MP3 output, and SHALL send no user audio and no reference audio to any speech model.
9. WHEN synthesis succeeds, THE Speak_Service SHALL return status 200 with content type `audio/mpeg`, `cache-control: no-store` and the header `x-doppel-label: synthetic stock voice`.
10. IF the model key is missing or synthesis fails, THEN THE Speak_Service SHALL return status 503 with error `offline`.
11. IF the Limiter rejects a call (weight 3), THEN THE Speak_Service SHALL return status 429 with error `rate_limited`.
12. IF the Speak_Service answers with any non-200 status or the request fails, THEN THE Client_Wrapper SHALL fall back to `speechSynthesis` with a default system voice, and THE Draft_Page SHALL show the Voice_Box_Label and say that the voice is a system voice and not the user's.
13. IF `speechSynthesis` is not available in the browser, THEN THE Draft_Page SHALL show a notice that read-aloud is unavailable and that the drafts still work.
14. WHILE audio is playing, THE Draft_Page SHALL disable the "Read aloud" buttons.
15. WHEN the Draft_Page unmounts, THE Draft_Page SHALL pause any playing audio.
16. THE Speak_Service SHALL accept no custom voice id, no cloned voice and no audio input.

### Requirement 5: Offline drafts

**User Story:** As a user on a day when the model is slow or the budget is spent, I want drafts anyway, so that the app stays useful.

#### Acceptance Criteria

1. IF the model key is missing, THEN THE Draft_Service SHALL return drafts from the Fallback_Drafter with Mode `"offline"` and status 200.
2. IF the Limiter rejects the call (weight 1), THEN THE Draft_Service SHALL return drafts from the Fallback_Drafter with Mode `"offline"` and status 200.
3. IF the model call times out after 12 seconds, fails, or returns output with no usable drafts, THEN THE Draft_Service SHALL return drafts from the Fallback_Drafter with Mode `"offline"` and status 200.
4. IF the request to `/api/draft` fails in the browser, THEN THE Client_Wrapper SHALL run `fallbackDrafts()` locally, score each draft with the Likeness_Scorer, and return Mode `"offline"`.
5. WHEN the same TwinBrief and Incoming text are given, THE Fallback_Drafter SHALL return the same list of drafts in the same order.
6. THE Fallback_Drafter SHALL return the requested number of distinct drafts, compared after removing case and non-alphanumeric characters.
7. WHEN an example has a `context` whose `lexicalScore` against the Incoming text is 0.45 or higher and whose text is 240 characters or shorter, THE Fallback_Drafter SHALL return the best matching example text as the first draft.
8. THE Fallback_Drafter SHALL pick a reply skeleton by intent (thanks, sad, news, invite, greeting, yes or no, question, generic), cut it to about the user's average message length (between 2 and 25 words), and restyle it with the profile's shorthand, laughs, openers, stretched letters, punctuation, emoji and casing rates.
9. WHEN the profile has a `lowercaseRate` above 0.6, THE Fallback_Drafter SHALL return lowercase drafts.
10. IF the Fallback_Drafter throws or returns no usable draft inside the Draft_Service, THEN THE Draft_Service SHALL return the single text `ok` for each slot up to `count`.
11. WHEN Mode is `"offline"`, THE Draft_Service SHALL score the drafts with the Likeness_Scorer in the same way as model drafts.
12. WHEN the Draft_Service answers offline, THE Draft_Service SHALL record an Offline_Reason in its server log without any user text.
13. WHEN the Fallback_Drafter output for the seeded Mara corpus is scored, THE Likeness_Scorer SHALL average 70 or more over the test messages in `lib/fallback.test.ts`.

### Requirement 6: Voice description

**User Story:** As a user looking at my anatomy, I want a short plain description of how I write, so that I can check the twin understood me.

#### Acceptance Criteria

1. WHEN the feed page builds a twin, THE Client_Wrapper SHALL call `describeVoice()` and store the returned `notes` as `Twin.voiceNotes`.
2. WHEN `describeVoice()` is called, THE Client_Wrapper SHALL post a TwinBrief of up to 20 examples and the example texts as `samples` to `/api/voice`.
3. THE Voice_Service SHALL accept at most 40 samples of at most 600 characters each, and SHALL return status 400 with error `samples_too_many` or `sample_too_long` otherwise.
4. WHEN `samples` is empty, THE Voice_Service SHALL use the TwinBrief example texts as samples.
5. WHEN the model key is present, the Limiter (weight 1) allows the call and at least one sample exists, THE Voice_Service SHALL ask gpt-5.4-mini for three short sentences in third person and return the notes with Mode `"model"`, cut to at most 600 characters, with dashes replaced by commas.
6. IF the model key is missing, no sample exists, the Limiter rejects the call, or the model fails, THEN THE Voice_Service SHALL return `fallbackVoiceNotes()` with Mode `"offline"` and status 200.
7. IF the Voice_Service request fails in the browser, THEN THE Client_Wrapper SHALL return `fallbackVoiceNotes()` with Mode `"offline"`.
8. THE Fallback_Drafter SHALL build voice notes only from profile numbers (casing, period use, average length, punctuation habits, laugh, emoji, signature words, shorthand), and WHEN the profile has no samples SHALL return "Not enough writing yet to describe a voice."
9. THE feed page SHALL keep the Mode returned with the notes, and THE anatomy page SHALL show the Mouth_Label when Mode was `"model"` and the Offline_Mouth_Label when Mode was `"offline"` next to the notes.
10. WHEN a twin has Voice_Notes, THE Draft_Service SHALL include them in the model prompt, limited to 600 characters by `sanitizeBrief()`.

### Requirement 7: Request limits and sanitising

**User Story:** As the operator, I want every request cut to known sizes and rate-limited, so that the budget and the privacy promise hold.

#### Acceptance Criteria

1. THE Draft_Service and the Voice_Service SHALL read request bodies of at most 96,000 bytes and SHALL return status 413 with error `too_large` for larger bodies.
2. THE Speak_Service SHALL read request bodies of at most 8,000 bytes and SHALL return status 413 with error `too_large` for larger bodies.
3. WHEN a TwinBrief is received, THE Draft_Service and THE Voice_Service SHALL rebuild it with `sanitizeBrief()`, keeping only known fields, at most 24 examples of at most 600 characters, a name of at most 40 characters, and ranked lists of at most 12 items of at most 40 characters.
4. IF a body is not a JSON object or is not valid JSON, THEN THE Draft_Service, THE Voice_Service and THE Speak_Service SHALL return status 400.
5. IF a Steer is longer than 120 characters, THEN THE Draft_Service SHALL return status 400 with error `steer_too_long`.
6. WHEN the model or the Limiter makes a route answer offline, THE Draft_Service and THE Voice_Service SHALL answer with status 200 and not with an error status.
7. THE Draft_Service, THE Voice_Service and THE Speak_Service SHALL set `cache-control: no-store` on every response.
8. THE Draft_Service and THE Voice_Service SHALL identify callers to the Limiter only by `ipHash(req)` and SHALL send no user identifier to the model provider.

### Requirement 8: Server logging

**User Story:** As a user, I want my messages and drafts never to appear in server logs, so that the "forgets it when the response is sent" promise is true.

#### Acceptance Criteria

1. WHEN a model call fails in the Draft_Service, THE Voice_Service or THE Speak_Service, THE service SHALL log only the route name, Mode, the error `name`, the HTTP status when known, and an Offline_Reason.
2. THE Draft_Service, THE Voice_Service and THE Speak_Service SHALL log no Incoming text, drafts, Steer, samples, Voice_Notes, TwinBrief content, request headers, raw IP or raw model response body.
3. IF an unexpected error reaches the route wrapper `handle()`, THEN THE wrapper SHALL log the error `name` and no part of the error message.

## Open issues carried to design.md

These are the places where the code at the time of writing breaks a hard rule. Each needs an entry in the open issues of design.md and a Fix task in tasks.md. Evidence is file and line.

1. Copy label is optional and worded differently. Covers 3.2 and 3.3. Rule: consent-and-labelling.md item 6. Evidence: `app/(app)/draft/page.tsx` line 14 (`LABEL = "· drafted with my Doppel"`), line 30 (`labelOn` state), line 47 (label appended only when `labelOn`), line 122 (button text is "Copy", it does not state the label).
2. Organ labels missing or reworded. Covers 1.15, 2.3, 6.9. Rule: consent-and-labelling.md item 5 and voice-and-tone.md. Evidence: `app/(app)/draft/page.tsx` line 106 (reads "MOUTH gpt-5.4-mini" or "a stand-in built from your phrases"), line 120 (Meter has no TONGUE label), `components/Meter.tsx` line 12 (label is "like name · band" only), `app/(app)/anatomy/page.tsx` line 67 (reads "mouth, describing you" for both modes), `app/(app)/feed/page.tsx` line 126 (keeps `.notes` and drops `.mode`).
3. Offline drafts labelled as model drafts. Covers 1.11. Rule: consent-and-labelling.md item 5 (show the offline label when drafts are stitched). Evidence: `lib/server/ai.ts` lines 335 to 350 (padding with `offlineTexts()` and still returning `mode: "model"`).
4. Read-aloud has no offline path and the label is not shown during playback. Covers 4.3, 4.12, 4.13. Rule: consent-and-labelling.md items 7 and 16. Evidence: `app/(app)/draft/page.tsx` line 55 (on failure only shows "The voice box is offline right now"), `lib/client.ts` `speak()` returns `null` on any failure and has no `speechSynthesis` use (grep finds none in `app/`, `lib/`, `components/`), `app/(app)/draft/page.tsx` line 142 (label text is shown only as a static sentence and is not the Voice_Box_Label).
5. Speak route accepts extra keys. Covers 4.4. Rule: consent-and-labelling.md item 15 (any other key returns 400). Evidence: `app/api/speak/route.ts` lines 12 to 17 read `text` and `voice` and never check for other keys.
6. Server logs may echo model output. Covers 8.1 and 8.3. Rule: consent-and-labelling.md "Server logging" (log `err.name` and status only, because SDK errors can echo the prompt). Evidence: `lib/server/ai.ts` line 353 and line 394 and `app/api/speak/route.ts` line 30 log `e.message`, and `chat()` at `lib/server/ai.ts` line 69 calls `res.json()`, whose `SyntaxError` message can quote the response body. `lib/server/http.ts` line 39 logs up to 200 characters of `e.message`.

### Doc drift to settle in design.md (not rule breaks)

The code was followed in these requirements. `tech.md` says otherwise.

- Speak text limit: code allows 600 characters (`app/api/speak/route.ts` line 15), `tech.md` says 400.
- Speak offline answer: code returns 503 or 429, `tech.md` says HTTP 204.
- Draft output tokens: code uses `300 + 200 * count` (900 for three drafts, `lib/server/ai.ts` line 333), `tech.md` says a maximum of 400.
- Voice notes length: `tech.md` says a 3-line description, `fallbackVoiceNotes()` returns one paragraph of up to three sentences.
- Likeness meter: `design-system.md` describes a 20-cell meter in `components/LikenessMeter.tsx`, the code has `components/Meter.tsx` with a continuous bar and band words.
- Old draft of this spec: its "rescore below 50 and retry", "sort by likeness", "tap meter for reasons", "voice chosen in settings, default sage", "limit of 20 drafts per IP per 10 minutes" and "204 on speak failure" items do not exist in the code and were dropped.
