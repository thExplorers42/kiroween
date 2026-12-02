# Requirements: family messages

## Introduction

The answering machine's blinking red light meant "someone has something for you". Here it means the same thing. A family member records a short voice message or types text on the dashboard. The device light starts blinking. The spirit announces "Your daughter left you a message" and plays the recording, or reads the text aloud. The family sees when it was played.

Family voice messages are the only audio the product stores. They are recorded on purpose by the family, capped at 400 KB, and deleted 7 days after they are played.

## Glossary

- **Message**: a row in `messages`, `kind` is `"text"` or `"voice"`.
- **Relation**: how the sender relates to the elder, chosen by the sender, for example daughter, son, granddaughter, grandson, friend, carer, neighbour.
- **Played**: `played_at` is set when the device finishes playing the message in full.

## Requirement 1: leave a text message

**User story:** As a family member, I want to type a message for my parent, so that the spirit says it to them in their language.

### Acceptance criteria

1. WHEN a family member submits a text message THE SYSTEM SHALL require a sender name of 1 to 40 characters, a relation from the list, and text of 1 to 280 characters.
2. WHEN a valid text message is submitted THE SYSTEM SHALL store it with `kind = "text"` and `played_at = null`.
3. THE SYSTEM SHALL read the text exactly as written, in the voice of the current spirit, and SHALL NOT translate or rewrite it.
4. IF the text contains a URL or more than 280 characters THEN THE SYSTEM SHALL reject it with a plain explanation.

## Requirement 2: record a voice message

**User story:** As a family member, I want to record my own voice, so that my parent hears me, not a machine.

### Acceptance criteria

1. WHEN a family member taps Record THE SYSTEM SHALL request microphone permission and record with MediaRecorder up to 30 seconds, showing a countdown.
2. WHEN 30 seconds pass THE SYSTEM SHALL stop recording automatically.
3. WHEN recording stops THE SYSTEM SHALL let the family member play it back, discard it, or send it.
4. WHEN the family member sends a recording THE SYSTEM SHALL upload it with sender name and relation, and the server SHALL store it in `messages.audio` (bytea) with `audio_mime` and `kind = "voice"`.
5. IF the upload is larger than 400 KB or the mime type is not audio/webm, audio/ogg, or audio/mp4 THEN THE SYSTEM SHALL reject it with HTTP 413 or 415 and a plain message.
6. THE SYSTEM SHALL record at a bitrate that fits 30 seconds under 400 KB (target 64 kbps Opus or AAC).
7. THE SYSTEM SHALL NOT send family voice messages to any transcription model.

## Requirement 3: message light on the device

**User story:** As an elder, I want a light that tells me someone left a message, so that I know without being told.

### Acceptance criteria

1. WHILE one or more messages are unplayed THE SYSTEM SHALL blink the red message light once per second and show the word "MESSAGE" and the count on the LCD.
2. WHILE the user agent reports reduced motion THE SYSTEM SHALL glow the light steadily instead of blinking.
3. WHILE no message is unplayed THE SYSTEM SHALL turn the light off.
4. THE SYSTEM SHALL check for new messages every 60 seconds and on each heartbeat.
5. WHEN a new message arrives and the device is idle THE SYSTEM SHALL have the spirit announce it once: "Your {relation} left you a message. Tap the red light to hear it."

## Requirement 4: playback

**User story:** As an elder, I want to tap the light and hear my family, so that I feel close to them.

### Acceptance criteria

1. WHEN the elder taps the message light THE SYSTEM SHALL play unplayed messages oldest first.
2. WHEN each message starts THE SYSTEM SHALL have the spirit say "Your {relation}, {from}, left you a message" in the station language.
3. WHEN the message is a voice message THE SYSTEM SHALL fetch `/api/household/[code]/messages/[id]/audio` and play it with the reels spinning.
4. WHEN the message is a text message THE SYSTEM SHALL speak it through `/api/tts` with the browser fallback, and show the text on screen.
5. WHEN a message has played in full THE SYSTEM SHALL PATCH it as played and post a `message_played` event with only the message id.
6. IF playback fails THEN THE SYSTEM SHALL leave the message unplayed and say the spirit will try again later.
7. WHEN the elder taps the light and nothing is unplayed THE SYSTEM SHALL replay the most recent played message that still exists.
8. WHILE a message is playing THE SYSTEM SHALL pause VAD.

## Requirement 5: played receipt

**User story:** As a family member, I want to know when my message was heard, so that I am not left wondering.

### Acceptance criteria

1. THE SYSTEM SHALL list the household's messages from the last 7 days on the dashboard with sender, kind, sent time, and status.
2. WHILE a message is unplayed THE SYSTEM SHALL show "Waiting on the machine".
3. WHEN a message is played THE SYSTEM SHALL show "Played at {local time}".
4. WHEN Web Push is enabled THE SYSTEM SHALL send a notification "Your message was played" once per message.

## Requirement 6: retention

**User story:** As an elder's family, we want recordings to disappear after they are heard, so that nothing sensitive piles up.

### Acceptance criteria

1. WHEN the daily cron runs THE SYSTEM SHALL delete the audio of voice messages played more than 7 days ago.
2. WHEN the daily cron runs THE SYSTEM SHALL delete messages of any kind that are unplayed and older than 30 days.
3. WHEN a household is deleted THE SYSTEM SHALL delete all its messages.
4. THE SYSTEM SHALL serve audio only to requests that carry the matching household code.
