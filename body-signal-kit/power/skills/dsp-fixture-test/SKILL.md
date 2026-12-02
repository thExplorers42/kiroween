---
name: dsp-fixture-test
description: Add or change a signal-processing primitive in the body-signal engine together with a known-answer fixture test.
---
# Add a DSP primitive with a fixture test

1. Write the primitive as a streaming class with `push()` and `reset()`, in `engine/src/signal/` or `engine/src/audio/`. Seconds and Hz as units; no allocation per sample.
2. Export it from `engine/src/index.ts`.
3. In `engine/test/<module>.test.ts`, feed it synthetic input with a known answer:
   - filters: sines inside and outside the band, assert RMS after the transient;
   - rate estimators: `PpgSynth({ heartRate: () => bpm })` for several rates;
   - event detectors: `NightSynth` with a script, compare against `truth`.
4. Include at least one negative case and one edge case (start-up, dropout, silence).
5. Run `npm -w @bsk/engine test`. Do not loosen an existing tolerance to make a change pass; fix the primitive or explain why the spec changed.
