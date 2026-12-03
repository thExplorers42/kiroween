# Requirements Document

## Status after the December 2026 rebuild

Family messages are now called treats. Text and voice notes, the 400 KB limit and the retention rules still hold. The message light on the tablet was replaced by the Treats sheet on her phone, and the dashboard composer is `components/family/LeaveMessage.tsx`.

## Introduction

The answering machine's blinking red light meant "someone has something for you". Here it means the same thing. A family member leaves a message on the dashboard: text, a voice clip of up to 30 seconds, or both in one message. The red message light on the device lights up. The elder presses the light, the spirit says who the message is from, and the machine plays the clip or reads the text aloud. The family dashboard shows whether each message is still waiting or has been played.

Family voice clips are the only audio the product stores. They are recorded on purpose by the family, capped at 400 KB, and cleared 7 days after they are played.

This document was reconciled against the built code. Criteria the code does not meet are kept and marked with a **Known gap** note. Assumptions made during reconciliation:

- "Message" means one row in `messages`. A row may carry text, audio, or both (there is no `kind` column; the kind is derived from `hasAudio` and `text`).
- Times are shown in the household timezone and follow the household clock, which includes the demo `clockOffsetMin`.
- "Idle" means the device phase is not `speaking`, `listening` or `thinking`.

## Glossary

- **System**: the House Spirit web app as a whole (Dashboard, Device, Messages_API, store and Cron).
- **Dashboard**: the family page at `/family/[code]`, rendered by `components/family/FamilyDashboard.tsx`.
- **Device**: the grandparent page at `/home/[code]`, rendered by `components/machine/Device.tsx` and `Machine.tsx`.
- **Messages_API**: the routes under `app/api/household/[code]/messages`.
- **Message_Store**: the `messages` methods of `lib/store.ts` (Neon and in-memory).
- **Message**: a row in `messages` with `from_name`, `relation`, `text`, optional `audio` and `audio_mime`, `duration_sec`, `created_at`, `played_at`.
- **Relation**: one of the eight values in `RELATIONS` in `lib/types.ts`: daughter, son, granddaughter, grandson, niece, nephew, friend, family.
- **Message_Light**: the red LED button on the Device labelled with the `messages` string from `lib/i18n.ts`.
- **Unplayed**: a Message whose `played_at` is null.
- **Played**: a Message whose `played_at` is set by the Device after the whole message finished playing.
- **Spirit**: the voice persona of the current station, defined in `lib/spirits.ts`.
- **Cron**: the daily route `/api/cron/check`.
- **Haunt_Tier**: the value of `html[data-haunt]`, one of `full`, `calm`, `off`.

## Requirements

### Requirement 1: Leave a text message

**User Story:** As a family member, I want to type a message for my parent, so that the spirit reads it to them in their language.

#### Acceptance Criteria

1. WHEN a valid POST with `Content-Type: application/json` and a body of `{ fromName, relation, text }` is sent to Messages_API, THE Messages_API SHALL respond with HTTP 201, store a Message with `played_at` null and `audio` null, and return it as `{ message }`.
2. IF a POST to Messages_API carries neither non-empty `text` nor an audio file, THEN THE Messages_API SHALL respond with HTTP 400 and the error "Write something or record a voice message".
3. THE Messages_API SHALL trim `fromName` and cut it to 40 characters, and SHALL trim `text` and cut it to 500 characters.
4. IF the submitted `relation` is not in `RELATIONS`, THEN THE Messages_API SHALL store the Message with relation `family`.
5. WHEN the Device plays a text-only Message, THE Device SHALL show the exact stored text as the caption and speak the exact stored text without translating or rewriting it.
6. IF Messages_API receives more than 20 POST requests from one client IP within one hour, THEN THE Messages_API SHALL respond with HTTP 429.
7. THE Dashboard SHALL limit the message text box to 500 characters and show a live count in the form "n / 500".

**Known gap (1.3, 1.4):** The first draft required a sender name of 1 to 40 characters, a relation chosen from a list that included carer and neighbour, a 280-character limit, and rejection of text with a URL. The code accepts an empty name (the spirit then announces only the relation), maps an unknown relation to `family` without an error, allows 500 characters, and does not reject URLs. The relation list has eight values and does not include carer or neighbour. The requirement now states what is built. Rejecting URLs and requiring a name are open tasks, not met behaviour.

### Requirement 2: Record a voice message

**User Story:** As a family member, I want to record my own voice, so that my parent hears me, not a machine.

#### Acceptance Criteria

1. WHEN a family member presses "Record a voice message" in `VoiceRecorder.tsx`, THE Dashboard SHALL request microphone access and start a MediaRecorder recording with a visible countdown starting at 30 seconds.
2. WHEN 30 seconds of recording have elapsed, THE Dashboard SHALL stop the recording automatically.
3. WHEN a recording stops, THE Dashboard SHALL show an audio player for preview, a "Record again" action and a "Remove" action.
4. IF a recording is shorter than 0.6 seconds or larger than 400 KB (409,600 bytes), THEN THE Dashboard SHALL discard it and show an explanatory message.
5. WHEN the family member sends a recording, THE Dashboard SHALL POST multipart form data with the fields `fromName`, `relation`, `text`, `durationSec` and `audio` to Messages_API, and THE Messages_API SHALL store the audio in `messages.audio` with `audio_mime` and the clamped `duration_sec` (0 to 60).
6. IF an uploaded audio file is larger than 409,600 bytes, THEN THE Messages_API SHALL respond with HTTP 413 and the error "Voice message is too long. Keep it under 30 seconds.".
7. IF an uploaded audio file has a MIME type (parameters removed) other than audio/webm, audio/ogg, audio/mp4, audio/mpeg, audio/aac, audio/x-m4a or audio/wav, THEN THE Messages_API SHALL respond with HTTP 415.
8. THE Dashboard SHALL request a MediaRecorder bitrate of 48,000 bits per second.
9. IF the browser has no MediaRecorder, THEN THE Dashboard SHALL show a note that voice messages are unavailable and keep the text box usable.
10. IF microphone permission is denied, THEN THE Dashboard SHALL show a note naming the blocked microphone and keep the text box usable.
11. THE System SHALL not contain any route that sends a stored family voice clip to a transcription model.

**Known gap (2.8):** The first draft asked for 64 kbps. The recorder uses 48 kbps, which keeps 30 seconds well under 400 KB. The requirement now matches the code.

**Known gap (2.1, 2.4, 2.5, 2.6, 2.7):** No automated test covers the recorder, the 413 path or the 415 path. These behaviours are built but unverified by tests.

### Requirement 3: Message light on the device

**User Story:** As an elder, I want a light that tells me someone left a message, so that I know without being told.

#### Acceptance Criteria

1. WHILE at least one Message in the latest 20 messages is Unplayed, THE Message_Light SHALL show a lit red LED and the count of Unplayed messages, and THE Device LCD SHALL show the text "MSG n" where n is that count.
2. WHILE at least one Message is Unplayed and Haunt_Tier is `full`, THE Message_Light LED SHALL alternate between lit and dim with a period of 1.1 seconds.
3. WHILE at least one Message is Unplayed and Haunt_Tier is `calm` or `off`, THE Message_Light LED SHALL stay lit without animation.
4. WHILE no Message is Unplayed, THE Message_Light SHALL show the dim LED, no count, and THE Device LCD SHALL show the station frequency instead of "MSG n".
5. WHILE the Device page is visible, THE Device SHALL reload the household state, including messages, every 20 seconds.
6. WHEN the Device wakes with at least one Unplayed Message, THE Spirit SHALL append the line from `messagesWaiting(n)` to its greeting.
7. WHEN a new Message arrives while the Device is idle and awake, THE Spirit SHALL announce it once without a tap.
8. WHEN the user agent reports `prefers-reduced-motion: reduce` or `prefers-contrast: more` and the elder has not stored a Haunt_Tier choice, THE System SHALL set Haunt_Tier to `off` before first paint.

**Known gap (3.7):** The first draft required an unprompted announcement ("Your {relation} left you a message. Tap the red light to hear it."). The code only announces waiting messages inside the greeting when the Device wakes. Not built.

**Known gap (3.5):** The first draft said every 60 seconds and on each heartbeat. The code polls every 20 seconds (`POLL_MS`) only while the page is visible, and a heartbeat does not trigger a reload. The requirement now matches the code.

**Known gap (3.1, 3.4):** The first draft said the LCD shows the word "MESSAGE". The code shows "MSG n". No automated test covers the light, the LCD line or the tier behaviour.

### Requirement 4: Playback

**User Story:** As an elder, I want to press the light and hear my family, so that I feel close to them.

#### Acceptance Criteria

1. WHEN the elder presses the Message_Light while no message is playing, THE Device SHALL play the Unplayed messages in ascending `created_at` order.
2. WHEN each Message starts, THE Spirit SHALL say the `messageIntro(relation, name)` line in the station language, or `messageIntroNoName(relation)` when `from_name` is empty.
3. WHEN the Message has audio, THE Device SHALL fetch `/api/household/[code]/messages/[id]/audio`, play it, show the sender as the caption label, and set the phase to `speaking` so the reels spin.
4. WHEN the Message has audio and text, THE Spirit SHALL speak the text after the audio finishes.
5. WHEN the Message has text and no audio, THE Spirit SHALL speak the text through `/api/tts` (with the browser speechSynthesis fallback) and THE Device SHALL show the text on screen.
6. WHEN a Message has finished playing without being stopped, THE Device SHALL POST `/api/household/[code]/messages/[id]/played`, and THE Messages_API SHALL set `played_at` to the household time and add a `message_played` event whose data is `{ messageId }` and nothing else.
7. WHEN the same Message is marked played a second time, THE Messages_API SHALL leave `played_at` unchanged and add no second `message_played` event.
8. WHEN the last Unplayed Message has finished, THE Spirit SHALL say the `messagesDone` line.
9. WHEN the elder presses the Message_Light and no Message is Unplayed, THE Spirit SHALL say the `noMessages` line.
10. WHEN the elder presses the Message_Light while messages are playing, THE Device SHALL stop playback and leave the current and later Messages Unplayed.
11. WHILE a Message is playing, THE Device SHALL mute the voice activity counter so that played audio is not counted as voice.
12. IF the audio of a Message fails to load or play, THEN THE Device SHALL leave that Message Unplayed.
13. WHEN the elder asks to hear messages and the chat reply carries the action `play_messages`, THE Device SHALL start the same playback as pressing the Message_Light.

**Known gap (4.9):** The first draft said a press with nothing unplayed replays the most recent played message. The code says there are no new messages and replays nothing. Not built.

**Known gap (4.12):** The code awaits `playUrl` but ignores its result, so a failed audio clip is still marked played. This contradicts the first draft and is a defect, not just a missing feature. Open task.

**Known gap (4.11):** The code mutes the counter through the `speaking` phase; it does not stop the counter. The wording now says mute.

**Known gap (4.6, 4.7):** The first draft used PATCH on `/messages`. The code uses POST on `/messages/[id]/played`. No automated test covers either route. A non-numeric `[id]` is passed to the store as NaN.

### Requirement 5: Played receipt

**User Story:** As a family member, I want to know when my message was heard, so that I am not left wondering.

#### Acceptance Criteria

1. THE Dashboard SHALL list the most recent 20 messages of the household, newest first, each with the sender name and relation, the sent time, and a status line.
2. WHILE a listed Message is Unplayed, THE Dashboard SHALL show the status "Waiting on the machine".
3. WHEN a listed Message has `played_at`, THE Dashboard SHALL show "Played" followed by the time formatted in the household timezone.
4. WHERE a listed Message has audio, THE Dashboard SHALL show an audio player that loads the clip on demand.
5. WHEN the Dashboard sends a Message successfully, THE Dashboard SHALL show "Sent. The red light is blinking on {elder}'s machine." and reload the household state.
6. WHEN the Device marks a Message played and the family has a Web Push subscription, THE System SHALL send one push notification "Your message was played" for that Message.
7. THE Dashboard status hero SHALL state in a sentence whether the machine's red light is on, with the count of unplayed messages.

**Known gap (5.1):** The first draft said "last 7 days". The code lists the latest 20 messages regardless of age (the Dashboard state loads 20; `GET /messages` loads 30). The requirement now says 20.

**Known gap (5.6):** Not built. Marking a message played writes a `message_played` event only. `lib/push.ts` has no played receipt, and a family with push on is told nothing. Open task.

### Requirement 6: Retention and access

**User Story:** As an elder's family, we want recordings to disappear after they are heard, so that nothing sensitive piles up.

#### Acceptance Criteria

1. WHEN the Cron runs against Postgres, THE Message_Store SHALL set `audio` to null for every Message whose `played_at` is more than 7 days before the current database time.
2. WHEN the Cron runs against Postgres, THE Message_Store SHALL delete Messages that are Unplayed and older than 30 days.
3. WHEN a household row is deleted, THE database SHALL delete all Messages of that household through `on delete cascade`.
4. THE audio route SHALL return a clip only when the Message belongs to the household resolved from the code in the URL, and SHALL respond with HTTP 404 otherwise.
5. THE audio route SHALL respond with `Cache-Control: private, no-store`.
6. WHEN the Cron deletes demo households older than 2 days, THE System SHALL also remove their Messages through the cascade in criterion 3.
7. THE Message_Store SHALL return message metadata (`hasAudio`, `audioMime`, `durationSec`) from `listMessages` without the audio bytes.

**Known gap (6.2):** Not built. `cleanup()` only deletes demo households, clears audio of played messages, and deletes events older than 60 days. Unplayed messages are never deleted. Open task.

**Known gap (6.5):** The first draft required `no-store`. The code sends `private, max-age=3600`, so a browser can keep a played clip for an hour. Open task.

**Known gap (6.1):** The in-memory store's `cleanup()` returns zeros and clears nothing, so retention applies on Postgres only. No test covers retention.

**Known gap (6.4):** Access depends on knowing the household code, which is the same trust model as the rest of the product. There is no separate credential for the audio route.
