# Tasks: second heartbeat

- [ ] 1. App shell
  - Vite and Preact app in `apps/second-heartbeat`, `vercel.json` with the CSP and `Permissions-Policy: camera=(self)`, self-hosted fonts, dark theme tokens.
  - `copy.ts` with every string from `health-copy.md` that this app needs.
  - _Requirements: 1.1, 9.5_

- [ ] 2. App definition and pipeline
  - `definition.ts` with `defineApp`, fingertip and forehead camera options, demo source, pipeline that feeds `PulseEstimator` and emits `HeartbeatOut`.
  - _Requirements: 2.1, 2.3, 8.1_

- [ ] 3. Session machine
  - `session.ts`: placing, baseline 20 s, paced 120 s, after 20 s, check 20 s; phase stats with median BPM, clean seconds and grade.
  - `session.test.ts` with scripted pulse frames.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 6.1, 6.2, 7.1_

- [ ] 4. Phantom pacer
  - `phantom.ts`: start at baseline minus 8 (floor 48, fallback 64), 10 s user mean, sync within 3 bpm, step down 3 bpm after 15 s in sync, floor at baseline minus 18.
  - `phantom.test.ts`.
  - _Requirements: 4.1, 4.2, 4.4, 4.5, 4.6_

- [ ] 5. Breathing clock and ring
  - `breath.ts` (4 s in, 6 s out) with `breath.test.ts`; `BreathRing` component with a reduced-motion bar variant and the dizziness line.
  - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [ ] 6. Session screen
  - `PulseTrace` and `PhantomTrace` on one canvas, beat markers, BPM or dash, `QualityBadge` with the first hint, phase header and seconds left, "In step" chip, "Stop".
  - _Requirements: 2.3, 2.4, 2.5, 3.5, 3.6, 4.3_

- [ ] 7. Optional phantom sound
  - Web Audio thump at the phantom tempo behind the "Hear the other heart" toggle, off by default.
  - _Requirements: 4.7_

- [ ] 8. Intro, permission and errors
  - Intro screen, permission explainer, `?demo=1`, sensor error screens, torch fallback hint, stop on hidden page.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.2, 3.7_

- [ ] 9. Result card
  - `BeforeAfterCard` with medians, grades, signed difference or "Not enough clean signal to compare", seconds in step, phantom start and end, accuracy line.
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [ ] 10. Quick check and forehead beta
  - "Just check my pulse" flow; forehead mode with oval guide, `facePlacement`, `good`-only number and beta label.
  - _Requirements: 7.1, 8.1, 8.2_

- [ ] 11. History and delete
  - Save with `openLocalStore('second-heartbeat')`, history list with demo labels, "Delete everything", non-persistent notice.
  - _Requirements: 9.1, 9.2, 9.3, 9.4_

- [ ] 12. End-to-end fixture and deploy check
  - Fixture test of the full pipeline on the demo heart-rate curve.
  - Deploy to `kiroween-second-heartbeat`, walk it with the `demo-walker` agent at 390 px, run `/privacy-audit`.
  - _Requirements: 9.5_
