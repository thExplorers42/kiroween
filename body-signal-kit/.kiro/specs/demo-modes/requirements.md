# Requirements: demo modes

## Introduction

Judges and most first-time visitors open the apps on a laptop with no usable camera torch and no wish to sleep next to it. Each app has a demo mode that feeds deterministic synthetic sensor data through the same pipeline as live input. The demo must show the product working within 15 s and must be honest: it is always labelled as a demo and its numbers come from the real code, not from a script of fake results.

## Requirement 1: one pipeline

**User story:** As a judge, I want the demo to run the real signal code, so that what I see is what a phone user gets.

### Acceptance criteria

1.1 WHEN an app starts in demo mode THE SYSTEM SHALL call `startSession(app, 'demo', ...)`, so the demo source feeds the same pipeline instance type as live mode.
1.2 THE SYSTEM SHALL generate demo data only with `PpgSynth` or `NightSynth` from `@bsk/engine`, seeded with `mulberry32`.
1.3 THE SYSTEM SHALL NOT contain hard-coded results for the demo, such as a fixed BPM list or a fixed event list, anywhere in app code.

## Requirement 2: entry and labelling

**User story:** As a visitor, I want to find the demo in one tap and always know I am watching one, so that I am not misled.

### Acceptance criteria

2.1 WHEN the intro screen shows THE SYSTEM SHALL offer the demo as a visible button: "Try the demo" in second heartbeat and "Play sample night" in night watch.
2.2 WHEN a sensor error occurs THE SYSTEM SHALL make the demo the main button on the error screen.
2.3 WHEN the URL has `?demo=1` THE SYSTEM SHALL start the demo on load without a permission prompt.
2.4 WHILE a demo runs THE SYSTEM SHALL show a `DEMO` badge in second heartbeat and `SAMPLE TAPE` in night watch on every screen, including the result card, the evidence tape and the printed summary.
2.5 WHEN a demo session is saved THE SYSTEM SHALL store it with `mode: 'demo'` and the history SHALL label it "Demo" or "Sample".

## Requirement 3: second heartbeat demo pulse

**User story:** As a judge, I want the demo pulse to show the full exercise story, so that I see the phantom lock in without a camera.

### Acceptance criteria

3.1 WHEN the demo starts THE SYSTEM SHALL emit synthetic camera frames at 30 frames per second from `PpgSynth` with seed 72.
3.2 THE SYSTEM SHALL drive the synthetic heart rate with a fixed curve: 72 bpm until the paced phase starts, easing to 65 bpm over the first 60 s of the paced phase, with a breathing-linked swing of plus or minus 3 bpm at 0.1 Hz during the paced phase, and 66 bpm in the after phase.
3.3 THE SYSTEM SHALL include one 2 s motion artifact 40 s into the paced phase, so the dash and "Hold still" hint appear once.
3.4 WHEN the demo session completes THE SYSTEM SHALL show, through the real pipeline, a baseline within 3 bpm of 72, an after reading within 3 bpm of 66, a phantom start of 64 and at least 30 s in step.
3.5 WHEN the URL has `speed=N` with N from 1 to 8 THE SYSTEM SHALL advance synthetic time N times faster than wall time, for automated verification. The default is 1.

## Requirement 4: night watch sample night

**User story:** As a judge, I want to watch a whole sample night in under a minute, so that I see snores, pauses, clips and the report.

### Acceptance criteria

4.1 WHEN "Play sample night" is tapped THE SYSTEM SHALL generate `SAMPLE_NIGHT` (about 1106 s, 18 min 26 s, of audio) with `NightSynth` seed 1031 at 8000 Hz, in the browser, with no audio files.
4.2 THE SYSTEM SHALL process it at 40 times real time by default, so it finishes in about 28 s, with a progress bar and a fast-forward look on the viewfinder.
4.3 WHILE the sample night plays THE SYSTEM SHALL show the VHS clock running from 02:13:00 on the sample date so events get believable clock times.
4.4 WHEN the sample night ends THE SYSTEM SHALL open the evidence tape with exactly 3 possible breathing pauses of about 21, 27 and 14 s, at least 60 snore events, and playable clips.
4.5 THE SYSTEM SHALL produce the same events at any processing speed from 1 to 200 times real time.
4.6 WHEN the user taps "Stop" during the sample night THE SYSTEM SHALL show the tape for the part processed so far.

## Requirement 5: performance

**User story:** As a judge on an ordinary laptop or phone, I want the demo to stay smooth, so that the product feels finished.

### Acceptance criteria

5.1 WHILE the sample night processes at 40 times real time THE SYSTEM SHALL keep each processing slice under 12 ms so the page stays responsive.
5.2 WHILE the demo pulse runs THE SYSTEM SHALL draw traces at the display refresh rate without dropping synthetic frames.

## Requirement 6: deterministic fixtures for tests

**User story:** As a developer, I want the demo generators to double as test fixtures, so that demo and tests can never disagree.

### Acceptance criteria

6.1 THE SYSTEM SHALL export the demo heart-rate curve and the sample-night script from one module each, imported by both the app and the tests.
6.2 WHEN the same seed and script are used THE SYSTEM SHALL produce identical samples on every run.
6.3 WHEN `npm test` runs THE SYSTEM SHALL check the outcomes in 3.4 and 4.4 against the real pipelines without timers.
