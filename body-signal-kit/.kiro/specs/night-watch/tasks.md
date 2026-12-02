# Tasks: night watch

- [ ] 1. App shell
  - Vite and Preact app in `apps/night-watch`, `vercel.json` with the CSP and `Permissions-Policy: microphone=(self)`, self-hosted monospace and sans fonts, theme tokens from `found-footage-ui.md`.
  - `copy.ts` with every string this app needs from `health-copy.md`.
  - _Requirements: 1.1, 9.4_

- [ ] 2. Detectors
  - `detectors.ts`: `THRESHOLDS`, `SnoreDetector`, `BreathDetector`, `isRhythmic`, `PauseDetector`.
  - `detectors.test.ts` against `NightSynth` truth, including the 3 sample-night pauses and the negative cases.
  - _Requirements: 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5_

- [ ] 3. Pipeline and definition
  - `definition.ts` with `defineApp`, `wakeLock: true`; pipeline wiring ring, features, floor, detectors, recorder events and series, emits for the viewfinder.
  - Clock check that records `gap` events in live mode.
  - _Requirements: 2.4, 3.1_

- [ ] 4. Clips
  - `clips.ts`: `cutClip` with the shortened join, `ClipBudget`, deferred cutting 4 s after a pause, `encodeWav`, `putBlob` with quota handling.
  - `clips.test.ts`.
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

- [ ] 5. Morning report builder
  - `report.ts`: `buildMorningReport` with snore minutes, hourly bins by wall clock, longest pause, pauses per hour only above one hour of listening.
  - `report.test.ts`.
  - _Requirements: 3.4, 6.2, 6.6_

- [ ] 6. Intro, checklist and permission
  - Intro screen, checklist with battery hint, permission explainer, sensor error screens with "Play sample night", `?demo=1`.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

- [ ] 7. Viewfinder
  - REC dot, `MIC 01`, level meter, VHS clock and tape counter, corner brackets, dim layer, wake lock banner, "Tap to keep listening" resume screen.
  - _Requirements: 2.1, 2.2, 2.3, 2.5, 2.6_

- [ ] 8. Evidence tape
  - Header, summary numbers, hourly timeline with ticks, amber pause blocks and hatched gaps, tape log grouped by hour with accessible names, signposting block placement.
  - _Requirements: 4.6, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

- [ ] 9. Clip sheet
  - Waveform from `envelope`, play and pause from the stored WAV blob, careful pause wording.
  - _Requirements: 5.6_

- [ ] 10. Printable summary
  - `#/summary` with print CSS for one page, grayscale hourly SVG chart, first 20 pauses, STOP-Bang with attribution, signposting, unsaved "Name on summary" field, `window.print()`.
  - Check one-page fit in Playwright print emulation.
  - _Requirements: 7.1, 7.2, 7.3, 7.4_

- [ ] 11. STOP-Bang
  - `stopbang.ts` with `bandForScore`, `scoreStopBang` and tests.
  - Link-out mode with score entry as the default. In-app mode behind `VITE_STOPBANG_INAPP`, off until UHN permission is recorded in `README.md`.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

- [ ] 12. Tapes list and delete
  - List with sample labels, per-tape delete with `deleteBlobs('clip:<id>:')`, "Delete everything", non-persistent notice, unfinished tape recovery.
  - _Requirements: 9.1, 9.2, 9.3_

- [ ] 13. Deploy check
  - Deploy to `kiroween-night-watch`, walk it with the `demo-walker` agent at 390 px, run `/privacy-audit`.
  - _Requirements: 9.4_
