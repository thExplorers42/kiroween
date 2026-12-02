---
inclusion: fileMatch
fileMatchPattern: ["engine/src/**", "engine/test/**", "examples/**"]
---

# Signal processing conventions

These rules apply to all code in `engine/src`. They exist so that the two apps measure signals the same way and so that a test failure points at one cause.

## Units

- Time is in seconds everywhere: frame timestamps, event `start` and `end`, durations, refractory periods, windows. Convert milliseconds from browser APIs at the capture edge, for example `(performance.now() - t0) / 1000`.
- Frequency is in Hz everywhere, including heart rate inside the engine. Convert to bpm (`hz * 60`) only in `PulseEstimator` output and in app UI.
- Loudness is in dBFS: `20 * log10(rms + 1e-9)`. Thresholds are written as dB above the rolling noise floor, never as absolute dBFS, because phones differ by 20 dB or more.
- Option names say their unit when it is not seconds or Hz: `blockSize` (samples), `grid` (pixels), `thresholdRatio` (fraction).

## Streaming first

- Filters are causal and stateful (`Biquad`, `Cascade`) so they run sample by sample on live data. A `Biquad` primes its state from the first input to avoid a start-up transient on a DC offset.
- Band-pass is a 4th-order Butterworth built as two high-pass and two low-pass biquad sections (Q 0.5412 and 1.3066).
- Every stateful class has `reset()`. Every stream processor has `push(...)` that returns zero or more outputs.
- Offline helpers (`findPeaks`, `filterArray`) wrap the streaming classes. They never implement a second algorithm.

## Order of operations for optical signals

1. Resample to a uniform grid with `UniformResampler` before any filter. Camera frames arrive with jitter and drops. A filter designed for 30 Hz is wrong on 27 Hz input.
2. Normalize by the slow mean (AC over DC) so finger pressure and exposure changes do not change amplitude.
3. Invert, because more blood means less light, so systolic peaks point up.
4. Band-pass 0.7 to 3.5 Hz (42 to 210 bpm).
5. Peaks with a starting refractory period of 0.3 s that `PulseEstimator` then adapts to 0.28 to 0.75 s (0.6 times the spectral beat interval, via `setRefractory`), and an adaptive threshold of 0.35 times the amplitude reference over 4 s. The reference is the larger of the 90th percentile of absolute amplitude and half the maximum. `PeakDetector` itself defaults to a ratio of 0.3; `PulseEstimator` passes 0.35.
6. BPM from the median of cleaned inter-beat intervals, cross-checked against `spectralPeak` over the last 10 s.

## Audio conventions

- The pipeline rate is 8000 Hz mono. The worklet low-passes before it decimates.
- Feature hops are one `AudioBlock` (800 samples, 100 ms). The spectrum uses the last 1024 samples with a Hann window, 7.8 Hz per bin.
- The noise floor is a `RollingPercentile` over the last 60 s (600 hops) of hop dB values. The percentile is chosen per app: the 10th in the clap counter, the 15th in Night Watch.

## Determinism

- Synthetic data uses `mulberry32(seed)` and `gaussian(rand)` from `signal/random.ts`. `Math.random()` is not allowed in `signal/`, `audio/` or `demo/`. The only allowed uses are `newId()` and the timing jitter in the real-time demo wrapper, which tests never use.
- The same seed and script must produce the same samples bit for bit on every run and platform.

## Tests

- Every exported function or class in `signal/`, `audio/` and `demo/` gets at least one fixture test in `engine/test/`.
- A fixture test runs the real code on synthetic input with a known answer: a tone of known frequency, `PpgSynth` at a known heart rate, `NightSynth` with its `truth` list. Assert against the known answer with a stated tolerance, for example "within 3 bpm" or "within 0.02 Hz".
- Do not assert on internal state or snapshot whole arrays. Assert on what a user would see: BPM, quality label, event count, event start within 0.5 s.
- Tests run under Node without a DOM. A test that needs `window` belongs in the Playwright walk, not in vitest.

## Performance

- No allocations inside per-sample loops. Preallocate typed arrays and ring buffers in the constructor.
- Per-frame work that allocates (sorting a percentile window, building a spectrum) runs at most once per second or once per hop, never per sample.
- Use `Float32Array` for audio sample buffers and `Float64Array` for FFT working arrays.
- Known debt to fix when touched: `PeakDetector` and `RollingPercentile` use `Array.shift()` and sort per push. Replace with a ring buffer and a sorted window when the code changes.

## Honest numbers

- A function that cannot give a trustworthy answer returns `null`, not a guess. `PulseEstimator` sets `bpm: null` when quality is below `fair`. The UI shows a dash for `null`.
- Quality is a number from 0 to 1 plus a label and plain-language hints. Keep the weights in one place (`PulseEstimator.compose`) and cover changes with the motion and uncovered-lens fixtures.
