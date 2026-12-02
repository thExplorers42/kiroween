# Requirements: quiet house detection

## Introduction

A house that is normally full of voice (talking on the phone, the radio, the elder chatting to the cat) and suddenly goes silent for hours can be a sign something is wrong. The device listens for the presence of voice, not its content: it counts seconds of voice per minute on the device and sends only that number. The family dashboard turns those counts, dose confirmations, and heartbeats into a house status (calm, watch, alert) and sends Web Push alerts.

Every rule is explainable. The dashboard shows each rule as one plain sentence the family can read and tune, for example "Alert me if no voice is heard for 4 hours between 8:00 and 21:00".

## Glossary

- **VAD**: voice activity detection in `lib/vad.ts`, using a WebAudio `AnalyserNode` energy threshold in the speech band.
- **Voice count**: voiced seconds in one minute, 0 to 60, posted as a `voice` event.
- **Waking hours**: from `wake_hour` (default 8) to `sleep_hour` (default 21) local time.
- **Quiet window**: `quiet_hours` (default 4) hours with no voice count above zero.
- **Online**: a heartbeat within the last 10 minutes.

## Requirement 1: on-device voice counting

**User story:** As an elder, I want the device to notice that the house is alive without recording me, so that I keep my privacy.

### Acceptance criteria

1. WHILE the device is awake and has microphone permission THE SYSTEM SHALL sample microphone energy at least 10 times per second on the device.
2. THE SYSTEM SHALL count a second as voiced when speech-band energy exceeds an adaptive threshold (noise floor plus margin) for at least 300 ms within that second.
3. WHEN a minute ends with a voice count above zero THE SYSTEM SHALL post one `voice` event with `{ seconds }`.
4. THE SYSTEM SHALL NOT send, store, or record audio samples for VAD.
5. WHILE the spirit is speaking or a message is playing THE SYSTEM SHALL pause VAD.
6. IF microphone permission is denied THEN THE SYSTEM SHALL post heartbeats with `{ mic: false }` and the dashboard SHALL say voice detection is off.

## Requirement 2: heartbeat and online status

**User story:** As a family member, I want to know the device is on, so that silence means something.

### Acceptance criteria

1. WHILE the device page is open THE SYSTEM SHALL post a `heartbeat` event every 2 minutes.
2. WHEN the last heartbeat is less than 10 minutes old THE SYSTEM SHALL show the device as online.
3. WHEN the last heartbeat is 10 minutes old or more THE SYSTEM SHALL show the device as offline and the time it was last seen.
4. THE SYSTEM SHALL store at most one heartbeat event per household per 10 minutes and update a `last_seen` value for the rest.

## Requirement 3: quiet rule

**User story:** As a family member, I want to be told when the house has been silent too long during the day, so that I can check on my parent.

### Acceptance criteria

1. WHILE local time is within waking hours WHEN no voice count above zero has been seen for `quiet_hours` hours THE SYSTEM SHALL flag the house as too quiet.
2. THE SYSTEM SHALL count only time within waking hours toward the quiet window, so the night does not trigger an alert at 8:01.
3. WHILE the device is offline THE SYSTEM SHALL NOT flag the house as too quiet, and SHALL show "device offline" instead.
4. WHILE microphone permission is denied THE SYSTEM SHALL NOT flag the house as too quiet.

## Requirement 4: house status

**User story:** As a family member, I want one word that tells me how things are, so that I do not have to read every number.

### Acceptance criteria

1. THE SYSTEM SHALL compute status as alert WHEN any dose is missed today or the house is too quiet.
2. THE SYSTEM SHALL compute status as watch WHEN no alert condition holds and (the device is offline, or a dose is due, or no voice has been heard for half of `quiet_hours` during waking hours).
3. THE SYSTEM SHALL compute status as calm otherwise.
4. THE SYSTEM SHALL return, with the status, the list of plain-sentence reasons that produced it.
5. THE SYSTEM SHALL compute status in pure functions in `lib/status.ts`.

## Requirement 5: explainable, tunable rules

**User story:** As a family member, I want to read and change the alert rules in plain words, so that I trust them and they fit my parent's routine.

### Acceptance criteria

1. THE SYSTEM SHALL show the quiet rule as "Alert me if no voice is heard for {quiet_hours} hours between {wake_hour}:00 and {sleep_hour}:00".
2. THE SYSTEM SHALL show the dose rule as "Alert me if a dose is not confirmed {grace_min} minutes after its time".
3. WHEN a family member edits a number inside a sentence THE SYSTEM SHALL save it to the household and re-evaluate status immediately.
4. THE SYSTEM SHALL accept `quiet_hours` 1 to 12, `wake_hour` 0 to 23, `sleep_hour` 1 to 24 and greater than `wake_hour`, and `grace_min` 15 to 240.
5. THE SYSTEM SHALL show the household timezone next to the rules.

## Requirement 6: dashboard activity view

**User story:** As a family member, I want to see the shape of the day, so that I understand what is normal.

### Acceptance criteria

1. THE SYSTEM SHALL show voiced seconds per local hour for today as bars, with waking hours shaded.
2. THE SYSTEM SHALL show "Last voice heard" as a relative time and a local clock time.
3. THE SYSTEM SHALL show the status word with its reasons in sentences.

## Requirement 7: alert delivery and timing

**User story:** As a family member, I want a phone notification when the status turns to alert, so that I do not need to keep the dashboard open.

### Acceptance criteria

1. WHEN a family member enables notifications THE SYSTEM SHALL register `public/sw.js`, subscribe with the VAPID public key, and store the subscription in `push_subs`.
2. THE SYSTEM SHALL evaluate alerts WHEN the device posts an event or heartbeat, WHEN the dashboard loads state, and WHEN the daily cron runs.
3. WHEN an alert condition is found THE SYSTEM SHALL send Web Push to every subscription of the household and record the key in `alerts_sent`.
4. IF the key already exists in `alerts_sent` THEN THE SYSTEM SHALL NOT send again.
5. THE SYSTEM SHALL use keys `quiet:<YYYY-MM-DD>:<window start HH>` and `missed:<medId>:<HH:MM>:<YYYY-MM-DD>`.
6. IF a push endpoint returns 404 or 410 THEN THE SYSTEM SHALL delete that subscription.
7. THE SYSTEM SHALL state on the dashboard that if the device is off and nobody opens the dashboard, alerts wait for the daily check.
8. WHEN the cron runs THE SYSTEM SHALL require `Authorization: Bearer <CRON_SECRET>`.
