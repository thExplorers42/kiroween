# Requirements: second heartbeat

## Introduction

Second heartbeat is a 2-minute calm-down exercise with a camera pulse reading before and after. A phantom heartbeat appears a little slower than your pulse and is the biofeedback target: you breathe with its guide at 6 breaths a minute and watch your own beat drift toward it. Opening line: "Something else's heart is in the room. Slow down until you match it." It runs on `@bsk/engine` (`cameraSource`, `PulseEstimator`, `startSession`) and stores sessions only on the phone.

## Requirement 1: start and permission

**User story:** As a first-time user, I want to know what will happen and why the camera is needed, so that I can start without worry.

### Acceptance criteria

1.1 WHEN the app opens THE SYSTEM SHALL show a dark screen with one faint beating trace, the opening line, a "Start" button, a "Try the demo" button and the wellness line from `health-copy.md`.
1.2 WHEN the user taps "Start" THE SYSTEM SHALL show one screen that says to cover the rear camera and light with a fingertip and that frames never leave the phone, then request the camera.
1.3 IF the camera is refused or unavailable THEN THE SYSTEM SHALL say so in one sentence and offer "Try the demo" as the main button.
1.4 IF the page is opened with `?demo=1` THEN THE SYSTEM SHALL start demo mode without a permission prompt.

## Requirement 2: finger placement and live pulse

**User story:** As a user, I want clear feedback while I place my finger, so that I get a reading quickly.

### Acceptance criteria

2.1 WHEN the camera starts in fingertip mode THE SYSTEM SHALL use the rear camera, request the torch, and read the center 50% of the frame.
2.2 IF the torch is not supported THEN THE SYSTEM SHALL say "Your phone's light can't be turned on here. Sit near a lamp so light shines through your fingertip."
2.3 WHILE the session runs THE SYSTEM SHALL draw the pulse wave, mark each detected beat, and show the BPM, the quality label and the first hint from `PulseEstimator`.
2.4 WHILE `bpm` is `null` THE SYSTEM SHALL show a dash in place of the number.
2.5 IF the label is not `fair` or `good` for 30 s after the camera starts THEN THE SYSTEM SHALL show "Still no clear pulse. Try a warmer finger, press lightly, or try the demo."

## Requirement 3: the calm-down session

**User story:** As someone who needs to come down fast, I want a short guided session with a before and after reading, so that I can see whether slow breathing changed my pulse.

### Acceptance criteria

3.1 WHEN the quality label has been `fair` or `good` for 3 s in a row THE SYSTEM SHALL start a 20 s baseline phase.
3.2 WHEN the baseline phase ends THE SYSTEM SHALL start a 120 s paced phase with the phantom heart and the breathing guide.
3.3 WHEN the paced phase ends THE SYSTEM SHALL start a 20 s after phase with no breathing guide and the phantom faded out.
3.4 WHEN the after phase ends THE SYSTEM SHALL stop the camera, turn off the torch and show the result card.
3.5 WHILE any phase runs THE SYSTEM SHALL show the phase name and the seconds left.
3.6 WHEN the user taps "Stop" THE SYSTEM SHALL end the session, stop the camera and show a result card with only the phases that finished.
3.7 IF the page becomes hidden during a session THEN THE SYSTEM SHALL stop the camera and mark the session as interrupted.

## Requirement 4: the phantom heart

**User story:** As a user, I want a target heartbeat slightly slower than mine, so that I have something concrete to slow down toward.

### Acceptance criteria

4.1 WHEN the paced phase starts THE SYSTEM SHALL set the phantom tempo to the baseline BPM minus 8, rounded, and not below 48 bpm.
4.2 IF the baseline had less than 10 s of `fair` or `good` signal THEN THE SYSTEM SHALL start the phantom at 64 bpm and mark the comparison as unavailable.
4.3 WHILE the paced phase runs THE SYSTEM SHALL draw the phantom trace in a second color under the user's trace and pulse a phantom heart icon at the phantom tempo.
4.4 WHILE the paced phase runs THE SYSTEM SHALL compute the user's pulse as the mean of non-null BPM values over the last 10 s, one full breath cycle.
4.5 WHEN that 10 s mean is within 3 bpm of the phantom tempo AND the label is `fair` or `good` THE SYSTEM SHALL count the second as in sync and show "In step".
4.6 WHEN the user has been in sync for 15 s in a row THE SYSTEM SHALL lower the phantom tempo by 3 bpm, but not below the baseline minus 18 or below 48 bpm.
4.7 WHEN the user turns on "Hear the other heart" THE SYSTEM SHALL play a soft low thump at the phantom tempo, generated with Web Audio, and it SHALL be off by default.

## Requirement 5: breathing guide

**User story:** As a user, I want a simple visual breathing rhythm, so that I can breathe at about 6 breaths a minute without counting.

### Acceptance criteria

5.1 WHILE the paced phase runs THE SYSTEM SHALL show a ring that grows for 4 s with the word "In" and shrinks for 6 s with the word "Out".
5.2 THE SYSTEM SHALL keep the guide in time with the session clock so that 120 s contains exactly 12 cycles.
5.3 WHEN reduced motion is preferred THE SYSTEM SHALL replace the ring animation with a filling bar and the same words.
5.4 THE SYSTEM SHALL show "If you feel dizzy, stop and breathe normally." under the guide.

## Requirement 6: honest result

**User story:** As a user, I want an honest before and after card, so that I know what changed and how much to trust it.

### Acceptance criteria

6.1 WHEN the session ends THE SYSTEM SHALL show the baseline BPM and the after BPM, each as the median of non-null BPM values in that phase, each with its quality grade.
6.2 IF either phase had less than 10 s of `fair` or `good` signal THEN THE SYSTEM SHALL show "Not enough clean signal to compare" and no difference.
6.3 WHEN both phases have enough signal THE SYSTEM SHALL show the difference as a signed whole number, for example "7 bpm lower", without saying the exercise caused it.
6.4 THE SYSTEM SHALL show the seconds in step out of 120 and the phantom's start and end tempo.
6.5 THE SYSTEM SHALL show the accuracy line from `health-copy.md` on the result card.

## Requirement 7: quick pulse check

**User story:** As a user, I want just a pulse reading sometimes, so that I don't have to do the whole exercise.

### Acceptance criteria

7.1 WHEN the user taps "Just check my pulse" THE SYSTEM SHALL run only a 20 s reading and show the median BPM with its grade, or a dash if there was less than 10 s of clean signal.

## Requirement 8: forehead beta

**User story:** As a user without a usable rear camera, I want to try the front camera, so that I can still use the app with lower accuracy.

### Acceptance criteria

8.1 WHEN the user picks "Forehead (beta)" THE SYSTEM SHALL use the front camera, show an oval guide, and read a box 30% wide and 12% tall starting 12% from the top of the frame.
8.2 WHILE forehead mode runs THE SYSTEM SHALL show a BPM only when the label is `good`, and label the screen "Beta, less accurate than a fingertip".

## Requirement 9: history and privacy

**User story:** As a user, I want to see past sessions and delete them, so that I keep control of my data.

### Acceptance criteria

9.1 WHEN a session ends THE SYSTEM SHALL save its record with `openLocalStore('second-heartbeat')`, including mode, phases completed and the result numbers.
9.2 WHEN the user opens history THE SYSTEM SHALL list sessions newest first with date, before, after and seconds in step, and label demo sessions "Demo".
9.3 WHEN the user confirms "Delete everything" THE SYSTEM SHALL call `clear()` and show an empty history.
9.4 IF storage is not persistent THEN THE SYSTEM SHALL say "Sessions will not be kept in this window."
9.5 THE SYSTEM SHALL make no network request after the first page load.
