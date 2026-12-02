# Requirements: night watch

## Introduction

Night watch is for people who wonder whether they, or the person next to them, stop breathing at night. The phone listens overnight on the nightstand and keeps only short clips of events. In the morning it shows an evidence tape in found-footage style: a timeline, snore minutes, possible breathing pauses with clock times, clips to play, and a one-page printable summary for a doctor. It includes the STOP-Bang questionnaire with attribution, within its owner's terms. It never diagnoses. It runs on `@bsk/engine` (`micSource`, `FeatureExtractor`, `RollingPercentile`, `EventDetector`, `AudioRing`, `encodeWav`, `holdWakeLock`, `startSession`).

## Requirement 1: before the night

**User story:** As a worried sleeper or partner, I want a short setup that tells me how to place the phone, so that the recording is useful.

### Acceptance criteria

1.1 WHEN the app opens THE SYSTEM SHALL show the intro with "Start tonight's tape", "Play sample night", "STOP-Bang questionnaire (optional)" and the wellness line.
1.2 WHEN the user taps "Start tonight's tape" THE SYSTEM SHALL show a checklist: phone plugged in, on the nightstand within 1 m of the sleeper's head, microphone not covered, other apps closed.
1.3 WHEN the Battery Status API reports the phone is not charging THE SYSTEM SHALL show "Plug in your phone. Listening all night uses a lot of battery."
1.4 WHEN the user confirms the checklist THE SYSTEM SHALL explain in one sentence that sound is analysed on the phone and only short clips are kept, then request the microphone.
1.5 IF the microphone is refused or unavailable THEN THE SYSTEM SHALL say so and offer "Play sample night".

## Requirement 2: listening

**User story:** As a sleeper, I want the phone to keep listening all night with a dark screen, so that I get a full tape.

### Acceptance criteria

2.1 WHEN listening starts THE SYSTEM SHALL hold a screen wake lock and show the viewfinder from `found-footage-ui.md`.
2.2 IF the wake lock is not supported THEN THE SYSTEM SHALL say "Keep this page open and set your screen to never turn off while charging."
2.3 WHEN the user taps "Dim screen" THE SYSTEM SHALL cover the screen with a 92% black layer except the REC dot and clock, and tap anywhere SHALL undo it.
2.4 WHILE listening THE SYSTEM SHALL compare wall time with audio sample time every 60 s, and IF they differ by more than 5 s THEN THE SYSTEM SHALL record a `gap` event with the missing clock range.
2.5 WHEN the page becomes visible after being hidden THE SYSTEM SHALL request the wake lock again and resume the AudioContext.
2.6 WHEN the user taps "Stop and see the tape" THE SYSTEM SHALL stop the microphone, release the wake lock, save the session and open the evidence tape.

## Requirement 3: snore events

**User story:** As a user, I want snoring marked on the tape, so that I can see when and how much I snored.

### Acceptance criteria

3.1 WHILE listening THE SYSTEM SHALL compute features for every 100 ms block and track the noise floor as the 10th percentile of block dB over the last 60 s.
3.2 WHEN a block is at least 10 dB above the floor AND its low-band ratio is at least 0.55 AND its centroid is at most 900 Hz AND its periodicity is at least 0.3 THE SYSTEM SHALL count it as snore-like.
3.3 WHEN snore-like blocks form a run that lasts 0.4 to 4 s, closing when the level falls below floor plus 6 dB for more than 0.2 s, THE SYSTEM SHALL record a `snore` event with start, end and peak level.
3.4 THE SYSTEM SHALL count a minute of the night as a snore minute when it contains at least 3 snore events.

## Requirement 4: possible breathing pauses

**User story:** As a user, I want quiet gaps after steady breathing sounds marked carefully, so that I have something specific to show a doctor without being told I am ill.

### Acceptance criteria

4.1 WHILE listening THE SYSTEM SHALL record breathing-sound events: any run 6 dB or more above the floor lasting 0.3 to 4 s.
4.2 THE SYSTEM SHALL treat breathing as rhythmic when the last 30 s hold at least 3 breathing-sound events whose onset intervals are 2 to 10 s with a coefficient of variation of 0.35 or less.
4.3 WHEN rhythmic breathing is followed by at least 10 s with every block less than 3 dB above the floor AND the silence ends with a block 15 dB or more above the floor within 120 s of the last breathing sound THE SYSTEM SHALL record a `possible-pause` event from the end of the last breathing sound to the start of the loud sound.
4.4 IF a sound between 6 and 15 dB above the floor ends the silence THEN THE SYSTEM SHALL NOT record a possible pause.
4.5 IF the silence lasts more than 120 s THEN THE SYSTEM SHALL NOT record a possible pause.
4.6 WHEN a possible pause is shown anywhere THE SYSTEM SHALL show its clock time, its length in whole seconds and the line "This could also be you turning over or a quiet room."

## Requirement 5: clips

**User story:** As a user, I want to hear what happened, so that I can judge for myself and play it to a doctor.

### Acceptance criteria

5.1 WHILE listening THE SYSTEM SHALL keep the last 150 s of 8 kHz audio in memory and nothing older, except saved clips.
5.2 WHEN a snore event closes THE SYSTEM SHALL save a clip from 1 s before to 1 s after it, at most 6 s.
5.3 WHEN a possible pause is recorded THE SYSTEM SHALL wait 4 s, then save a clip from 4 s before the pause to 4 s after it. IF that is longer than 20 s THEN THE SYSTEM SHALL save the first 6 s and the last 6 s joined by 0.4 s of silence and mark the clip as shortened.
5.4 THE SYSTEM SHALL keep at most 40 snore clips per night: the first 3 in each hour and the loudest of the rest. It SHALL keep up to 60 possible pause clips.
5.5 THE SYSTEM SHALL store clips as WAV blobs in IndexedDB with `openLocalStore('night-watch')` under the key `clip:<sessionId>:<eventIndex>`.
5.6 WHEN the user taps an event THE SYSTEM SHALL open a clip sheet with a waveform, play and pause, the event line and, for pauses, the careful wording.

## Requirement 6: evidence tape (morning report)

**User story:** As a user, I want a clear morning summary that looks like recovered footage, so that I can understand the night at a glance.

### Acceptance criteria

6.1 WHEN a session ends THE SYSTEM SHALL show the tape header with date, start and end clock times and `MIC 01`.
6.2 THE SYSTEM SHALL show listening time, snore minutes, snore events, possible breathing pauses, the longest pause, and possible pauses per hour of listening as a plain count.
6.3 THE SYSTEM SHALL show a timeline with one row per hour, ticks for snores, amber blocks for possible pauses and hatched blocks for gaps.
6.4 THE SYSTEM SHALL show the tape log with one line per event and per gap, grouped by hour.
6.5 THE SYSTEM SHALL show the signposting block from `health-copy.md` on every report, and move it to the top when there were 5 or more possible pauses per hour of listening.
6.6 IF the night had less than 60 minutes of listening THEN THE SYSTEM SHALL add "Short recordings say little about a whole night. Try a full night."

## Requirement 7: printable summary for a doctor

**User story:** As a user going to a doctor, I want one printed page with the facts, so that the conversation starts from evidence.

### Acceptance criteria

7.1 WHEN the user taps "Print for my doctor" THE SYSTEM SHALL open `#/summary` and call `window.print()`.
7.2 THE SYSTEM SHALL fit the summary on one A4 or US Letter page in plain black on white with no found-footage effects.
7.3 THE SYSTEM SHALL include the date and listening window, the summary numbers, an hourly bar chart, the first 20 possible pauses with clock time and length, the STOP-Bang score with attribution if entered, the signposting block, and "Recorded with Night watch, a wellness tool, not a medical device."
7.4 THE SYSTEM SHALL NOT include any name, age or other identity field unless the user typed it into the optional "Name on summary" field, which is not saved.

## Requirement 8: STOP-Bang

**User story:** As a user, I want a standard screening questionnaire next to my recording, so that my doctor sees a tool they know.

### Acceptance criteria

8.1 THE SYSTEM SHALL show the attribution from `health-copy.md` wherever STOP-Bang appears.
8.2 WHILE written permission from University Health Network has not been recorded in `README.md` THE SYSTEM SHALL use link-out mode: a button that opens www.stopbang.ca in a new tab, with a note that it leaves the app, and a field to enter the score from 0 to 8.
8.3 WHEN permission has been recorded AND the build flag `VITE_STOPBANG_INAPP` is `true` THE SYSTEM SHALL show the 8 questions in-app with the wording from www.stopbang.ca, unchanged.
8.4 WHEN a score is known THE SYSTEM SHALL show "Your STOP-Bang score is N out of 8", the band on the questionnaire's scale (0 to 2 low, 3 to 4 intermediate, 5 to 8 high), and the signposting block.
8.5 WHEN in-app answers are given THE SYSTEM SHALL also apply the authors' rule that a score of 2 or more on the first 4 questions plus male sex, BMI over 35 or a large neck puts the result in the high band.
8.6 THE SYSTEM SHALL store the score with the session only, and never combine it with recording counts into one number.

## Requirement 9: history and privacy

**User story:** As a user, I want past tapes kept on the phone and easy to delete, so that I stay in control.

### Acceptance criteria

9.1 WHEN the user opens "Tapes" THE SYSTEM SHALL list nights newest first with date, listening time, snore minutes and possible pauses, labelling demo tapes "Sample".
9.2 WHEN the user deletes a tape THE SYSTEM SHALL delete its session and all blobs with prefix `clip:<sessionId>:`.
9.3 WHEN the user confirms "Delete everything" THE SYSTEM SHALL call `clear()`.
9.4 THE SYSTEM SHALL make no network request after the first page load, except the user-initiated navigation to www.stopbang.ca in link-out mode, which sends no data from the app.
