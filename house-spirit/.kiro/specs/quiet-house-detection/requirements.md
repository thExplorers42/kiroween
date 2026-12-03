# Requirements Document

## Status after the December 2026 rebuild

Quiet detection still holds: voice seconds per minute, the quiet rule in `lib/status.ts`, the offline watch and the daily cron. The paper diorama and the Movement control were replaced by the lantern and the haunt tiers (`data-haunt` full, calm, off).

## Introduction

A house that is normally full of voice and suddenly goes silent for hours can be a sign something is wrong. The Device_Page counts seconds of voice per minute on the device and posts only that number. The Family_Dashboard turns those counts, dose confirmations, heartbeats and other events into a house status (calm, watch, alert) and the Alert_Service sends Web Push alerts.

This document was reconciled with the built code. Each criterion is worded so a test or a manual check can decide it. Where the code does not meet a criterion, the criterion stays and a **Known gap** note says what the code does today. No criterion is marked met unless the code was read. Few criteria have automated tests: `tests/status.test.ts` covers `lib/status.ts`, and nothing automated covers `VoiceActivity`, `lib/push.ts`, the events route, the cron route or the family components.

Assumptions made while reconciling:

- "Waking hours" are whole local hours: awake when `wakeHour <= local hour < sleepHour`.
- Chat turns count as voice for the quiet rule, because the elder speaking to the spirit is voice near the machine.
- The household clock is `Date.now()` plus `clockOffsetMin` minutes. For real households the offset is 0.

## Glossary

- **Device_Page**: the kitchen device at `/home/[code]` (`components/machine/Device.tsx`).
- **VoiceActivity**: the client class in `lib/client/voice.ts` that counts voice-like frames on the device.
- **Events_API**: `POST /api/household/[code]/events` (`app/api/household/[code]/events/route.ts`).
- **Status_Engine**: the pure function `computeStatus` in `lib/status.ts`.
- **Alert_Service**: `dispatchAlerts` and `sendPush` in `lib/push.ts`, plus `claimAlert` in `lib/store.ts`.
- **Cron_Route**: `GET /api/cron/check`, run once a day by Vercel (`vercel.json`, `0 17 * * *` UTC).
- **Household_API**: `GET` and `PATCH /api/household/[code]`.
- **Family_Dashboard**: `/family/[code]` (`components/family/*`).
- **Voice_Count**: whole voiced seconds in one minute, 1 to 60, sent as a `voice` event `{ seconds }`.
- **Active_Frame**: one 100 ms sample whose band-passed RMS exceeds `max(0.006, 3 x noise floor)`.
- **Waking_Hours**: from `wakeHour` (default 8) up to but not including `sleepHour` (default 21), in the household timezone.
- **Quiet_Window**: `quietHours` (default 4, range 1 to 12) hours.
- **Online**: the newest device-sourced event is 10 minutes old or less. Device-sourced means any event except `alert` and `knock`.
- **Offline_Watch_Limit**: 45 minutes, the age of the newest device-sourced event at which an offline watch alert is raised.
- **Mood**: `calm`, `watch` or `alert`, the `mood` field of `HouseStatus`.
- **Demo_Household**: a household with `isDemo = true`, created by `/demo`.

## Requirements

### Requirement 1: On-device voice counting

**User Story:** As an elder, I want the device to notice that the house is alive without recording me, so that my privacy is kept.

#### Acceptance Criteria

1. WHILE the microphone stream is live, THE VoiceActivity SHALL take one energy sample every 100 ms.
2. WHEN a sample is taken, THE VoiceActivity SHALL count it as an Active_Frame only if the VoiceActivity is not muted and the sample passes the Active_Frame test. Known gap: the original draft asked for a 300 to 3400 Hz band and "3 of 10 frames per second". The code uses one band-pass biquad at 900 Hz with Q 0.7 and a running total of frames per minute, with no per-second window.
3. WHEN 60 seconds have passed since the last report and the rounded total of Active_Frames divided by 10 is greater than 0, THE Device_Page SHALL post one `voice` event with `seconds` equal to that rounded value, capped at 60.
4. WHEN the Device_Page tab becomes hidden, THE VoiceActivity SHALL report the pending total immediately under the same rule as criterion 3.
5. THE VoiceActivity SHALL send the Voice_Count only, and no audio samples, buffers or transcripts.
6. WHILE the Device_Page phase is `speaking` or `listening`, THE VoiceActivity SHALL count no Active_Frames. The `speaking` phase includes playback of a family voice message.
7. IF microphone permission is denied, THEN THE Device_Page SHALL show a "microphone is off" note in the elder's language, and THE Device_Page SHALL keep posting heartbeats. Known gap: heartbeats carry `{}` and no `mic` flag, so neither the server nor the Family_Dashboard learns that the microphone is off.

### Requirement 2: Heartbeat and online status

**User Story:** As a family member, I want to know the device is on, so that silence means something.

#### Acceptance Criteria

1. WHILE the Device_Page is awake (the visitor has tapped to wake it), THE Device_Page SHALL post a `heartbeat` event every 120 seconds.
2. WHEN the newest device-sourced event is 10 minutes old or less, THE Status_Engine SHALL set `deviceOnline` to true.
3. WHEN the newest device-sourced event is more than 10 minutes old, or no such event exists, THE Status_Engine SHALL set `deviceOnline` to false, and THE Family_Dashboard SHALL show "Machine offline" with the last-seen time when one exists. Known gap: the original rule said a heartbeat age of exactly 10 minutes is offline. The code uses `<=`, so exactly 10:00 is still online, and no test covers that boundary.
4. THE Events_API SHALL store at most one `heartbeat` event per household per 10 minutes. Known gap: the Events_API stores every heartbeat (about 30 per hour). There is no `last_seen` column. `lastSeenAt` is derived from the newest device-sourced event in the last 36 hours.

### Requirement 3: Quiet rule

**User Story:** As a family member, I want to be told when the house has been silent too long during the day, so that I can check on my parent.

#### Acceptance Criteria

1. WHILE the local time is within Waking_Hours, WHEN the time since the later of the newest voice and today's wake time reaches `quietHours` hours, THE Status_Engine SHALL add an alert-level alert with reason `quiet`. A voice is a `voice` event with `seconds` above 0, or a `chat` event.
2. WHEN the local time is before `wakeHour:00` or at or after `sleepHour:00`, THE Status_Engine SHALL add no `quiet` alert.
3. WHEN the Status_Engine measures the Quiet_Window, THE Status_Engine SHALL start no earlier than today's wake time, so overnight silence never counts.
4. WHILE the device is offline, THE Status_Engine SHALL add no `quiet` alert. Known gap: the code still adds `quiet` when the device is offline, so a device offline for a Quiet_Window raises both `quiet` (alert) and `offline` (watch).
5. WHILE microphone permission is denied, THE Status_Engine SHALL add no `quiet` alert. Known gap: not built, because the server never learns the microphone state (see 1.7).

### Requirement 4: House status

**User Story:** As a family member, I want one word that tells me how things are, so that I do not have to read every number.

#### Acceptance Criteria

1. WHEN at least one alert has level `alert`, THE Status_Engine SHALL set Mood to `alert`. Alert-level reasons are `missed_dose`, `quiet` and `help`.
2. WHEN no alert has level `alert` and at least one alert has level `watch`, THE Status_Engine SHALL set Mood to `watch`. Watch-level reasons are `dose_due`, `offline` and `knock_unanswered`.
3. WHEN there are no alerts, THE Status_Engine SHALL set Mood to `calm`.
4. WHILE the local time is within Waking_Hours, WHEN the newest device-sourced event is 45 minutes old or more, THE Status_Engine SHALL add a watch-level alert with reason `offline`. Known gap: the original draft also asked for a watch when no voice was heard for half of `quietHours`. That is not built.
5. THE Status_Engine SHALL return each alert with `key`, `level`, `reason`, `title` and `detail` in plain sentences.
6. THE Status_Engine SHALL read no clock, database or network, and SHALL take `now` as an argument.

### Requirement 5: Explainable, tunable rules

**User Story:** As a family member, I want to read and change the alert rules in plain words, so that I trust them and they fit my parent's routine.

#### Acceptance Criteria

1. THE Family_Dashboard SHALL show the quiet rule as "Tell me if no voice is heard for {quietHours} hours between {wakeHour} and {sleepHour}." with the three numbers as controls. The wording was "Alert me if" in the first draft.
2. THE Family_Dashboard SHALL show the dose rule as "Tell me if a dose is not confirmed {graceMin} minutes after its time." with the number as a control.
3. WHEN a family member changes a rule control, THE Family_Dashboard SHALL send a `PATCH` after 700 ms without further changes, and THE Household_API SHALL return the state with the status recomputed from the new values. The PATCH does not dispatch push alerts. They go out on the next event, state load or cron run.
4. WHEN the Household_API receives out-of-range rule values, THE Household_API SHALL clamp them into range: `quietHours` 1 to 12, `wakeHour` 0 to 12, `sleepHour` from `wakeHour + 6` to 24, `graceMin` 15 to 240. The first draft allowed `wakeHour` 0 to 23. Known gap: the code clamps and returns 200 instead of returning 400 for out-of-range input.
5. THE Family_Dashboard SHALL show the household timezone next to the rules. Known gap: not built. The timezone is stored in `households.tz` but is not shown in `AlertRules`.

### Requirement 6: Dashboard activity view

**User Story:** As a family member, I want to see the shape of the day, so that I understand what is normal.

#### Acceptance Criteria

1. THE Family_Dashboard SHALL show 24 bars of voiced seconds per local hour for today, shade the Waking_Hours, mark the current hour and show hours after the current one as a flat stub.
2. THE Family_Dashboard SHALL give the bar chart a text summary naming each hour with voice and its minutes, for screen readers.
3. THE Family_Dashboard SHALL show "Last voice heard" as a relative time such as "12 minutes ago", or "Not yet today" when there is none. Known gap: the original draft also asked for a local clock time. `relativeTime` adds a clock time only for older events ("yesterday at 14:12").
4. THE Family_Dashboard SHALL show the Mood word with an icon, a headline, and one line per alert with its title and detail.
5. THE Family_Dashboard SHALL show the Mood in the paper house diorama (Requirement 9) and give the same facts as a text list under "What the paper house shows".

### Requirement 7: Alert delivery and timing

**User Story:** As a family member, I want a phone notification when the status turns to alert, so that I do not need to keep the dashboard open.

#### Acceptance Criteria

1. WHEN a family member turns on notifications, THE Family_Dashboard SHALL register `/sw.js`, subscribe with `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, and POST the subscription to `/api/household/[code]/push`, which stores it in `push_subs`.
2. WHEN the Events_API handles an event, WHEN the Household_API handles a `GET`, or WHEN the Cron_Route runs, THE system SHALL evaluate alerts for the household and call `dispatchAlerts`.
3. WHEN an alert has `push` true and its key is not yet in `alerts_sent`, THE Alert_Service SHALL insert the key, add an `alert` event, and send Web Push to every subscription of the household. Known gap: the key is inserted before sending, so an alert is lost for good if the household has no subscription or VAPID keys at that moment, or if every send fails.
4. IF the key already exists in `alerts_sent`, THEN THE Alert_Service SHALL send nothing for that alert.
5. THE Status_Engine SHALL build alert keys as `missed:<medId>:<HH:MM>:<YYYY-MM-DD>` for missed doses and `quiet:<ISO instant>` for quiet, where the instant is the later of the last voice and today's wake time. The first draft used `quiet:<date>:<HH>`.
6. IF a push endpoint answers 404 or 410, THEN THE Alert_Service SHALL delete that subscription.
7. THE Family_Dashboard SHALL tell the family when alerts are checked: "whenever the machine checks in or this page is open, and once a day by the server". Known gap: the text does not say plainly that an alert can wait up to a day if the device is off and nobody opens the dashboard.
8. WHEN `CRON_SECRET` is set and the `Authorization` header is not `Bearer <CRON_SECRET>`, THE Cron_Route SHALL answer 401. Known gap: when `CRON_SECRET` is not set, the Cron_Route runs for any caller.
9. WHEN the Cron_Route runs, THE Cron_Route SHALL evaluate up to 500 non-demo households that had a non-alert event in the last 3 days, then call `cleanup`, which deletes Demo_Households older than 2 days, clears audio played over 7 days ago, and deletes events older than 60 days. Known gap: the privacy rules say real households keep events for 30 days. The code keeps 60.

### Requirement 8: Demo time skip

**User Story:** As a judge, I want to skip ahead in a demo house, so that I can see the quiet alert without waiting hours.

#### Acceptance Criteria

1. WHEN a POST to `/api/household/[code]/demo-skip` arrives for a Demo_Household, THE system SHALL add `minutes` (10 to 300, default 150) to `clockOffsetMin`, limited so the household clock does not pass 22:30 local time.
2. IF the household is not a Demo_Household, THEN THE system SHALL answer 403 and leave `clockOffsetMin` unchanged.
3. IF fewer than 10 minutes remain before 22:30 local time, THEN THE system SHALL answer 409 and leave `clockOffsetMin` unchanged.
4. WHEN the request body has `keepOnline: true`, THE system SHALL add a `heartbeat` event stamped with the new household time before evaluating alerts.

### Requirement 9: Diorama and effects tiers

**User Story:** As a family member, I want the paper house to show the day's state, so that I can read the house at a glance without reading numbers.

#### Acceptance Criteria

1. THE Family_Dashboard SHALL split the waking day into 4 equal blocks and show each block as a window: lit when voice seconds were recorded in it, dark when the block has passed or is more than half over without voice, and cream when it has not happened yet.
2. THE Family_Dashboard SHALL place the spirit by the stove for `calm`, in the kitchen for `watch`, at the door for `alert`, and by the answering machine while a knock is `waiting`.
3. WHILE `html[data-haunt]` is `calm`, THE Family_Dashboard SHALL keep the 3D scene without idle life, and WHILE it is `off` or `prefers-reduced-motion: reduce` is set, THE Family_Dashboard SHALL show a static picture for the current Mood (`/diorama/{calm,watch,alert}.webp`).
4. THE Device_Page SHALL offer the same three tiers under the label "Movement" in the elder's language, and SHALL NOT show any alert escalation.
