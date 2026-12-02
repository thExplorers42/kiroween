# Tasks: quiet house detection

- [ ] 1. Implement VAD in `lib/vad.ts`
  - AnalyserNode energy in the speech band, adaptive noise floor, voiced seconds per minute, pause and resume.
  - No MediaRecorder, no buffers leave the browser.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

- [ ] 2. Wire VAD and heartbeat into the device
  - Post `voice` per minute when > 0; heartbeat every 2 min with `mic` flag; pause VAD during speech and playback.
  - _Requirements: 1.3, 1.5, 1.6, 2.1_

- [ ] 3. Events route with heartbeat throttling
  - Update `households.last_seen` on every heartbeat; store a heartbeat event at most every 10 min; validate kinds against the privacy steering list.
  - _Requirements: 2.4_

- [ ] 4. Implement status logic in `lib/status.ts`
  - `isOnline`, `lastVoiceAt`, `wakingMinutesSince`, `quietCheck`, `voiceByHour`, `houseStatus`, `ruleSentences`.
  - _Requirements: 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 4.1, 4.2, 4.3, 4.4, 4.5_

- [ ] 5. Write status tests
  - Online boundary, overnight silence, quiet suppression, precedence, hourly buckets, sentences.
  - _Requirements: 2.2, 3.2, 3.3, 4.1, 4.2, 5.1, 5.2_

- [ ] 6. Alert delivery in `lib/alerts.ts`
  - `evaluate(household, now)`: candidates from `houseStatus`, insert-on-conflict into `alerts_sent`, `web-push` send, prune 404/410, record `alert` event.
  - _Requirements: 7.3, 7.4, 7.5, 7.6_

- [ ] 7. Push subscription and service worker
  - `PushToggle.tsx`, `/api/household/[code]/push`, `public/sw.js` push and click handlers.
  - _Requirements: 7.1_

- [ ] 8. Evaluation triggers and daily cron
  - Call `evaluate` from events POST and state GET; `/api/cron/check` with `CRON_SECRET`; `vercel.json` daily schedule.
  - _Requirements: 7.2, 7.8_

- [ ] 9. Dashboard status, activity, and rules
  - `StatusBadge`, `ActivityBars`, last voice heard, `RuleSentences` with validation and timezone; limitation note about the daily check.
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 6.1, 6.2, 6.3, 7.7_
