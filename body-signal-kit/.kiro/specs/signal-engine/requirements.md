# Requirements: signal engine

## Introduction

`@bsk/engine` is the shared base for every body-signal app in the kit. It captures camera and microphone input on the device, turns it into uniform streams, runs causal filters, peak and event detection, extracts audio features, records sessions, stores them locally and runs apps defined with `defineApp`. Success means a new app is a definition object plus UI. The clap counter in `examples/clap-counter/` proves this in under 40 lines.

## Requirement 1: camera capture

**User story:** As an app developer, I want a camera source that reduces each frame to mean color over a region, so that I can build an optical signal without handling video.

### Acceptance criteria

1.1 WHEN an app calls `cameraSource({ facing, torch, roi, grid }).start(push)` THE SYSTEM SHALL request a video stream with the given facing mode.
1.2 WHEN a video frame is available THE SYSTEM SHALL draw the region of interest into a canvas of `grid` pixels (default 24 by 18) and push one `CameraFrame` with `t` in seconds since start, mean `r`, `g`, `b` and the standard deviation of luma `lumaStd`.
1.3 WHEN `torch` is true AND the track reports torch support THE SYSTEM SHALL turn the torch on and set `torchSupported` to true.
1.4 IF the track does not support torch THEN THE SYSTEM SHALL keep capturing and leave `torchSupported` false so the app can tell the user to find light.
1.5 WHEN `stop()` is called THE SYSTEM SHALL stop every track and push no more frames.
1.6 IF permission is refused, no camera exists or the page is not a secure context THEN THE SYSTEM SHALL reject `start` with a `SensorError` whose `code` is `'denied'`, `'unavailable'` or `'insecure'`.
1.7 WHEN `fingerCoverage(frame)` is called THE SYSTEM SHALL return a value from 0 to 1 that is high only when the frame is red-dominant, bright and uniform.

## Requirement 2: microphone capture

**User story:** As an app developer, I want microphone audio as small 8 kHz blocks, so that overnight analysis is cheap on a phone.

### Acceptance criteria

2.1 WHEN an app calls `micSource().start(push)` THE SYSTEM SHALL request mono audio with echo cancellation, noise suppression and auto gain control turned off.
2.2 WHILE the source runs THE SYSTEM SHALL low-pass and decimate the input to `sampleRate` (default 8000 Hz) inside an AudioWorklet and push `AudioBlock`s of `blockSize` samples (default 800, 100 ms).
2.3 THE SYSTEM SHALL set each block's `t` to the number of output samples before it divided by `sampleRate`, so block times never drift from the sample count.
2.4 IF the AudioContext starts suspended THEN THE SYSTEM SHALL try to resume it during `start`.
2.5 IF microphone permission is refused THEN THE SYSTEM SHALL reject `start` with a `SensorError` with code `'denied'`.

## Requirement 3: streaming signal processing

**User story:** As an app developer, I want tested causal filters, resampling, peaks and spectra, so that both apps measure signals the same way.

### Acceptance criteria

3.1 WHEN `bandpass(30, 0.7, 3.5)` processes a unit 1.2 Hz sine THE SYSTEM SHALL keep its RMS above 0.6 over the last 10 s.
3.2 WHEN the same filter processes a unit 0.1 Hz drift or a unit 10 Hz tone THE SYSTEM SHALL reduce its RMS to below 0.02.
3.3 WHEN a `Biquad` receives a constant offset as its first input THE SYSTEM SHALL start from steady state and not ring.
3.4 WHEN `detrend` is applied to a linear ramp THE SYSTEM SHALL return values within 1e-9 of zero.
3.5 WHEN `UniformResampler` receives samples with timing jitter THE SYSTEM SHALL output samples exactly `1/fs` apart, by linear interpolation.
3.6 IF the gap between two input samples is longer than `maxGap` (default 0.5 s) or time goes backwards THEN THE SYSTEM SHALL restart the output grid at the new sample.
3.7 WHEN `PeakDetector` runs THE SYSTEM SHALL never emit two peaks closer than `refractory` seconds and SHALL ignore maxima below `thresholdRatio` (default 0.3) times the amplitude reference, which is the larger of the 90th percentile of absolute amplitude over `window` seconds and half the maximum absolute amplitude over that window. WHEN `setRefractory` is called THE SYSTEM SHALL use the new spacing from then on, and `PulseEstimator` SHALL adapt it between 0.28 and 0.75 s from the spectral beat interval.
3.8 WHEN `spectralPeak` runs on 10 s of a tone inside `[lo, hi]` THE SYSTEM SHALL return its frequency within 0.02 Hz and an SNR above 10.
3.9 WHEN `EventDetector` gets a score above `on` THE SYSTEM SHALL open an event, keep it open while the score is at or above `off`, bridge dips shorter than `bridge` seconds, and emit it on close only if its length is within `[minDuration, maxDuration]`.
3.10 WHEN `RollingPercentile` gets a stream with short loud bursts THE SYSTEM SHALL report the quiet level, not the bursts.

## Requirement 4: optical pulse estimation

**User story:** As an app developer, I want one pulse estimator that turns camera intensity into BPM with an honest quality grade, so that apps never show a number they cannot trust.

### Acceptance criteria

4.1 WHEN `PulseEstimator.push({ t, value, placement })` is called THE SYSTEM SHALL return zero or more `PulseFrame`s at the uniform rate `fs` (default 30 Hz). Each frame carries `wave` (0.7 to 3.5 Hz, used for beat detection) and `shape` (0.5 to 8 Hz, for drawing the pulse with its upstroke and notch).
4.2 WHEN synthetic fingertip PPG at 52, 72, 96 or 130 bpm is processed for 30 s THE SYSTEM SHALL report BPM within 3 bpm and label `good`.
4.3 WHEN the true rate slows from 72 to 62 bpm at 0.5 bpm per second THE SYSTEM SHALL end within 3 bpm of 62.
4.4 WHILE less than 6 s of signal has been processed THE SYSTEM SHALL label quality `searching` and report `bpm: null`.
4.5 IF the label is `poor` THEN THE SYSTEM SHALL report `bpm: null`. WHEN a known cause applies (placement below 0.35, motion, a faint spectral signal or disagreeing beat and spectral rates) THE SYSTEM SHALL list a plain-language hint for it. A `poor` frame can carry no hint when none of those causes applies, for example when only beat-to-beat regularity is low, so apps must not assume `hints` is non-empty.
4.6 WHEN raw intensity jumps by more than 4% of its slow mean THE SYSTEM SHALL treat the next 1.5 s as motion, reduce quality and add the hint "Hold still".
4.7 IF `placement` stays below 0.35 THEN THE SYSTEM SHALL report `bpm: null` and the hint "Cover the lens and light fully".

## Requirement 5: audio features and clips

**User story:** As an app developer, I want standard per-hop audio features and a clip buffer, so that I can describe and keep sounds without writing DSP.

### Acceptance criteria

5.1 WHEN `FeatureExtractor.push(t, hop)` is called THE SYSTEM SHALL return `db` (dBFS of the hop), `lowRatio` (share of 50 to 4000 Hz energy that is in 50 to 500 Hz), `centroid` in Hz and `periodicity` from 0 to 1 for pitch lags of 60 to about 307 Hz (26 to 134 samples at 8000 Hz).
5.2 WHEN snoring from `NightSynth` is analysed THE SYSTEM SHALL report a higher `lowRatio` and a lower `centroid` than plain breathing from the same synth.
5.3 WHEN `AudioRing.slice(start, end)` is called THE SYSTEM SHALL return samples for that absolute time range, clipped to what is still buffered.
5.4 WHEN `encodeWav` is called THE SYSTEM SHALL return a 16-bit mono PCM WAV `Blob` with a valid 44-byte header, normalising quiet clips by at most +24 dB.

## Requirement 6: sessions and local storage

**User story:** As a user, I want sessions and clips kept only on my phone and easy to delete, so that I can trust the app with body data.

### Acceptance criteria

6.1 WHEN a session runs THE SYSTEM SHALL let the pipeline add events with `recorder.event(t, kind, data)` and series points with `recorder.point(name, t, value, every)`, keeping at most one point per `every` seconds.
6.2 WHEN `openLocalStore(name)` succeeds THE SYSTEM SHALL keep sessions and blobs in IndexedDB object stores `sessions` and `blobs`.
6.3 IF IndexedDB is missing or fails to open THEN THE SYSTEM SHALL return a memory store with `persistent: false`.
6.4 WHEN `clear()` is called THE SYSTEM SHALL delete every session and blob the app stored.
6.5 THE SYSTEM SHALL contain no network calls anywhere in `engine/src`.

## Requirement 7: wake lock

**User story:** As a user running an overnight session, I want the screen to stay on, so that the browser keeps listening.

### Acceptance criteria

7.1 WHEN `holdWakeLock` is called and the API exists THE SYSTEM SHALL hold a screen wake lock and report `active: true`.
7.2 WHEN the page becomes visible after the browser released the lock THE SYSTEM SHALL request it again.
7.3 IF the API is missing THEN THE SYSTEM SHALL resolve with `supported: false` instead of throwing.

## Requirement 8: app definition API

**User story:** As an app developer, I want to describe an app with one `defineApp` call, so that a new app is mostly config and UI.

### Acceptance criteria

8.1 WHEN `defineApp({ id, name, sensor, live, demo, pipeline, wakeLock })` is called THE SYSTEM SHALL return the definition with full type inference for frame, output, summary and params types.
8.2 WHEN `startSession(app, 'demo', params, handlers)` is called THE SYSTEM SHALL feed the demo source into the same pipeline that live mode uses.
8.3 WHEN the pipeline calls `ctx.emit(out)` THE SYSTEM SHALL pass `out` to `handlers.onOutput`.
8.4 WHEN `stop()` is called THE SYSTEM SHALL stop the source, release the wake lock, await `pipeline.finish()` and return the `SessionRecord`, and repeated calls SHALL return the same promise.
8.5 IF the live source fails to start THEN THE SYSTEM SHALL stop it and reject with a `SensorError` so the UI can offer demo mode.

## Requirement 9: proof of reuse, the clap counter

**User story:** As a developer reading the README, I want a complete third app in under 40 lines, so that I believe the engine is reusable.

### Acceptance criteria

9.1 THE SYSTEM SHALL include `examples/clap-counter/main.ts` that defines a mic app with `defineApp` and counts claps using only `FeatureExtractor`, `RollingPercentile` and `EventDetector` from the engine.
9.2 WHEN the clap counter pipeline receives the default synthetic script (5 broadband transients of about 20 ms, far above room tone, about 2.5 s apart) THE SYSTEM SHALL count 5.
9.3 WHEN it receives 10 s of synthetic snoring and breathing with no claps THE SYSTEM SHALL count 0.
9.4 THE SYSTEM SHALL keep `main.ts` at 40 lines or fewer, excluding the shared HTML shell.
