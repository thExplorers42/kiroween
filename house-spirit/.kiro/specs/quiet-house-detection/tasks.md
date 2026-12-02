# Implementation Plan: quiet house detection

## Overview

Reconciled with the built code. A task is ticked only when its code exists and was read, and it is either covered by a test or plainly built. Ticks do not mean tested: where there is no test, the sub-bullets say so, and a test task below covers it. Tasks 12 onward are new, for gaps found while reconciling.

## Tasks

- [x] 1. Implement `VoiceActivity` in `lib/client/voice.ts`
  - Band-pass filter (900 Hz) and `AnalyserNode`, adaptive noise floor, Active_Frame count, `round(frames / 10)` seconds per minute, `muted` flag in place of pause and resume.
  - Only the number is reported. No test exists for this class.
  - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.6_

- [x] 2. Wire VoiceActivity and heartbeat into the device (`components/machine/Device.tsx`)
  - Post `voice` per minute when above 0, report on page hide, heartbeat every 120 s, mute while phase is `speaking` or `listening`, microphone-off note.
  - The heartbeat carries no `mic` flag (see task 12).
  - _Requirements: 1.3, 1.4, 1.5, 1.6, 2.1_

- [ ] 3. Throttle heartbeats in the events route (not built: every heartbeat is stored and there is no `last_seen` column)
  - Store at most one `heartbeat` per household per 10 minutes and keep the latest time for the online check.
  - _Requirements: 2.4_

- [x] 4. Implement status logic in `lib/status.ts`
  - `computeStatus` with `deviceOnline`, `lastVoiceAt`, `voiceByHour`, the quiet rule from wake time, the 45-minute offline watch, missed and due doses, help, Mood, alert keys. The separate `isOnline`, `quietCheck` and `ruleSentences` functions from the first draft were never built.
  - _Requirements: 2.2, 2.3, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 7.5_

- [x] 5. Write status tests in `tests/status.test.ts`
  - Covered: overnight silence, quiet from wake time, voice resets quiet, hourly buckets, no alert at night, online at 5 minutes and offline watch at 50, missed dose key and Mood `alert`, help alert, tunable grace.
  - Not covered: see task 17.
  - _Requirements: 2.2, 3.1, 3.2, 3.3, 4.1, 4.3, 4.4, 6.1, 7.5_

- [x] 6. Alert delivery in `lib/push.ts`
  - `dispatchAlerts`: `claimAlert`, `alert` event, `sendPush`, prune 404 and 410. No test exists.
  - _Requirements: 7.3, 7.4, 7.6_

- [x] 7. Push subscription and service worker
  - `Notifications.tsx`, `lib/client/push.ts`, `/api/household/[code]/push`, `public/sw.js` push and click handlers.
  - _Requirements: 7.1_

- [x] 8. Evaluation triggers and daily cron
  - `houseState` with `evaluate: true` from the events `POST` and the state `GET`, `/api/cron/check`, `vercel.json` schedule `0 17 * * *`.
  - _Requirements: 7.2, 7.8, 7.9_

- [x] 9. Dashboard status, activity and rules
  - `StatusHero`, `SignsOfLife`, `AlertRules` with `RuleSentences`, `PATCH` clamp in the household route.
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 6.4, 6.5_

- [x] 10. Demo time skip
  - `/api/household/[code]/demo-skip`, `houseNow()` with `clockOffsetMin`, dashboard demo control. No test exists.
  - _Requirements: 8.1, 8.2, 8.3, 8.4_

- [x] 11. Paper diorama and haunt tiers
  - `components/diorama/state.ts`, `HouseDiorama.tsx` with static fallback, `HauntToggle.tsx`, tier CSS, "Movement" label on the device. No test exists for `deriveState`.
  - _Requirements: 9.1, 9.2, 9.3, 9.4_

- [ ] 12. Send the microphone state with heartbeats (not built: heartbeat posts `{}`; the privacy rules list `{ mic }`)
  - Post `{ kind: "heartbeat", mic }`, store it, and show "Voice detection is off on the device" on the dashboard.
  - _Requirements: 1.7_

- [ ] 13. Suppress the quiet alert when the device is offline or the microphone is off (not built: `quiet` still fires offline)
  - Depends on task 12 for the microphone case. Decide whether to add the half-window watch from the first draft.
  - _Requirements: 3.4, 3.5_

- [ ] 14. Add a timezone label and full last-voice time to the dashboard (not built: no timezone beside the rules, no clock time for recent voice)
  - Show `house.tz` in `AlertRules`, and add a local clock time to "Last voice heard".
  - _Requirements: 5.5, 6.3_

- [ ] 15. Align `VoiceActivity` with the per-second voiced rule (not built: frames are totalled per minute, one 900 Hz band-pass)
  - Either implement 3 of 10 frames per second, or change requirement 1.2 to the frame model and drop this task.
  - _Requirements: 1.2_

- [ ] 16. Claim an alert key only after a send succeeds (not built: `claimAlert` runs before `sendPush`)
  - Keep dedupe under races, and keep the alert eligible when there are no subscriptions or every send fails.
  - _Requirements: 7.3_

- [ ] 17. Add status tests for missing boundaries (not built: untested)
  - Exactly `quietHours` of silence, exactly 10 minutes online or offline, offline watch at 44 and 45 minutes, `dose_due` gives Mood `watch`, quiet while offline, DST day, `sleepHour` edge.
  - _Requirements: 2.2, 2.3, 3.1, 4.2, 4.4_

- [ ] 18. Add route tests for events, push, cron, PATCH and demo-skip (not built: untested)
  - Use the in-memory store and the `route-hooks.mjs` pattern from `tests/knock-routes.test.ts`. Cover 404, 400, 429, 401 with and without `CRON_SECRET`, clamping, 403 and 409 for demo-skip, dedupe through `claimAlert`.
  - _Requirements: 5.3, 5.4, 7.2, 7.4, 7.8, 8.1, 8.2, 8.3, 8.4_

- [ ] 19. Add tests for `VoiceActivity` frame counting and `deriveState` (not built: untested)
  - Extract the counting step so it can run without a browser, test rounding at 4, 5 and 600 frames and muting. Test window and spirit-spot derivation.
  - _Requirements: 1.2, 1.3, 1.6, 9.1, 9.2_

- [ ] 20. Make `CRON_SECRET` required in production (not built: an unset secret leaves the cron open)
  - Answer 401 when the variable is missing in production.
  - _Requirements: 7.8_

- [ ] 21. Match event retention to the privacy rules (not built: `cleanup` keeps events 60 days, the rules say 30)
  - Change the interval, or change the privacy rule and requirement 7.9 together.
  - _Requirements: 7.9_

- [ ] 22. State the daily-check limit plainly on the dashboard (not built: text omits that an alert can wait a day)
  - Extend the `PrivacyCard` hint, and repeat the limit in the README.
  - _Requirements: 7.7_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["3", "12", "14", "15", "16", "20", "21", "22"] },
    { "id": 1, "tasks": ["13", "17", "18", "19"] }
  ]
}
```

Tasks 1 to 2 and 4 to 11 are done and are not scheduled. Task 13 follows task 12 for its microphone case. Tasks 17 to 19 should run after the code changes they test (3, 12, 13, 15, 16, 20).

## Notes

- Tick counts: 11 of 22 tasks are ticked.
- Ticked tasks 1, 2, 6, 7, 8, 10 and 11 have no automated test. They were ticked because the code is plainly built, and tasks 18 and 19 cover the missing tests.
- Assumption: where a requirement and the code disagree, the requirement stays and a Known gap note records the code's behaviour.
