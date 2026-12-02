---
inclusion: always
---

# @bsk/engine (the skeleton)

The shared engine of the body-signal kit. Two apps (`../apps/second-heartbeat`, `../apps/night-watch`) and one example (`../examples/clap-counter`) import it through `src/index.ts` only.

DSP conventions for everything in this folder:
#[[file:../.kiro/steering/signal-processing.md]]

## Rules
- Nothing in `src/signal`, `src/audio` or `src/demo` touches the DOM or the network. Browser APIs live only in `src/capture`, `src/runtime/wakelock.ts` and `src/storage`.
- A change to a public signature is a change to three consumers: run `npm run typecheck` at the kit root, not just here.
- Every exported primitive has a known-answer fixture test in `test/`. Synthetic data comes from `PpgSynth`, `NightSynth` or `mulberry32`.
- `PulseEstimator` returns `bpm: null` when its two estimators disagree by more than 10 bpm or the quality is poor. Do not weaken this: the apps' honesty depends on it.
