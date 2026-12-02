---
name: new-sensor-app
description: Create a new on-device sensor app (camera or microphone) on the body-signal engine with defineApp, a deterministic demo source, a fixture test and a minimal UI.
---
# Build a new sensor app on the body-signal engine

## Step 1: Decide the signal
Write down, in one sentence each: the sensor (`camera` or `mic`), the quantity you measure, its frequency band in Hz, and what event or number the user sees. If it is a health measurement, read `dev.kiro/steering/health-claims.md` first.

## Step 2: Write the demo source first
Make a synthetic source with the same frame type as the live sensor (`CameraFrame` or `AudioBlock`), seeded with `mulberry32`. Script the ground truth (when events happen, what the true rate is) and expose it, like `NightSynth.truth`. This is the fixture for your tests and the demo mode for users without permissions.

## Step 3: Define the app
```ts
import { defineApp, micSource, FeatureExtractor, EventDetector, RollingPercentile } from '@bsk/engine';

export const myApp = defineApp<AudioBlock, MyOutput>({
  id: 'my-app', name: 'My app', sensor: 'mic',
  live: () => micSource({ sampleRate: 8000, blockSize: 800 }),
  demo: () => mySyntheticSource({ seed: 1 }),
  pipeline: ({ emit, recorder }) => {
    // build the stateful pipeline once per session, then push frames through it
    return { push(block) { /* features -> detector -> emit(...) */ } };
  },
});
```
Use engine primitives instead of new DSP code. Record events with `recorder.event(t, kind, data)`.

## Step 4: Fixture test
Run the pipeline over the synthetic source in a vitest test and compare against the scripted truth with a stated tolerance. Add a negative case (a segment where nothing should be detected).

## Step 5: UI and states
Start with `startSession(app, 'live' | 'demo', params, { onOutput })`. Cover: permission denied (offer demo), warming up, poor quality (hide the number), result, empty history. Store results with `openLocalStore(app.id)`.

## Step 6: Verify
`npm test` at the kit root, then walk the demo mode at 390 px wide.

Reference: `examples/clap-counter/main.ts` is a complete app in about 40 lines.
