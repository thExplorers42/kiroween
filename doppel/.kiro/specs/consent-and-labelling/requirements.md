# Requirements Document

## Introduction

A tool that writes in your voice can be misused, so Doppel keeps a short list of hard rules. They live in `.kiro/steering/consent-and-labelling.md`. This spec turns those rules into testable behaviour and records where the code that exists today already meets them and where it does not.

The spec covers six areas:

- The consent screen that gates ingest (`app/consent/page.tsx`, `lib/store.ts`).
- Organ labels on every model or algorithm output, taken from one shared label source.
- The "drafted with Doppel" line added when a draft is copied.
- Stock voices only for read-aloud, and no stored audio.
- One-tap delete of everything, both local keys and hosted rooms (`wipeAll()` in `lib/store.ts`).
- Per-IP rate limits and a global daily cap that turn into offline answers (`lib/server/limit.ts`), and server logging that never carries message text.

This document was rewritten against the code. Where the earlier hand-written draft and the code disagreed, the code won, unless the code breaks a rule in `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`. In those cases the requirement states the rule and the case is listed under Open issues at the end. Each open issue is picked up in `design.md` and gets one Fix task in `tasks.md`.

Facts taken from the code that differ from the earlier draft:

- The consent screen is `app/consent/page.tsx`, outside the `app/(app)/` group, so it has no header. The Feed screen shows a "Consent comes first." page instead of redirecting.
- The stored consent record is `{ at, ownWriting: true, labelling: true }` under `doppel.consent.v1`. There is no `v` field.
- The delete control is on the Settings page (`app/(app)/settings/page.tsx`), reached from the header twin chip. It asks for no confirmation.
- Limits are in `CAPS` in `lib/server/limit.ts`: 20 per IP per minute, 300 per IP per day, 6,000 global per UTC day, 6 room creates per IP per hour. The counter table in Neon is `hits`, not `usage`.
- `lib/server/log.ts` and `components/OrganLabel.tsx` do not exist. Routes call `console.warn` and `console.error` directly, and each screen writes its own label text.

## Glossary

- **Doppel**: The Next.js application in this repository.
- **Consent_Screen**: The page at `/consent`, implemented in `app/consent/page.tsx`.
- **Consent_Record**: The object `{ at: number, ownWriting: true, labelling: true }` stored under the localStorage key `doppel.consent.v1` by `setConsent()` in `lib/store.ts`.
- **Feed_Screen**: The page at `/feed`, implemented in `app/(app)/feed/page.tsx`, where the user adds their own writing.
- **Draft_Screen**: The page at `/draft`, implemented in `app/(app)/draft/page.tsx`.
- **Inbox_Screen**: The page at `/inbox`, implemented in `app/(app)/inbox/page.tsx`.
- **Anatomy_Screen**: The page at `/anatomy`, implemented in `app/(app)/anatomy/page.tsx`.
- **Settings_Screen**: The page at `/settings`, implemented in `app/(app)/settings/page.tsx`. It lists stored data and holds the delete control.
- **Room_Page**: The page at `/r/[code]`, implemented in `app/(app)/r/[code]/page.tsx`.
- **Solo_Game**: The "Who's real?" mode against the seeded twin Mara in `app/(app)/play/page.tsx`.
- **Shell**: The header and tab bar in `components/Shell.tsx`, used by every page under `app/(app)/`.
- **Organ**: One of seven named parts of the twin: EAR, GUT, MEMORY, TONGUE, MOUTH, VOICE BOX, HEART, listed in `ORGANS` in `lib/organs.ts`.
- **Organ_Strip**: The component in `components/OrganStrip.tsx` that shows one cell per Organ and marks an Organ as "stand-in" when it ran offline.
- **Organ_Label**: The archival label text that names the Organ that made an output, as listed in the labelling table of `.kiro/steering/voice-and-tone.md`.
- **Label_Source**: The single module that holds every Organ_Label string and returns the right one for an Organ and a mode. It does not exist yet (see OI-1).
- **Mode**: The value `"model"` or `"offline"` carried by API responses such as `DraftResponse`, `VoiceResponse`, `EmbedResponse` and `TranscribeResponse` in `lib/types.ts`.
- **Copy_Line**: The text "drafted with Doppel" on its own new line, appended to a copied draft.
- **Wipe_Service**: The function `wipeAll()` in `lib/store.ts`.
- **Hosted_Room**: A game room whose host token is stored in the localStorage key `doppel.rooms.v1`.
- **Room_Service**: The server module `lib/server/rooms.ts` and the routes under `app/api/rooms/`.
- **Rate_Limiter**: The module `lib/server/limit.ts`, with `limitModel(req, weight)` and `limitRoomCreate(req)`.
- **CAPS**: The constant in `lib/server/limit.ts` that holds every limit number.
- **Model_Routes**: The routes `app/api/draft`, `app/api/voice`, `app/api/embed`, `app/api/transcribe`, `app/api/speak`, and the model call inside `app/api/rooms/[code]/answer`.
- **Offline_Answer**: A deterministic answer built without a model, returned with `mode: "offline"`, from `lib/fallback.ts` or the route's own empty result.
- **Speak_Route**: The route `app/api/speak/route.ts`.
- **Transcribe_Route**: The route `app/api/transcribe/route.ts`.
- **Server_Logger**: Every call that writes to the server console from files under `app/api/` or `lib/server/`.
- **Stock_Voice**: One of the values in `STOCK_VOICES` in `lib/types.ts`.
- **IP_Hash**: The value returned by `ipHash(req)` in `lib/server/http.ts`.
- **Open_Issue**: A place where the code breaks a rule in `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`. Open issues are numbered OI-1 and up at the end of this document.

## Requirements

### Requirement 1: Consent screen

**User Story:** As a person about to give Doppel my messages, I want to be told plainly what it does with them and agree on purpose, so that I decide before anything is read.

#### Acceptance Criteria

1. THE Consent_Screen SHALL show three statements, each with its own checkbox: the writing is the user's own, the twin's words stay labelled, and the user knows where the twin lives.
2. THE Consent_Screen SHALL state in the first statement that voice notes are included only where the user picks their own voice, and that other people's chats and imitation of another person are not allowed.
3. THE Consent_Screen SHALL state in the third statement that the twin is stored in this browser only, that the server receives a brief of about 14 messages plus style numbers and keeps nothing, that a game room keeps its brief for at most 24 hours, and that one tap in Settings deletes everything.
4. WHILE fewer than three checkboxes are ticked, THE Consent_Screen SHALL keep the agree button disabled and show the text "Tick all three to continue".
5. WHEN all three checkboxes are ticked and the user taps "Agree and feed it", THE Consent_Screen SHALL call `setConsent({ at: Date.now(), ownWriting: true, labelling: true })` and navigate to `/feed`.
6. WHEN `setConsent()` runs, THE Consent_Record SHALL be written to the localStorage key `doppel.consent.v1`.
7. WHILE a Consent_Record exists, THE Consent_Screen SHALL show the date the user agreed and a link to `/feed`.
8. THE Consent_Screen SHALL offer a link to the demo at `/play` that does not require consent.

### Requirement 2: Consent gates ingest and keeps only the user's own lines

**User Story:** As a user, I want Doppel to read only what I wrote and only after I agreed, so that it never builds a twin of someone else by accident.

#### Acceptance Criteria

1. IF the page has hydrated and no Consent_Record exists, THEN THE Feed_Screen SHALL show the heading "Consent comes first." and a link to `/consent`, and SHALL NOT show any paste, upload or record control.
2. WHEN a Consent_Record exists, THE Feed_Screen SHALL show the ingest controls for paste, chat export upload and voice note.
3. THE Feed_Screen SHALL be the only screen that saves samples written by the user with `saveTwin()`.
4. WHERE the user borrows the seeded twin Mara, THE Doppel SHALL save the demo twin without a Consent_Record, because the demo twin holds no data of the user.
5. WHEN the user supplies a WhatsApp export, THE Feed_Screen SHALL ask the user to pick their own sender name, and `samplesFromChat(chat, me)` in `lib/parse.ts` SHALL keep only the lines where the sender equals the chosen name.
6. WHEN `samplesFromChat` keeps a line, THE Gut SHALL store the preceding lines from other senders only as the `context` field of that sample, and SHALL NOT store them as samples.
7. WHEN the user supplies a voice note, THE Feed_Screen SHALL show the diarized speakers and SHALL turn only the segments of the speaker the user picks into samples with `source: "voice"`.

### Requirement 3: One shared label source for organ labels

**User Story:** As a reader of anything the twin made, I want the same words for the same organ on every screen, so that I can trust what a label means.

#### Acceptance Criteria

1. THE Label_Source SHALL be one module that exports the Organ_Label text for each Organ and each Mode, with exactly these meanings: EAR (transcribe-diarize), GUT (chat parser), MEMORY (embeddings), MEMORY offline (word overlap), TONGUE (stylometry), MOUTH (gpt-5.4-mini), MOUTH offline (stitched from your phrases), VOICE BOX (stock voice, not yours), HEART (live room).
2. THE Label_Source SHALL return text in sentence case, and every screen SHALL render it with the `label` CSS class so that the uppercase form comes from CSS.
3. WHEN the Mode is `"offline"`, THE Label_Source SHALL return the offline Organ_Label for MOUTH and for MEMORY.
4. THE Doppel SHALL import Organ_Label text only from the Label_Source and SHALL contain no other hand-written Organ_Label strings in `app/` or `components/`.
5. THE Label_Source SHALL be a pure module with no browser or server imports, so that `npm test` can import it under `node --test`.
6. THE `ORGANS` array in `lib/organs.ts` SHALL list exactly the seven Organs with ids `ear`, `gut`, `memory`, `tongue`, `mouth`, `voicebox` and `nerves`, and the Organ_Strip, the landing page and every Organ_Label SHALL use those same names.
7. WHEN a promise wrapped by `using(id, work)` resolves with `mode: "offline"`, THE Organ_Strip SHALL mark that Organ as "stand-in".
8. WHEN a client call falls back in the browser after a network failure, THE client SHALL call `pulse(id, ms, true)` so that the Organ_Strip marks the Organ as "stand-in".

### Requirement 4: Every output shows the organ that made it

**User Story:** As someone reading text, a number or audio the twin produced, I want to see which organ made it and whether it ran offline, so that nothing machine-made passes as human by accident.

#### Acceptance Criteria

1. WHEN the Draft_Screen shows drafts, THE Draft_Screen SHALL show the MOUTH Organ_Label next to them, and SHALL show the offline MOUTH Organ_Label and an "offline" tag when the response Mode is `"offline"`.
2. WHEN the Draft_Screen or the Inbox_Screen shows a likeness score, THE screen SHALL show the TONGUE Organ_Label next to the score.
3. WHEN the Inbox_Screen shows a twin reply, THE Inbox_Screen SHALL show the MOUTH Organ_Label for the Mode of that reply, and SHALL mark a reply sent by the twin with the text "sent by your twin".
4. WHEN the Anatomy_Screen shows the voice description in `Twin.voiceNotes`, THE Anatomy_Screen SHALL show the MOUTH Organ_Label for the Mode that produced the notes.
5. WHEN the Feed_Screen shows a transcript, THE Feed_Screen SHALL show the EAR Organ_Label, and SHALL tag the transcript as a stored transcript when the Mode is `"offline"`.
6. WHEN the Feed_Screen shows parsed chat messages, THE Feed_Screen SHALL show the GUT Organ_Label.
7. WHEN the Draft_Screen shows the list of past messages the memory pulled, THE Draft_Screen SHALL show the MEMORY Organ_Label, using the offline MEMORY Organ_Label when no embedding vector was used.
8. WHEN a Room_Page or the Solo_Game reveals a round, THE screen SHALL stamp the twin answer as the twin with the Organ_Label for the Mode that wrote it, and SHALL stamp the other answer with the human's name.
9. WHILE a Room_Page is open, THE Room_Page SHALL show a footer saying that the twin's answers are written by an AI from the host's past messages and that the room deletes itself at its expiry time.
10. THE Room_Service SHALL return the Mode of each twin answer in `RoundPublic`, so that the reveal can show the right Organ_Label. This fails today (see OI-2).
11. THE Doppel SHALL show the Mode of every output that has one, and SHALL NOT hide the offline Mode.

### Requirement 5: Copy adds the "drafted with Doppel" line

**User Story:** As a user who pastes a draft into a chat, I want the copied text to say Doppel drafted it, so that the person who reads it is not misled about who wrote it.

#### Acceptance Criteria

1. WHEN the user taps Copy on a draft, THE Draft_Screen SHALL write the draft text, then a new line, then the Copy_Line "drafted with Doppel" to the clipboard.
2. THE Draft_Screen SHALL show, on or next to the Copy button and before the tap, that the copied text ends with the Copy_Line.
3. THE Draft_Screen SHALL append the Copy_Line on every copy and SHALL NOT offer a control that removes it. This fails today (see OI-3).
4. WHEN the user has edited a draft in its textarea, THE Draft_Screen SHALL copy the edited text followed by the Copy_Line.
5. IF the browser blocks clipboard access, THEN THE Draft_Screen SHALL show a notice telling the user to long-press the draft to copy it.
6. WHEN a copy succeeds for a non-demo twin, THE Draft_Screen SHALL add one to `draftsCopied` in the stored stats.

### Requirement 6: Stock voices only, and no stored audio

**User Story:** As a user, I want read-aloud to use a voice that is clearly not mine, and I want my voice notes to leave no trace on the server, so that nobody can mistake the machine for me.

#### Acceptance Criteria

1. WHEN a request reaches the Speak_Route, THE Speak_Route SHALL accept a JSON body with exactly the keys `text` and `voice`, where `text` is 1 to 600 characters and `voice` is a Stock_Voice.
2. IF the body of a Speak_Route request has any key other than `text` and `voice`, THEN THE Speak_Route SHALL respond with status 400. This fails today (see OI-7).
3. IF `voice` is not a Stock_Voice, THEN THE Speak_Route SHALL respond with status 400 and the code `voice_invalid`.
4. THE Doppel SHALL accept no reference audio, custom voice id or other input that conditions speech on the user's voice, and SHALL NOT send the user's audio to a speech synthesis model.
5. WHEN the Speak_Route returns audio, THE Speak_Route SHALL set the header `x-doppel-label` to `synthetic stock voice` and `cache-control` to `no-store`.
6. WHEN the user starts read-aloud on the Draft_Screen, THE Draft_Screen SHALL show the VOICE BOX Organ_Label before audio plays and for as long as audio plays. The text shown before playback exists today, and the text while playing fails today (see OI-8).
7. IF the Speak_Route answers with a non-OK status or the request fails, THEN THE Draft_Screen SHALL show a notice that the voice box is offline and that the drafts still work.
8. WHEN a request reaches the Transcribe_Route, THE Transcribe_Route SHALL read the audio into memory, send it to the model, and SHALL NOT write it to disk, Blob storage or Postgres.
9. IF an audio upload to the Transcribe_Route is larger than 8 MB, THEN THE Transcribe_Route SHALL respond with status 413 and the code `too_large`.
10. IF an audio upload has a MIME type that is not in the route's `EXT` table, THEN THE Transcribe_Route SHALL respond with status 415 and the code `unsupported_audio`.

### Requirement 7: One-tap delete of everything

**User Story:** As a user who changed my mind, I want to delete everything in one tap, so that nothing of me is left on this device or on the server.

#### Acceptance Criteria

1. THE Settings_Screen SHALL show a delete control labelled "Delete my twin and all data" together with a list of what is stored on this device and on the server.
2. THE Shell SHALL link to the Settings_Screen from its header twin chip on every page under `app/(app)/`, so that the delete control is two taps away.
3. THE landing page SHALL link to the Settings_Screen with the text "Privacy and delete".
4. THE Consent_Screen, the error page and the not-found page SHALL each give a path to the delete control that takes at most two taps in total. This fails today (see OI-9).
5. WHEN the user taps the delete control, THE Wipe_Service SHALL send `DELETE /api/rooms/{code}` with the body `{ hostToken }` for every entry in `doppel.rooms.v1`, in parallel.
6. WHEN every room request has settled, THE Wipe_Service SHALL remove every localStorage key that starts with `doppel.` and SHALL clear sessionStorage.
7. WHEN the Wipe_Service removes the keys, THE Wipe_Service SHALL notify the store subscribers so that mounted components re-render without the data.
8. WHEN a room delete answers with a 2xx status or 404, THE Wipe_Service SHALL count the room as deleted.
9. IF a room delete fails because the network is down or the server answers with another status, THEN THE Wipe_Service SHALL still remove the local data, because the room deletes itself at its expiry time.
10. WHILE the Wipe_Service runs, THE Settings_Screen SHALL disable the delete control and show "Deleting…".
11. WHEN the Wipe_Service finishes, THE Settings_Screen SHALL show a status message that says the data is gone, with the count of rooms deleted on the server when that count is above zero.
12. WHEN the Wipe_Service finishes and no room delete failed, THE Doppel SHALL return the user to the landing page, with no Doppel data left in the browser. Today the user must tap "Back to the start" (see OI-10).
13. IF one or more rooms could not be deleted on the server, THEN THE Settings_Screen SHALL tell the user how many rooms remain and that they delete themselves within 24 hours. This fails today (see OI-10).
14. WHEN the Wipe_Service finishes, THE Doppel SHALL hold no `doppel.consent.v1`, `doppel.twin.v1`, `doppel.rooms.v1` or `doppel.stats.v1` key, so the Replacement meter reads zero and the Feed_Screen shows the consent gate again.
15. WHEN a request reaches `DELETE /api/rooms/[code]`, THE Room_Service SHALL compare the supplied host token with the stored SHA-256 hash in constant time, delete the room and its rounds when they match, and respond with 403 `not_host` when they do not match.
16. IF the room code is malformed or the room does not exist, THEN THE Room_Service SHALL respond with 404 `room_not_found`.
17. THE Room_Service SHALL set the expiry of each room to 24 hours after creation, SHALL filter every room read with `expires_at > now()`, and SHALL delete expired rooms before it creates a new room.
18. THE Room_Service SHALL store the host token only as the hash `sha256("doppel-host:" + token)`.

### Requirement 8: Rate limits, daily cap and offline answers

**User Story:** As the person paying for the models, I want limits per visitor and per day, and I want the app to keep working past the limit, so that a spike cannot spend the budget and nobody sees an error.

#### Acceptance Criteria

1. WHEN a Model_Route calls `limitModel(req, weight)`, THE Rate_Limiter SHALL count `weight` calls against three windows: `CAPS.ipPerMinute` (20) per IP per minute, `CAPS.ipPerDay` (300) per IP per day, and `CAPS.globalPerDay` (6,000) across all visitors per UTC day.
2. THE Doppel SHALL pass weight 1 from the draft, voice, embed and room answer routes, and weight 3 from the Speak_Route and the Transcribe_Route.
3. WHEN `limitRoomCreate(req)` runs, THE Rate_Limiter SHALL allow `CAPS.roomsPerHour` (6) room creations per IP per hour.
4. IF `limitRoomCreate(req)` reports `rooms_hour`, THEN `POST /api/rooms` SHALL respond with status 429 and the code `rate_limited`.
5. THE Rate_Limiter SHALL hold every limit number in `CAPS` and nowhere else.
6. THE Rate_Limiter SHALL return `{ ok: false, reason }` with `reason` equal to `ip_minute`, `ip_day`, `global_day` or `rooms_hour` when a window is exceeded.
7. IF the draft route is over a limit or the model key is missing, THEN THE draft route SHALL respond with status 200, `mode: "offline"` and three drafts from `lib/fallback.ts`.
8. IF the embed route is over a limit or the model key is missing, THEN THE embed route SHALL respond with status 200, an empty `vectors` array and `mode: "offline"`.
9. IF the voice route is over a limit or the model key is missing, THEN THE voice route SHALL respond with status 200, `mode: "offline"` and a description built by `fallbackVoiceNotes`.
10. IF the room answer route is over a limit or the model key is missing, THEN THE Room_Service SHALL write the twin answer from `lib/fallback.ts` and the route SHALL respond with status 200.
11. IF the Speak_Route is over a limit, THEN THE Speak_Route SHALL respond with status 429 and the code `rate_limited`, and IF the model key is missing or the call fails, THEN THE Speak_Route SHALL respond with status 503 and the code `offline`.
12. IF the Transcribe_Route is over a limit, THEN THE Transcribe_Route SHALL respond with status 429 and the code `rate_limited`, and IF the model key is missing or the call fails, THEN THE Transcribe_Route SHALL respond with status 503 and the code `offline`.
13. IF a model call times out after the limit in `TIMEOUTS` (chat 12 s, embed 10 s, tts 20 s, transcribe 45 s) or returns an unusable body, THEN THE route SHALL return its Offline_Answer.
14. IF the browser cannot reach `/api/draft`, THEN THE client function `draft()` in `lib/client.ts` SHALL build the drafts in the browser with `fallbackDrafts` and return `mode: "offline"`.
15. IF Neon cannot be reached, THEN THE Rate_Limiter SHALL count in memory per server instance with `CAPS.memPerMinute` (10) per minute and `CAPS.memPerDay` (100) per day and SHALL apply no global cap.
16. THE Rate_Limiter SHALL key counters by IP_Hash, which is the SHA-256 of `"doppel-ip:" + client IP` cut to 32 hex characters, and SHALL NOT store the raw IP address.
17. THE IP_Hash SHALL include a salt that changes every UTC day, so that a stored hash cannot be linked to the same visitor on another day. This fails today (see OI-4).
18. THE Rate_Limiter SHALL delete rows from the `hits` table whose `window_end` is more than one hour in the past, on about 2 percent of database-backed calls.
19. WHEN a Model_Route answers offline, THE client SHALL show the Mode to the user through the Organ_Label and the Organ_Strip.
20. IF the Transcribe_Route answers 429, THEN THE Feed_Screen SHALL tell the user to try again tomorrow or paste text, and WHERE the user opened the sample voice note, THE Feed_Screen SHALL show the stored transcript of the sample with an offline tag.

### Requirement 9: Server logs never carry message text

**User Story:** As a user, I want my messages kept out of server logs, so that pasting something private is safe.

#### Acceptance Criteria

1. THE Server_Logger SHALL write only these values: route name, Mode, status code, latency in milliseconds, offline reason (`no_key`, `rate_limited`, `daily_cap`, `timeout`, `bad_output`), counts, and room code.
2. THE Server_Logger SHALL NOT write message text, incoming messages, drafts, questions, answers, transcripts, voice descriptions, any part of a TwinBrief, raw IP addresses, host tokens, API keys, request headers or raw model response bodies.
3. WHEN a model call or an unexpected route error is logged, THE Server_Logger SHALL write the error `name` and the HTTP status only, and SHALL NOT write `error.message`. This fails today (see OI-5).
4. THE Server_Logger SHALL write through one helper in `lib/server/` whose parameter type allows only the values in criterion 1. This fails today (see OI-5).
5. THE json helper in `lib/server/http.ts` SHALL set `cache-control: no-store` on every JSON response, and the Speak_Route SHALL set it on audio responses.
6. THE Doppel SHALL NOT send a user identifier to the model provider, and the request bodies built in `lib/server/ai.ts` SHALL contain no field that identifies the visitor.
7. THE Doppel SHALL read `AZURE_FOUNDRY_KEY`, `AZURE_FOUNDRY_RESOURCE` and `DATABASE_URL` only in `lib/server/` files, and no secret SHALL carry the `NEXT_PUBLIC_` prefix.
8. THE first statement of every file in `lib/server/` SHALL be `import "server-only"`. This fails today (see OI-6).
9. IF a request body is larger than the byte cap passed to `readJson`, THEN THE route SHALL respond with status 413 and the code `too_large`.
10. THE Settings_Screen SHALL describe logging, storage and IP handling only in ways that the code makes true.

## Open issues

Each open issue is a place where the code breaks a rule in `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`. The requirement above states the rule. `design.md` records the planned change and `tasks.md` has one Fix task for each.

- **OI-1: No shared label source (Requirements 3.1, 3.4, 4.1, 4.2, 4.4, 4.5, 4.6, 4.7).** Rule 5 says every output shows its organ, from the table in `.kiro/steering/voice-and-tone.md`. `lib/organs.ts` holds names and technologies but no Organ_Label strings. Each screen writes its own wording, for example "written by MOUTH gpt-5.4-mini" on the Draft_Screen and "twin · mouth" on the Inbox_Screen. The likeness meter shows "like Mara" with no TONGUE label. The memory list has no MEMORY label. `Twin.voiceNotes` has no Mode field, so the Anatomy_Screen cannot show the offline variant.
- **OI-2: The reveal stamp always names the model (Requirements 4.8, 4.10).** `components/Guess.tsx` defaults `twinBy` to `gpt-5.4-mini`, and neither the Room_Page nor the Solo_Game passes a different value. When the twin answer was written offline, the stamp still names the model. `RoundPublic` has no Mode field. This breaks rules 5 and 8.
- **OI-3: The copy line is optional and worded differently (Requirements 5.1, 5.2, 5.3).** Rule 6 says copy appends a new line and "drafted with Doppel", and the button says so before the tap. The Draft_Screen appends `\n· drafted with my Doppel`, lets the user switch it off with a checkbox, and the button just says "Copy".
- **OI-4: The IP hash has no daily salt (Requirement 8.17).** Rule 14 says IPs are stored as a SHA-256 hash with a daily salt. `ipHash()` in `lib/server/http.ts` uses the fixed prefix `doppel-ip:`, so the same visitor has the same hash every day.
- **OI-5: Logs use `error.message` and there is no log helper (Requirements 9.3, 9.4).** The "Server logging" section says to log `err.name` and the HTTP status only, because SDK and driver messages can echo the prompt. Six calls write `e.message` (`app/api/speak`, `app/api/embed`, `app/api/transcribe`, `lib/server/ai.ts` twice, and `handle()` in `lib/server/http.ts`, which writes up to 200 characters of any unexpected error). The `privacy-grep` hook expects `lib/server/log.ts`, which does not exist.
- **OI-6: `lib/server/*` files lack `import "server-only"` (Requirement 9.8).** `.kiro/steering/tech.md` requires it and the `privacy-grep` hook checks it. None of the six files has it. Adding the `server-only` package needs a written reason, per the stack rule on new dependencies.
- **OI-7: The Speak_Route ignores extra keys (Requirements 6.1, 6.2).** Rule 15 says any other key returns 400. The route validates `text` and `voice` and silently ignores everything else.
- **OI-8: Read-aloud is announced before playback but not while it plays (Requirement 6.6).** Rule 7 says the stock voice is announced before and while it plays. The Draft_Screen shows a fixed sentence under the drafts and changes the button to "Speaking…", but shows no VOICE BOX label tied to the playing draft.
- **OI-9: Delete is not within two taps from every screen (Requirement 7.4).** Rule 10 says the delete control is reachable from every screen in at most two taps. The Consent_Screen, `app/error.tsx` and `app/not-found.tsx` sit outside the Shell and link only to `/` or `/play`, so the delete control is three or more taps away.
- **OI-10: Delete does not return to the landing page and hides failed room deletes (Requirements 7.12, 7.13).** Rule 10 says the app returns to the landing page with nothing left. The Settings_Screen waits for a tap on "Back to the start", and `wipeAll()` reports only the count of rooms deleted, so the user cannot tell that a room is still on the server.
