# Design: medicine reminders

## Overview

This document describes what is built. Slot logic is pure and lives in `lib/status.ts` (`doseSlots`, `slotsToConfirm`, `computeStatus`) with timezone helpers in `lib/time.ts`. The Server computes Slot states every time it builds household state (`lib/house.ts`, `houseState`). The Device does not compute Slot states itself: it polls `GET /api/household/[code]` every 20 seconds, reads `status.slots`, and a 30-second check on the Device decides when to speak a Reminder. Confirmations are `dose_taken` events written by `lib/doses.ts` (`confirmDoses`). No conversation text is stored.

Assumptions made while reconciling: "awake" means the elder has tapped the wake overlay; reminders cannot speak before that tap. Tests were read, not run, for this document.

## Architecture

Three layers: pure logic in `lib/status.ts` and `lib/time.ts`; data access in `lib/store.ts` (Neon or memory); routes under `app/api/*` that call both. The Device and Dashboard are client components that fetch state from the routes. The diorama is a lazy-loaded three.js scene driven by `deriveState`.

## Data Models

(As built.)

Defined in `lib/store.ts` (`SCHEMA`, Postgres via Neon, or `MemoryStore` when `DATABASE_URL` and `POSTGRES_URL` are missing). Ids are `text`, not `uuid`.

```sql
households(id text pk, elder_name, family_name, spirit_name, lang, tz,
            quiet_hours int default 4, wake_hour int default 8, sleep_hour int default 21,
            grace_min int default 60, clock_offset_min int default 0,
            knock_timeout_min int default 15, is_demo bool default false, created_at timestamptz)
meds(id serial pk, household_id text fk on delete cascade, name text, dose_label text,
     times text[], active bool default true)
events(id bigserial pk, household_id text fk on delete cascade, kind text, at timestamptz, data jsonb)
  -- index events_house_at(household_id, at desc)
  -- kind = 'dose_taken', data = { medId: number, slot: "HH:MM", date: "YYYY-MM-DD", via: "button" | "voice" }
alerts_sent(household_id text, key text, at timestamptz, primary key (household_id, key))
```

- `date` is the Slot's Local date, so a confirmation after midnight still counts for the Slot's own day.
- There is no unique index on `(medId, slot, date)`.
- `at` of a new event is the Household_Clock time (`houseNow`), not the real time, so demo skips line up.
- `listEvents` is called with a 36-hour window and a 5000-row limit.
- Cleanup (`cleanup()`): demo households older than 2 days are deleted; played message audio older than 7 days is nulled; events older than 60 days are deleted. The privacy steering says 30 days for events; the code uses 60 (drift, listed in tasks).

## Components and Interfaces

The sections Routes, Pure functions, Confirmation flow, Reminder and button, Voice confirmation paths, Dashboard, Haunt tiers and the diorama, Demo clock, and Alerts below describe the components and their interfaces.

## Routes

| Route | Method | Role for this feature |
| --- | --- | --- |
| `/api/household/[code]` | GET | Build state: meds, `status.slots`, alerts. Runs alert dispatch (`evaluate: true`). |
| `/api/household/[code]` | PATCH | Save `meds` (via `lib/meds.ts` `parseMeds`) and `graceMin` (integer 15 to 240). There is no separate `/meds` route. |
| `/api/household/[code]/events` | POST | `kind: "dose_taken"` calls `confirmDoses`; also `voice`, `heartbeat`, `wake`, `chat`, `help`, `knock_answered`. Rate limit 180 per minute per IP. Returns `{ ok, confirm, answered, state }`. |
| `/api/chat` | POST | Spirit reply. When the result action is `dose_taken` it calls `confirmDoses(house, "voice")` and replaces the reply with `doseLine`. |
| `/api/household/[code]/demo-skip` | POST | Demo only: moves `clock_offset_min` ahead. |
| `/api/cron/check` | GET | Daily sweep: evaluates alerts for non-demo households, then `cleanup()`. Guarded by `CRON_SECRET`. |

`/api/household` POST (setup) and `lib/demo.ts` also create meds through `parseMeds` and `store.createHousehold`.

## Pure functions

`lib/status.ts`:

```ts
doseSlots(meds, events, now, tz, graceMin = 60): DoseSlot[]
slotsToConfirm(slots, now): DoseSlot[]   // due, missed, or upcoming within EARLY_MIN = 90 minutes
computeStatus(house, meds, events, now): HouseStatus   // slots, mood, alerts (missed, due, quiet, offline, help, knock)
```

`lib/time.ts`: `localParts(date, tz)`, `zonedToUtc(dateKey, "HH:MM", tz)`, `isHHMM`, `safeTz`. All use `Intl.DateTimeFormat`; `zonedToUtc` corrects twice for DST offsets.

`lib/i18n.ts`: `saysTookIt(lang, text)` is a per-language regex (`TOOK`) plus the English regex. It has no negation handling.

`DoseSlot` (in `lib/types.ts`): `{ medId, medName, doseLabel, slot, date, dueAt, state, takenAt }`. State is one of `taken | upcoming | due | missed`. There is no `late` field and there are no `dueSlots` or `missedSlots` helpers.

Rules in `doseSlots`:

- A Slot is `taken` if any `dose_taken` event has `data.date` equal to today's Local date and matching `medId` and `slot`.
- Otherwise, with `due = zonedToUtc(today, slot, tz)`: `upcoming` if `now < due`; `due` if `now < due + graceMin`; else `missed`. The exact Grace boundary is `missed`.
- Slots are sorted by `dueAt`, then by Med name.

`computeStatus` turns a `missed` Slot into an `alert`-level item with key `missed:<medId>:<slot>:<date>` and `push: true`, and a `due` Slot into a `watch`-level item with key `due:...` and `push: false`. Mood is `alert` if any alert-level item exists, `watch` if only watch-level items exist, otherwise `calm`.

## Confirmation flow (`lib/doses.ts`)

1. Load meds and 36 hours of events; compute Slots at `houseNow`.
2. `targets = slotsToConfirm(slots, now)`.
3. For each target, `addEvent("dose_taken", { medId, slot, date, via }, now)`.
4. Return `{ confirmed, late, next }` where `late` is true if any target was `missed`, and `next` is the first upcoming Slot not confirmed.

`lib/lines.ts` `doseLine(lang, result)` turns that into `tookAck`, `tookLate`, `nothingDue(med, slot)` or `nothingDueAll`. `app/api/chat/route.ts` and the Device both use it, so the spoken line always matches what was recorded.

```
Device (Device.tsx)        POST /events              lib/doses.ts       lib/push.ts
   | tap I TOOK IT            |                          |                  |
   |-- {kind:dose_taken,via}->| confirmDoses ----------->| addEvent x N     |
   |                          |<-- {confirmed,late,next}-|                  |
   |                          | houseState(evaluate) -------------------->  | dispatchAlerts
   |<-- {confirm, state} -----|                          |                  |
   | applyState, say(doseLine)                           |                  |
```

## Reminder and button (Device)

`components/machine/Device.tsx` (client) and `components/machine/Machine.tsx` (presentational):

- `dueSlots` is the Slots in `due` or `missed`. When non-empty, `dueLabel` is `dueNow(names)` and the huge button gets class `big-took`, the label `tookIt`, and the `is-due` class on the machine (the spirit's eyes look down at the button).
- Reminder effect: runs when state changes and the phase is `idle`. First check 1.5 seconds later, then every 30 seconds. It speaks when there is a `due` Slot or a `missed` Slot less than 3 hours old. The counter key is `hs:remind:<code>:<date>:<medId@slot,...>` in `localStorage`, `{ n, at }`; at most 3 per key (`MAX_REMINDERS`), at least 15 minutes apart (`REMIND_EVERY_MS`). A change in the set of due Slots starts a new key.
- Wake: `wake()` greets, then the same effect speaks the Reminder at its first check. Before the tap the overlay `wake-overlay` is shown and nothing is spoken.
- Button tap (`onBig`): knock first, then `tookIt("button")` when `dueLabel` is set, otherwise TALK.
- Failure: `tookIt` catches errors, marks the Device offline, and speaks `d.offline`. There is no queue and no retry.
- Voice: the elder presses TALK, speech goes to `/api/stt` (or browser recognition), and `converse` posts the text to `/api/chat`. The Device never opens the microphone by itself after a Reminder.
- Spoken reminder text (`remind`) contains the elder name, the Med names, and "Press the big button when you have taken it" (English). It has no dose label and no "say I took it" option.

## Voice confirmation paths

- Model path (`lib/ai.ts`): the system prompt asks for JSON `{ reply, action }`. The action `dose_taken` is accepted from the model as is. If the model returns no action and `ctx.dueMeds` is non-empty and `saysTookIt` matches, the action is set to `dose_taken`.
- Offline path (`offlineChat`): `saysHelp` first, then `saysTookIt`, then message keywords.
- Chat route: stores one `chat` event `{ seconds, turns, source }` and the confirmation events. The transcript is never stored.

## Fallbacks

| Case | Behaviour |
| --- | --- |
| Azure chat unavailable or capped | `offlineChat` keyword path; `source: "offline"`. |
| Speech to text unavailable | Browser recognition if present, otherwise the typing box. |
| Text to speech unavailable | Browser `speechSynthesis` (`lib/client/voice.ts`). |
| `DATABASE_URL` missing | `MemoryStore`, per process, lost on restart. |
| Push not configured | `sendPush` returns 0. The alert key is still claimed. |
| Event POST fails | Device speaks `offline`; the big button stays I TOOK IT. |
| Unknown timezone | `safeTz` falls back to UTC. |

## Dashboard

- `components/family/MedsEditor.tsx` with `MedRows.tsx`: draft rows, `validateMeds` (name required, at least one time), `fromDrafts` (trim, dedupe, sort times), save through `patchHouse` (PATCH `/api/household/[code]` with `{ meds }`). Max 12 meds, 6 times, name and dose inputs `maxLength` 60. "Remind about this" toggles `active`. No medical-device sentence in this component.
- `components/family/TodayMeds.tsx`: one row per Slot with the time, Med name, dose label, an icon, and a state word: "Taken HH:MM", "Due now", "Not confirmed", "Later today". The count "N of M taken" is shown. No late marker.
- `components/family/RuleSentences.tsx` and `AlertRules.tsx`: the sentence "Tell me if a dose is not confirmed [N] minutes after the dose time" with options 15, 30, 45, 60, 90, 120, 180, 240, saved with `graceMin`.
- The "Not a medical device" sentence is in `components/family/PrivacyCard.tsx`, `KnockCard.tsx` and the landing page.

## Haunt tiers and the diorama

- `html[data-haunt]` is `full`, `calm` or `off`. An inline script in `app/layout.tsx` sets it before first paint; `components/HauntToggle.tsx` changes it and stores the choice in `localStorage` key `hs:haunt`. On the Device the control is labelled "Movement" with translated labels, not "Haunt".
- `calm` stops looping motion. `off` also drops paper filters and textures. `prefers-reduced-motion` and `prefers-contrast: more` force `off` (per the design-system steering; the CSS was not re-read line by line).
- The dashboard hero `components/diorama/HouseDiorama.tsx` shows today's doses in the kitchen pill box. `components/diorama/state.ts` `deriveState` maps the first 6 Slots, in time order, to card states (`taken` standing, `missed` flat, `due` quivering, `upcoming`). Mood `alert` puts the spirit by the door, `watch` mid-kitchen, `calm` by the stove, and a waiting knock puts it at the machine.
- When tier is `off`, reduced motion is set, or WebGL is missing, the diorama shows a static picture for the current mood (`/diorama/{calm,watch,alert}.webp`). In `calm` the 3D scene stays but stops idle motion.
- The diorama carries state only. Medicine names, times and alert text remain plain text in `TodayMeds` and the alert list.
- On the Device, the machine's red LED, eyes and reels are the haunted parts. The Device never shows alert escalation.

## Demo clock

`lib/house.ts` `houseNow(house)` returns `Date.now() + clockOffsetMin * 60000`. Every route that writes an event or computes Slots uses it. The Device reads `status.now` from each poll to compute its own offset for the LCD. `app/api/household/[code]/demo-skip/route.ts` is demo-only (403 otherwise), takes `minutes` (10 to 300, default 150), caps at 22:30 Local, answers 409 when less than 10 minutes remain, and with `keepOnline: true` writes a heartbeat at the new time. `lib/demo.ts` seeds: Amlodipine 5 hours before now (taken), Metformin due 2 minutes before now, Metformin 5 hours after now, Grace 60, quiet hours 2, wake 7, sleep 23, two messages (one unplayed). The demo timezone is the visitor's if it is between 09:00 and 18:00 there, otherwise a zone where it is near 13:00.

## Alerts (`lib/push.ts`)

`dispatchAlerts(house, alerts, baseUrl)`: for each alert with `push: true`, `claimAlert(house.id, key)`; if newly claimed, write an `alert` event `{ key, reason, title }` and `sendPush` to every subscription (TTL 3600; 404 and 410 delete the subscription). The key is claimed before the send, so a missing VAPID key or an empty subscription list loses the alert permanently for that key. Alerts are evaluated on `GET` state, on `POST` events, and in the daily cron, which skips demo households. The Dashboard says plainly that a switched-off Device and a closed Dashboard delay alerts until the daily cron.

## Error handling

| Case | Behaviour |
| --- | --- |
| Duplicate confirmation | No `taken` Slot is confirmable, so nothing is written. Two simultaneous requests could both write; harmless to Slot state. |
| Med removed | Row deleted; old events keep a dead `medId`. |
| Med renamed | New id (ids are matched by case-insensitive name), so history for the old name is orphaned. |
| Bad meds payload | 400 only when `meds` is not a list. Invalid items are dropped silently. |
| Rate limit | `/events` 180 per minute, GET 240, PATCH 60, chat 20, per IP, in memory. |
| DST | `zonedToUtc` re-checks the offset; a Slot inside a skipped hour is not specially handled. Tested only for Warsaw standard and summer time. |
| Clock skew on the Device | The LCD uses the offset from the last poll; Slot logic is Server side, so skew does not change states. |

## Correctness properties

Backed by tests in `tests/status.test.ts`:

- Property 1: For a Med at 08:00 and Grace 60, the Slot is `upcoming` before 08:00, `due` from 08:00 to 08:59, and `missed` from 09:00 (checked at 07:00, 08:30, 09:00 only). Validates: Requirements 2.3, 2.4, 2.5.
- Property 2: A `dose_taken` event with another local date never marks today's Slot `taken`. Validates: Requirement 2.2.
- Property 3: Slot state depends only on its arguments, so equal inputs give equal outputs. Validates: Requirement 2.6. (Structural; there is no repeat-call test.)
- Property 4: The missed alert key is `missed:<medId>:<HH:MM>:<date>` with `push: true`. Validates: Requirement 6.1. `claimAlert` returns true once (store test). Validates: Requirement 6.2.
- Property 5: `slotsToConfirm` at 12:00 picks the 08:00 `missed` and 13:00 `upcoming` Slots and not 20:00. Validates: Requirement 4.2.
- Property 6: A shorter Grace (15) turns a 08:20 state into `missed`. Validates: Requirement 2.8.

Not backed by a test (stated as intended behaviour only):

- Confirming twice records at most one event per Slot (Requirements 4.4, 5.5). Mechanism exists, no test.
- A negated phrase is never a Confirm_Phrase (Requirement 5.4). Not met today.
- Reminder count and spacing (Requirement 3.3). Client behaviour with no test.

## Testing Strategy

- `tests/status.test.ts`: `zonedToUtc` round trip (Asia/Kolkata) and DST (Warsaw); upcoming, due, missed; taken; yesterday's event; `slotsToConfirm`; missed alert key; quiet from wake time; voice bars; no quiet at night; offline watch; help; tunable Grace.
- `tests/i18n.test.ts`: `saysTookIt` positives in en, hi (Devanagari and romanised), es, pl; four unrelated-question negatives. No negation cases.
- `tests/store.test.ts`: memory store used without `DATABASE_URL`; `claimAlert` once. No meds test.
- Not covered: `confirmDoses`, `lib/meds.ts` `parseMeds`, the events and chat routes for doses, `dispatchAlerts`, demo seed, demo-skip, any Device or Dashboard component.

## Changes from the first draft

- Pure functions: the draft named `localParts`, `slotsForDay`, `dueSlots`, `missedSlots`, `isConfirmPhrase` in `lib/status.ts`. The code has `doseSlots` and `slotsToConfirm` in `status.ts`, `localParts` in `lib/time.ts`, and `saysTookIt` in `lib/i18n.ts`. Reason: logic was split by concern as it was built.
- Slot shape: removed the `late` flag and `upcoming/due/missed/taken` ordering note; the code has `takenAt` and no `late`.
- Early confirmation: added `slotsToConfirm` with a 90-minute early window and confirmation of missed Slots. The draft confirmed only due Slots.
- Data model: ids are text and serial integers, not uuid; added `clock_offset_min`, `knock_timeout_min`; event `at` uses the Household_Clock.
- Routes: no `/api/household/[code]/meds` route. Meds are saved through PATCH on the household route. Removed the draft's separate `GET`/`PUT` meds description.
- Components: `MedEditor.tsx` and `DoseTimeline.tsx` do not exist. The real files are `MedsEditor.tsx`, `MedRows.tsx` and `TodayMeds.tsx`. `BigButton.tsx` and `AnsweringMachine.tsx` became `Machine.tsx` and `Device.tsx`.
- Device timer: the draft computed Slots on the Device. The Device now reads Slots from the Server and keeps only the 30-second reminder check and localStorage counters.
- Removed from the design because not built: offline queue with retry, 8-second listen after a Reminder, clock-skew correction from heartbeat responses, a `late` marker, duplicate check on `(medId, slot, date)` in the Server (the effect comes from Slot state instead), med removal by `active = false`.
- Added: haunt tiers, the paper diorama pill box, the demo clock and seed, the `due` watch alert, the daily cron scope, and the honest list of untested behaviour.
- Correctness properties: replaced the draft's test list with properties that tests actually cover and a separate list that they do not.
