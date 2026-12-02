# Design Document: quiet house detection

## Overview

This document describes what was built, after reading the code. Requirement numbers refer to `requirements.md` in this folder.

## Architecture

Three layers:

1. **Device** (`lib/client/voice.ts`, `components/machine/Device.tsx`): `VoiceActivity` turns microphone energy into one number per minute. No audio leaves the browser for this path.
2. **Pure logic** (`lib/status.ts`): `computeStatus(house, meds, events, now)` turns events, household settings and `now` into a `HouseStatus` with a Mood and a list of alerts. It reads no clock and no database.
3. **Delivery** (`lib/push.ts`, `lib/house.ts`, `lib/store.ts`): `houseState` loads data, calls `computeStatus`, and calls `dispatchAlerts`, which dedupes by key through `claimAlert` and sends Web Push.

Vercel Hobby crons run once a day, so evaluation is opportunistic. It runs on every device event, every dashboard `GET`, and once a day from the cron. The device polls state every 20 seconds and the dashboard every 15 seconds while visible, so in practice an open dashboard or device evaluates often.

Assumptions: Waking_Hours are whole local hours (`wakeHour <= hour < sleepHour`). Chat turns count as voice. The demo clock offset is applied only through `houseNow()`.

## Data Models

Real columns, from `SCHEMA` in `lib/store.ts` (ids are 8-character text household codes):

```sql
households(id text pk, elder_name, family_name, spirit_name, lang, tz,
           quiet_hours int default 4, wake_hour int default 8, sleep_hour int default 21,
           grace_min int default 60, knock_timeout_min int default 15,
           clock_offset_min int default 0, is_demo boolean default false, created_at)
events(id bigserial pk, household_id fk cascade, kind text, at timestamptz, data jsonb)
  -- kinds used here: voice { seconds, simulated? }, chat { seconds, turns }, heartbeat {},
  --                  wake {}, help { via }, dose_taken { medId, slot, date, via },
  --                  alert { key, reason, title }
push_subs(endpoint text pk, household_id fk cascade, sub jsonb, created_at)
alerts_sent(household_id fk cascade, key text, at timestamptz, pk (household_id, key))
```

There is no `last_seen` column and no heartbeat throttle. `lastSeenAt` is the newest event that is not `alert` or `knock`, within the 36-hour window that `houseState` loads. When `DATABASE_URL` is missing, `lib/store.ts` uses an in-memory store with the same interface.

Types: `HouseStatus` (`mood`, `awake`, `slots`, `lastVoiceAt`, `lastSeenAt`, `deviceOnline`, `voiceByHour[24]`, `chatsToday`, `alerts`, `knock`, `knockNextAllowedAt`) and `HouseAlert` (`key`, `level`, `reason`, `title`, `detail`, `push`) live in `lib/types.ts`. Alert reasons: `missed_dose`, `quiet`, `offline`, `dose_due`, `help`, `knock_unanswered`.

## Device: voice counting (Requirement 1)

`VoiceActivity` in `lib/client/voice.ts`:

- Uses the shared stream from `getMic()` (`echoCancellation`, `noiseSuppression`, `autoGainControl` on). The stream feeds one band-pass `BiquadFilter` (900 Hz, Q 0.7) and an `AnalyserNode` (fftSize 1024).
- Every 100 ms it reads `getFloatTimeDomainData` into one reused `Float32Array` and computes RMS.
- The noise floor falls fast (halves toward a lower RMS) and rises slowly (0.5 percent of the gap per frame), so steady noise becomes the baseline.
- A frame is active when `!muted && rms > max(0.006, floor * 3)`.
- Every 60 seconds `report()` sends `round(activeFrames / 10)` seconds, capped at 60, if greater than 0, then resets the counter. `report()` also runs when the page becomes hidden.
- `muted` is set by `Device.tsx` while the phase is `speaking` or `listening`. Sampling continues while muted but frames are not counted. Family message playback sets phase `speaking`.
- Not built from the first draft: the 300 to 3400 Hz bin sum, the "3 of 10 frames per second" rule, and a `mic` flag on heartbeats.

`Device.tsx` calls `postEvent(code, { kind: "heartbeat" })` every 120 seconds once the spirit is awake. If the microphone is denied, `VoiceActivity.start()` returns false and the device shows the localized `micOff` note. The "Pretend someone spoke" demo button posts `{ kind: "voice", seconds: 30, simulated: true }`.

## Events API (`app/api/household/[code]/events/route.ts`)

`POST` with a per-IP limit of 180 per minute. It accepts `voice` (seconds clamped 0 to 60), `heartbeat`, `wake`, `chat` (seconds 0 to 600, default 10), `help`, `dose_taken` (through `confirmDoses`) and `knock_answered`. Any other `kind` returns 400. After writing it calls `houseState(house, { evaluate: true })`, which runs alert dispatch, and returns the new state. An unknown household code returns 404.

## Pure logic (`lib/status.ts`)

Constants: `ONLINE_MIN = 10`, `OFFLINE_ALERT_MIN = 45`, `DEFAULT_GRACE_MIN = 60`, `HELP_WINDOW_MIN = 120`.

`computeStatus` in one pass over events:

- `lastVoice` is the newest `voice` with `seconds > 0` or `chat`.
- `lastSeen` is the newest event that is not `alert` or `knock`. Events more than 5 minutes in the future are ignored.
- `voiceByHour` sums `voice.seconds` per local hour for today. A `chat` adds `max(10, seconds)`.
- `deviceOnline = lastSeen > 0 && now - lastSeen <= 10 minutes`.
- `awake` uses the local hour in the household timezone through `localParts`.

Alerts built, in order: `knock_unanswered`, `help` (within 120 minutes), per slot `missed_dose` (alert, push) or `dose_due` (watch, no push), then while awake: `quiet` and `offline`.

Quiet rule: `ref = max(lastVoice, today's wake time)`. When awake and `now - ref >= quietHours * 60 min`, add `quiet` with key `quiet:<ISO of ref>`. Offline rule: when awake and `lastSeen > 0` and `now - lastSeen >= 45 min`, add `offline` (watch, push) with key `offline:<ISO of lastSeen>`.

Mood: `alert` if any alert has level `alert`, else `watch` if there are any alerts, else `calm`.

Differences that matter: `quiet` is not suppressed when the device is offline or the microphone is off. No watch is raised for "half the quiet window". Exactly 10 minutes counts as online.

## Alert delivery (`lib/push.ts`, `lib/house.ts`)

`houseState` loads meds, events (36 hours) and 20 messages, calls `computeStatus`, and when `evaluate` is true calls `dispatchAlerts` inside a `try`. `dispatchAlerts` loops over alerts with `push: true`: `claimAlert` (`insert ... on conflict do nothing returning key` in Postgres), `addEvent("alert", { key, reason, title })`, then `sendPush` to every subscription with TTL 3600. A 404 or 410 deletes the subscription. Other send errors are swallowed.

`pushConfigured()` is false when either VAPID key is missing. Then `sendPush` returns 0 and the push route answers 503.

Known weakness: `claimAlert` runs before sending. An alert claimed while nobody is subscribed, or when every send fails, is never sent again.

## Routes and cron

| Route | Role |
| --- | --- |
| `GET /api/household/[code]` | Load state, evaluate and dispatch alerts. 240 per minute per IP. |
| `PATCH /api/household/[code]` | Update `quietHours`, `wakeHour`, `sleepHour`, `graceMin`, `knockTimeoutMin`, `lang`, names, meds. Numbers are clamped by `int()`. Returns state with `evaluate: false`. |
| `POST /api/household/[code]/events` | Device events, see above. |
| `POST`, `DELETE /api/household/[code]/push` | Save or delete a subscription. 503 when push is not configured, 400 for a bad subscription, 20 per 10 minutes per IP. |
| `POST /api/household/[code]/demo-skip` | Demo clock skip, see below. |
| `GET /api/cron/check` | Requires `Bearer CRON_SECRET` when the variable is set. Evaluates up to 500 non-demo households active in the last 3 days, then `cleanup()`. `vercel.json`: `0 17 * * *`. |

## Demo clock offset (Requirement 8)

`houseNow(house)` is `Date.now() + clockOffsetMin * 60000`. Every route that evaluates status uses it. `demo-skip` adds `minutes` (10 to 300, default 150) to `clockOffsetMin`, limited so local time stays at or before 22:30, returns 403 for non-demo households and 409 when under 10 minutes remain. With `keepOnline: true` it adds a heartbeat at the new time, so a long skip shows a quiet house rather than a dead machine. The dashboard demo controls call this route. `lib/demo.ts` seeds a demo day with voice events every 10 minutes (with a gap), a morning dose, three chat turns and a waiting message.

## Components and Interfaces

The device, events API, pure logic, delivery and route sections above are the server and device interfaces. The dashboard components are:

| Component | Role |
| --- | --- |
| `components/family/StatusHero.tsx` | Mood word with icon, headline, `HouseDiorama`, `HouseLegend` text list, one list item per alert. |
| `components/family/SignsOfLife.tsx` | "Last voice heard", chats today, and the 24-bar strip with waking hours shaded, the current hour marked, future hours as stubs, and a text summary in the SVG `aria-label`. |
| `components/family/RuleSentences.tsx`, `AlertRules.tsx` | Rules as sentences with stepper and select controls, saved by `PATCH` after 700 ms. `clampRules` mirrors the server ranges. |
| `components/family/Notifications.tsx`, `lib/client/push.ts`, `public/sw.js` | Subscribe flow with states for iOS install, denied and unsupported. `sw.js` shows the notification, keeps urgent tags (`missed:`, `quiet:`, `help:`) on screen until dismissed, and opens the family URL on click. |
| `components/family/PrivacyCard.tsx` | Not-a-medical-device line and the sentence about when alerts are checked. |
| `components/family/FamilyDashboard.tsx` | Header pill "Machine online" or "Machine offline" with last seen. |

Not built: a timezone label by the rules.

## Haunt tiers and the paper house (Requirement 9)

The haunt lives only in the paper house; alert text and controls stay plain.

- Tiers are `html[data-haunt]` = `full`, `calm`, `off`. `HauntToggle.tsx` changes it and stores the choice under `hs:haunt`. The inline script in `app/layout.tsx` sets it before first paint, and `prefers-reduced-motion` or `prefers-contrast: more` forces `off`.
- `components/diorama/state.ts` `deriveState` is pure. It splits the waking day into 4 windows (`windowBlocks`). A window is `lit` if any hour whose middle falls inside it has voice seconds, `dark` if it has passed, or if more than half of the running block has passed in silence, otherwise `future`. Doses (at most 6) become card states. `led` is true when `unplayed > 0`. Spirit spot: `machine` while a knock is `waiting`, else `door` for `alert`, `kitchen` for `watch`, `stove` for `calm`.
- `HouseDiorama.tsx` loads the three.js scene lazily when near the viewport. With no WebGL, tier `off`, or reduced motion it shows `/diorama/{calm,watch,alert}.webp`. Tier `calm` keeps the scene but stops idle life.
- CSS: `paper.css` and `spirit-cut.css` stop animation in `calm` and `off`, and `off` also drops filters. `app/family/family.css` drops the paper fibre texture in `off` and swaps the disclosure fold for a fade in `calm`.
- On the elder's device the same toggle is labelled "Movement" (`motionTitle` in `lib/i18n.ts`), and escalation states are not shown there.

## Error Handling

| Case | Behaviour |
| --- | --- |
| No VAPID keys | `pushConfigured()` false. The notification card says push is not configured. State and status still work. |
| Push send returns 404 or 410 | The subscription row is deleted. Other failures are swallowed. |
| Two evaluations race | `claimAlert` uses insert-on-conflict, so only one caller sends. |
| `dispatchAlerts` throws | Logged with `console.error("dispatchAlerts failed", err)`. State is still returned. |
| Microphone denied | The device shows a note. The server is not told. |
| Device offline | `deviceOnline` false and a watch alert after 45 minutes while awake. Quiet still fires. |
| No `DATABASE_URL` | In-memory store, same interface. |
| Unknown code | 404 from `loadHouse`. |
| Rate limit exceeded | 429 `{ error: "Slow down" }`. |

## Testing Strategy

`npm test` runs `node --test --experimental-strip-types tests/*.test.ts`. `tests/status.test.ts` covers, for `lib/status.ts`:

- `zonedToUtc` round trip and a DST zone.
- Dose slot states: upcoming, due, missed, taken, yesterday's dose ignored, `slotsToConfirm`.
- A missed dose raises a push alert with key `missed:1:08:00:2026-12-02` and Mood `alert`.
- Quiet is measured from wake time: no alert at 09:00, alert at 12:01.
- Voice resets the quiet timer, `voiceByHour[10] = 45`, chat adds to the bars, `lastVoiceAt` is the chat time.
- No alerts at 22:30, Mood `calm`.
- Online at 5 minutes and offline with a watch alert at 50 minutes.
- A help event raises Mood `alert`. A `graceMin` of 15 raises a missed dose at 20 minutes.

`tests/knock.test.ts`, `knock-routes.test.ts`, `store.test.ts` and `i18n.test.ts` cover other features. Nothing automated covers `VoiceActivity`, `dispatchAlerts`, the events, push, cron, PATCH or demo-skip routes, or the diorama `deriveState`. `npm run ui-check` covers token contrast and reduced-motion rules for the CSS.

## Correctness properties

Properties backed by tests:

- **P1** (tested): for a household at a given instant, `quiet` is raised only while awake, and the reference time is never before today's wake time. Overnight silence cannot raise `quiet` at 09:00.
- **P2** (tested): a voice or chat event after the wake time moves the quiet reference to that event, so no `quiet` alert exists until `quietHours` after it.
- **P3** (tested for one case): the missed-dose alert key is `missed:<medId>:<slot>:<date>` and is stable across evaluations at different times in the same day.
- **P4** (tested for one case): outside Waking_Hours with no events, Mood is `calm` and there are no alerts.
- **P5** (tested for one case): `voiceByHour` sums voice seconds by local hour in the household timezone.

Properties stated but not tested: a boundary of exactly `quietHours` hours alerts (code uses `>=`), exactly 10 minutes is online (code uses `<=`, which contradicts the 10-minute goal in the product rules), `claimAlert` sends once under concurrency, and `deriveState` is a pure function of its inputs.

## Changes from the first draft

- **File names**: `lib/vad.ts` became `VoiceActivity` in `lib/client/voice.ts`. `lib/alerts.ts` became `lib/push.ts` plus `lib/house.ts`. `PushToggle.tsx`, `StatusBadge.tsx` and `ActivityBars.tsx` became `Notifications.tsx`, `StatusHero.tsx` and `SignsOfLife.tsx`. The draft listed these names before code existed.
- **Status API**: the separate functions `isOnline`, `quietCheck`, `wakingMinutesSince` and `ruleSentences` do not exist. One function, `computeStatus`, returns alerts and Mood. Rule sentences are React components.
- **Data model**: no `last_seen` column or heartbeat throttle. Ids are text codes, not uuids. `knock_timeout_min` and `clock_offset_min` were added. Chosen because the events table already gives `lastSeenAt`, at the cost of about 30 stored heartbeats an hour.
- **VAD**: frame-total reporting and a single 900 Hz band-pass replace the bin-sum and 3-of-10 rule. This is simpler and keeps no buffers.
- **Rules**: the quiet rule is not suppressed offline or with a denied microphone, and there is no half-window watch. These were in the draft and are listed as gaps.
- **Alert keys**: `quiet:<ISO of reference time>` replaces `quiet:<date>:<HH>`.
- **Additions**: `help` and `knock_unanswered` alert reasons, the 45-minute offline watch, `demo-skip` and the household clock offset, the haunt tiers, and the paper diorama in `StatusHero`.
- **Retention**: the cron keeps events 60 days, not the 30 stated in the privacy rules.
- **Properties**: the draft's test list promised precedence, online boundary and sentence tests. Only the cases above exist, so the other claims are marked untested.
