# Tasks: demo and haunting

- [x] 1. Demo routes
  - 8 Edinburgh routes in `src/data/edinburgh-routes.json`, routed once with OSRM foot profile
  - _Requirements: 1.2_

- [x] 2. Demo seed
  - `traceFor`, `seedDemo`, `PLAN` with a rest day on day -3, pace 4,200 m/day, shake-off applied while seeding, in `src/lib/demo.ts`
  - Test in `src/lib/__tests__/follower.test.ts`
  - _Requirements: 1.2, 1.3, 1.4, 1.5_

- [x] 3. Separate storage per mode
  - `itfollows:v1:demo` and `itfollows:v1:real` in `src/lib/store.ts`
  - _Requirements: 1.6, 1.7_

- [ ] 4. Demo boot and mode switch in App
  - Start in demo when no mode is stored, re-seed when demo data is missing, switch modes from Settings
  - _Requirements: 1.1, 1.6, 1.7_

- [ ] 5. Demo controls
  - [ ] 5.1 `src/components/DemoControls.tsx` with skip buttons that add to `clockOffset`
    - _Requirements: 2.1, 2.2_
  - [x] 5.2 Simulated walk playback of `blackford` at 90x in `useRecorder.startSimulated`
    - _Requirements: 2.3_
  - [ ] 5.3 Reset demo
    - _Requirements: 2.4_

- [x] 6. Personal lead copy
  - [x] 6.1 `whereLine` and `etaLine` in `src/lib/copy.ts`, `whenPhrase` and `agoPhrase` in `src/lib/stats.ts`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_
  - [x] 6.2 `streetNear` from loaded tile features in `src/lib/mapStyle.ts`
    - _Requirements: 3.1, 3.7_

- [x] 7. Lead card
  - `src/components/Today.tsx`
  - _Requirements: 3.1, 3.3, 3.6_

- [x] 8. Heartbeat meter
  - `proximity`, `bpmFor`, canvas trace, Web Audio thump, reduced motion in `src/components/Heartbeat.tsx`
  - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [ ] 9. Glimpses
  - [x] 9.1 `src/components/Glimpse.tsx` and `src/components/Noise.tsx`: pitched label-free view, noise, timestamp, REC, reduced motion
    - _Requirements: 5.3, 5.4, 5.5, 5.6_
  - [x] 9.2 Manual "Last seen" chip gated by glimpses, calm, caught and off-map
    - _Requirements: 5.1_
  - [ ] 9.3 Automatic glimpse on open, at most once per 6 hours via `lastGlimpseAt`
    - _Requirements: 5.1, 5.2_

- [ ] 10. Caught overlay
  - [x] 10.1 `src/components/Caught.tsx` with alertdialog, focus and Escape, calm variant
    - _Requirements: 6.2, 6.3, 6.4_
  - [ ] 10.2 Show once per new catch from App
    - _Requirements: 6.1_

- [ ] 11. Calm mode
  - [x] 11.1 Calm variants in copy, gentle BPM, glimpse chip hidden
    - _Requirements: 7.1, 7.2_
  - [ ] 11.2 Calm tokens in `src/index.css` and the toggle in Settings
    - _Requirements: 7.1, 7.3_

- [ ] 12. Rest day display
  - Balance and "Rest today" near the lead card, waiting copy while a rest stall is active
  - _Requirements: 8.1, 8.2_

- [ ] 13. Tests for copy and heartbeat
  - `whenPhrase`, `agoPhrase`, `whereLine`, `etaLine` (no em dashes), `proximity`, `bpmFor`
  - _Requirements: 3.3, 4.1, 4.2, 7.1_
