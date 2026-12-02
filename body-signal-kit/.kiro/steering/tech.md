---
inclusion: always
---

# Tech

## Stack

- TypeScript 5 with `strict: true`.
- Engine `@bsk/engine` in `engine/`: plain TypeScript, no framework, no runtime dependencies. Runs in the browser and in vitest under Node.
- Apps: Vite with `@preact/preset-vite` and Preact 10. Hooks and plain props. No state library, router or CSS framework. Hash routes (`#/report`, `#/summary`) are enough.
- Tests: vitest 2 in `engine/test/`, run against deterministic synthetic fixtures.
- Deploy: static Vite builds on Vercel. Two projects, `kiroween-second-heartbeat` and `kiroween-night-watch`.

## Workspace

- `body-signal-kit/package.json` declares npm workspaces `engine` and `apps/*`.
- `@bsk/engine` exports `./src/index.ts` directly. Apps import TypeScript source and Vite compiles it. There is no engine build step.
- Apps import only from `@bsk/engine`, never from deep engine paths.
- Each Vercel project has Root Directory `apps/<app>` and installs from the workspace root, so `engine/` is uploaded with the app.

## Commands, run from `body-signal-kit/`

- `npm install`
- `npm test` runs `npm -w @bsk/engine run test` (vitest once).
- `npm run typecheck` checks the engine and both apps.
- `npm run dev:heartbeat` or `npm run dev:nightwatch`. Run one dev server at a time. This Mac overheats.
- `npm run build` builds both apps.

## Engine API in one screen

- Capture: `cameraSource({ facing, torch, roi, grid })` gives `CameraFrame { t, r, g, b, lumaStd }`. `micSource({ sampleRate: 8000, blockSize: 800 })` gives `AudioBlock { t, samples, sampleRate }`. Both implement `FrameSource<F>` with `start(push)` and `stop()`. Failures become `SensorError` with code `'denied' | 'unavailable' | 'insecure' | 'unknown'`.
- Signal: `bandpass`, `Biquad`, `Cascade`, `UniformResampler`, `PeakDetector`, `spectralPeak`, `EventDetector`, `RollingPercentile`, `PulseEstimator`.
- Audio: `FeatureExtractor` (dB, low-band ratio, centroid, pitch periodicity), `AudioRing`, `encodeWav`, `envelope`.
- Demo: `syntheticPulseSource`, `PpgSynth`, `syntheticNightSource`, `NightSynth`, `SAMPLE_NIGHT`.
- Runtime: `defineApp`, `startSession`, `SessionRecorder`, `holdWakeLock`, `openLocalStore`.

## Browser APIs and where they live

- Browser APIs are used only in `engine/src/capture/`, `engine/src/runtime/`, `engine/src/storage/` and app components. `engine/src/signal/`, `engine/src/audio/` and `engine/src/demo/` stay pure so they run under Node.
- Camera: `getUserMedia` with `facingMode`, torch through `applyConstraints({ advanced: [{ torch: true }] })`, frames read with `requestVideoFrameCallback` when it exists.
- Microphone: echo cancellation, noise suppression and auto gain control turned off. The AudioWorklet is an inline string loaded from a Blob URL.
- Screen Wake Lock through `holdWakeLock`, which asks again when the page becomes visible.
- IndexedDB through `openLocalStore(name)`, one database per app origin. `memoryStore()` is the fallback and reports `persistent: false`.

## Privacy enforced in code

- No `fetch`, `XMLHttpRequest`, `navigator.sendBeacon`, `WebSocket`, `EventSource` or remote `import()` in `engine/src` or `apps/*/src`. The `privacy-guard` hook checks every save. The `privacy-audit` steering file runs a full audit on demand.
- No third-party scripts, fonts or analytics. Fonts are self-hosted in `apps/<app>/public/fonts/`.
- Each app's `vercel.json` sets `Content-Security-Policy: default-src 'self'; connect-src 'self'; media-src 'self' blob:; img-src 'self' data: blob:; worker-src 'self' blob:; script-src 'self' blob:; style-src 'self' 'unsafe-inline'`.
- `Permissions-Policy` allows only what the app needs: `camera=(self)` for second-heartbeat, `microphone=(self)` for night-watch.

## Verification

- Walk each deployed app at 390 by 844 px with the `playwright` MCP server from `.kiro/settings/mcp.json`. `?demo=1` starts demo mode without a permission prompt.
- Check the console for errors, screenshot each screen, and list network requests after first load. The expected list is empty.
