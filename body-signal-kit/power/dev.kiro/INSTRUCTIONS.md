# body-signal kit

This power helps you build a new app on `@bsk/engine`, the body-signal kit's on-device sensor engine.

## What it covers
- Turning a phone sensor into a stream: `cameraSource` (mean RGB over a region, torch) and `micSource` (8 kHz mono blocks through an AudioWorklet).
- Streaming DSP primitives: `bandpass`, `UniformResampler`, `PeakDetector`, `spectralPeak`, `EventDetector`, `RollingPercentile`, `FeatureExtractor`, `PulseEstimator`.
- Deterministic demo sources (`PpgSynth`, `NightSynth`, seeded `mulberry32`) so every app has a demo mode that works without permissions.
- `defineApp` + `startSession`: a new app is one definition object plus UI.
- Local-only storage (`openLocalStore`) and screen wake lock.

## Where to start
- Ask for a new sensor app and the `new-sensor-app` skill walks through it. The clap counter in `examples/clap-counter/` is the smallest complete example.
- Adding or changing a DSP primitive: follow the `dsp-fixture-test` skill.
- Health wording: read `dev.kiro/steering/health-claims.md` before writing any user-facing copy.
