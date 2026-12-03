# Design Document

## Overview

A household is identified by two codes and there are no user accounts. The family code (`households.id`) opens the Dashboard and may change settings. The device code (`households.device_code`) opens the Device and may only turn the language dial. `/setup` calls `POST /api/household`; `/demo` calls `POST /api/demo`, which runs `createDemoHousehold` in `lib/demo.ts` and writes backdated events relative to now. Pure code helpers live in `lib/codes.ts`. QR codes are rendered in the browser as SVG by the `qrcode` package, loaded with a dynamic `import()` inside `components/family/DeviceLink.tsx`.

This document describes what was built. The section "Changes from the first draft" at the end lists where it differs from the first draft and why. Assumption: all rate limits are in-memory per serverless instance (`lib/ratelimit.ts`), a speed bump and not a wall.

## Architecture

```
/setup  -> SetupWizard (client) -> POST /api/household -> store().createHousehold
/pair   -> PairPad (client)     -> GET  /api/household/<code> -> router.push(/home/<code>)
/demo   -> DemoSplit (client)   -> POST /api/demo -> createDemoHousehold -> two iframes
/home/<device code>   -> Device (client, polls GET /api/household/<code>)
/family/<family code> -> FamilyDashboard (client, polls the same route) -> StatusHero -> HouseDiorama
cron daily -> GET /api/cron/check -> houseState(evaluate) for non-demo houses, then store().cleanup()
```

## Components and Interfaces

### Files

| Area | Files |
| --- | --- |
| Codes | `lib/codes.ts` (`newCode`, `normalizeCode`, `prettyCode`); `lib/client/format.ts` (client `prettyCode`, `rememberLastCode`, `readLastCode`, `LAST_CODE_KEY`) |
| Routes | `app/api/household/route.ts` (POST), `app/api/household/[code]/route.ts` (GET, PATCH), `app/api/household/[code]/demo-skip/route.ts`, `app/api/demo/route.ts`, `app/api/cron/check/route.ts` |
| Route helpers | `lib/http.ts` (`loadHouse` accepts either code, `loadFamilyHouse` only the family code), `lib/house.ts` (`houseNow`, `houseState`, `forDevice`, `isFamilyCode`), `lib/ratelimit.ts` |
| Store | `lib/store.ts` (Postgres `PgStore` with `SCHEMA`, and `MemoryStore`) |
| Pages | `app/setup/page.tsx` + `components/setup/SetupWizard.tsx`; `app/pair/page.tsx` + `PairPad.tsx` + `pair.css`; `app/demo/page.tsx` + `components/landing/DemoSplit.tsx` + `demo.css`; `app/home/page.tsx` (redirects to `/pair`), `app/home/[code]/page.tsx`; `app/family/[code]/page.tsx` |
| Dashboard | `components/family/DeviceLink.tsx` (device link, copy, QR, pairing code), `FamilyDashboard.tsx` (header "Machine code", `DemoBanner`), `StatusHero.tsx` |
| Device | `components/machine/Device.tsx` (demo controls panel when `house.isDemo`) |
| Haunt tiers | `app/layout.tsx` (inline `HAUNT_SCRIPT`), `components/HauntToggle.tsx` |
| Diorama | `components/diorama/state.ts` (pure `deriveState`), `HouseDiorama.tsx` (lazy three.js), `scene.ts`, `prints.ts`, `public/diorama/{calm,watch,alert}.webp` |
| Demo | `lib/demo.ts` (`createDemoHousehold`, `demoTimezone`) |

### Codes (`lib/codes.ts`)

```ts
const ALPHABET = "234679ACDEFGHJKMNPQRTUVWXYZ"; // 27 chars: no 0 O 1 I L 5 S 8 B
newCode(prefix = ""): string      // pads to 8 chars using crypto.randomInt (no modulo bias)
normalizeCode(raw): string | null // upper-case, strip everything except A-Z0-9, require exactly 8
prettyCode(code): string          // "ABCD-EFGH"
```

27^8 is about 2.8 * 10^11 codes. `newCode` takes an optional prefix: demo households use `D` for the family code and `K` for the device code, so a demo code is recognisable and still 8 characters. `normalizeCode` does not check the alphabet; any 8 characters of A-Z and 0-9 pass through to the store. `PairPad.tsx` duplicates the alphabet as a constant (`DIGITS` + `LETTERS`) and filters typed input to it.

### Pair page (`PairPad.tsx`)

27 character keys (6 digits then 21 letters) in a grid, a Clear key, a Delete key, 8 display cells with a gap after the 4th, plus a keyboard input that formats `XXXX-XXXX`. Keys are `min-height: 60px` and `68px` from 480 px width. Once 8 characters are present, it calls `GET /api/household/<code>` once per distinct code. 404 shows "No house with that code. Check each letter and try again."; other failures show "Could not reach the spirit...". `?code=` pre-fills the cells. On success it calls `router.push("/home/<code>")`. Nothing is written to `localStorage`.

### Setup wizard (`SetupWizard.tsx`)

Three steps: names, phone and relation; language station (the four spirits in `lib/spirits.ts`); medicines (`MedRows`) and alert rules (`RuleSentences`, which sends `quietHours`, `wakeHour`, `sleepHour`, `graceMin`). The browser timezone is read at submit time and is not shown. On success it calls `rememberLastCode(familyCode)` and shows `DeviceLink` (device code, device link, QR) plus a link to the Dashboard and a sharing hint.

### Dashboard share section

`FamilyDashboard.tsx` shows the device code in the header and a "Set up the kitchen device" `Disclosure` containing `DeviceLink`. The dashboard does not show the family link.

## Data Models

Source of truth: `SCHEMA` in `lib/store.ts` and `Household` in `lib/types.ts`.

```sql
households(id text pk,                 -- the family code
           elder_name text, family_name text, spirit_name text, lang text, tz text,
           quiet_hours int default 4, wake_hour int default 8, sleep_hour int default 21,
           grace_min int default 60, clock_offset_min int default 0,
           is_demo boolean default false, created_at timestamptz default now(),
           knock_timeout_min int default 15, phone text default '',
           family_relation text default 'family',
           device_code text)          -- unique index households_device_code
```

Child tables `meds`, `events`, `messages`, `push_subs`, `alerts_sent` reference `households(id) on delete cascade`, so deleting a demo household removes everything. `ai_usage` is global. The `Household` TypeScript type also carries `isDemo` and `clockOffsetMin`. `updateHousehold` accepts every column above except `id`, `createdAt` and `isDemo`.

The memory store (`MemoryStore`) is used when `DATABASE_URL` is absent; it implements the same `Store` interface, including `cleanup()`.

### Demo clock offset

`houseNow(house)` returns `Date.now() + clockOffsetMin * 60000` and is used by `houseState`, and so by every status computation. A real household always has offset 0. `demo-skip` only increases it.

## API

```
POST /api/household  { elderName, familyName, lang, tz, meds?, phone?, familyRelation?, quietHours?, wakeHour?, sleepHour?, graceMin? }
  201 { code, deviceCode }  400 { error }  429 (10 per hour per IP)
GET  /api/household/[code]   family code -> full HouseState; device code -> forDevice(state)
  404 unknown or malformed; 429 above 240 per minute per IP. Runs alert evaluation (dispatchAlerts).
PATCH /api/household/[code]  device code may send only { lang }, else 403; family code may send any setting and meds.
POST /api/demo       { tz?, lang? }  201 { code, deviceCode }  429 (20 per hour per IP)
POST /api/household/[code]/demo-skip  { minutes?: 10..300 (default 150), keepOnline?: boolean }
  family code only; 404 unknown or device code; 403 when not a demo; 409 when less than 10 minutes remain before 22:30 local.
GET  /api/cron/check   Bearer CRON_SECRET when set; evaluates non-demo houses (first 500), then store().cleanup()
```

`forDevice` replaces `house.id` with the device code and blanks `phone`, so the device never learns the family code. `isFamilyCode` decides which shape to return.

## Demo seeder (`lib/demo.ts`)

`demoTimezone(visitorTz, now)` keeps the visitor's timezone when the local hour is 9 to 17 inclusive; otherwise it picks the zone from a fixed list of 22 whose local hour is closest to 13:00.

`createDemoHousehold(visitorTz, lang?)` (default station `en`):

1. Creates a household: elder "Asha", family "Priya" (granddaughter), phone `+44 20 7946 0123` (a fictional number), `quietHours` 2, `wakeHour` 7, `sleepHour` 23, `graceMin` 30, `isDemo` true, family code `newCode("D")`, device code `newCode("K")`.
2. Medicines: Amlodipine at the morning slot (now minus 300 minutes, at least 07:00, floored to 15 minutes); Metformin at `now - 2` minutes and at `now + 300` (floored to 15, capped at 23:30); Vitamin D at `now + 100` minutes. The Vitamin D slot sits just outside the 90-minute early window, so tapping "I took it" now does not confirm it.
3. Events: `wake` 20 minutes before the morning slot; `dose_taken` for Amlodipine 7 minutes after its slot (`via: "button"`); `voice` events every 10 minutes from the morning until 40 minutes ago, skipping the window where `m % 70 < 10` (a lunch gap), with 8 to 77 seconds each; two `chat` events; a `heartbeat` 2 minutes ago. The writes run with `Promise.all`; there is no batched insert and no `last_seen` column (the last seen time is derived from events).
4. Messages: "Rahul" (son), text about the plumber, created 200 minutes ago and marked played 150 minutes ago; "Priya" (granddaughter), a text about passing her driving test, created 25 minutes ago and left unplayed.

Nothing is pre-inserted in `alerts_sent`. On first load the state is: one dose taken, one due now, no dose missed. After "Skip ahead" by 150 minutes the Vitamin D slot is 50 minutes late, beyond the 30-minute grace, so it is missed.

### Sequence: demo

```
Visitor   DemoSplit            POST /api/demo       store           iframes
  | open ---->| sessionStorage hs:demoCodes? -> GET /api/household/<code> 200? reuse
  |           | else POST ---------->| rate limit 20/h
  |           |                      | createDemoHousehold ->| createHousehold, events, messages
  |           |<-- { code, deviceCode } 201
  |           | save to sessionStorage; render iframes
  |           |-- /home/<deviceCode>?embed=1  -------------------------------> Device (polls GET)
  |           |-- /family/<code>?embed=1  -----------------------------------> Dashboard (polls GET)
```

`DemoSplit` shows two panes side by side from 1100 px (`demo.css`) and a tab switch below. The embedded Device hides the `HauntToggle` and the "See both sides at once" link.

### Skip ahead (`demo-skip`)

Family code only. It computes the minutes left before 22:30 local household time, caps the skip to that, and refuses with 409 below 10 minutes. It then writes `clockOffsetMin`. When the device checked in (heartbeat, wake or voice) in the previous 15 minutes and `keepOnline` is not `false`, or when `keepOnline` is `true`, it appends a simulated `heartbeat` at the new household time, so the Device does not look unplugged. It returns fresh `HouseState` with alert evaluation on.

## Haunt tiers and the diorama

`app/layout.tsx` runs an inline script before first paint that sets `html[data-haunt]` to `full`, `calm` or `off`: the `hs:haunt` value in `localStorage` when valid; otherwise `off` when `prefers-reduced-motion: reduce` or `prefers-contrast: more` matches or `navigator.hardwareConcurrency` is 4 or fewer; otherwise `full`. `HauntToggle` writes the attribute and `localStorage`. The Dashboard labels it "Haunt"; the Device (when not embedded) labels it "Movement" via `lib/i18n.ts` (`motionTitle`, `motionFull`, `motionCalm`, `motionOff`).

`HouseDiorama` is the only haunted element on the Dashboard. `deriveState` in `components/diorama/state.ts` is pure: it maps `HouseStatus` and the household's waking hours to mood, 4 window states (lit, dark, future), up to 6 dose states, the LED flag and the spirit spot (stove for calm, kitchen for watch, door for alert, machine while a knock is waiting). The three.js scene is loaded with dynamic `import()` only after mount and once the box is near the viewport. It is replaced by `/diorama/<mood>.webp` when WebGL is missing, `data-haunt` is `off`, or `prefers-reduced-motion` matches, or when scene loading fails. `calm` keeps the scene and stops idle life. The status hero also renders a text legend and the alert list, so the same facts exist without the 3D scene.

## Error Handling

| Case | Behaviour |
| --- | --- |
| Code collision on create | Not handled. One attempt; Postgres raises a unique violation (500), the memory store overwrites. |
| Unknown or malformed code | 404 `{ error: "No household with that code" }`. |
| Device code used for a family-only action | 403 on PATCH; 404 on family-only routes (`demo-skip`, push, ack). |
| Demo or household rate limit | 429 with a plain sentence; `DemoSplit` shows it and a "Try again" button. |
| No `DATABASE_URL` | Memory store, per process. Dashboard and Device must hit the same instance (true for `next dev`). |
| QR generation fails | `DeviceLink` shows "QR code unavailable. Use the link or the code." and keeps link and code. |
| Copy fails | "Could not copy. Select the link and copy it by hand." |
| Invalid timezone | `safeTz` falls back (see `lib/time.ts`). |
| No WebGL or load failure | Static diorama image; if the image fails, the box stays empty. |

## Testing Strategy

Tests run with `npm test` (`node --test --experimental-strip-types tests/*.test.ts`).

Covered:
- `tests/store.test.ts`: memory store used without `DATABASE_URL`; `knockTimeoutMin` default and update; knock event round trip; `claimAlert` once.
- `tests/knock-routes.test.ts`: `PATCH` validation of `knockTimeoutMin`; `demo-skip` with `keepOnline` records a heartbeat and a non-demo household returns 403.
- `tests/status.test.ts`, `tests/knock.test.ts`, `tests/ack-routes.test.ts`, `tests/i18n.test.ts`: status, knock, ack and strings, shared with other specs.

Not covered (tracked as unticked tasks): `lib/codes.ts`, `lib/demo.ts` (`createDemoHousehold`, `demoTimezone`), `POST /api/household` and `POST /api/demo` (validation, clamps, rate limits), the 409 cap in `demo-skip`, `store().cleanup()`, `deriveState`, the pair page, and any Playwright walk. The earlier-promised `tests/codes.test.ts` and `tests/demo.test.ts` do not exist.

## Correctness Properties

Status key: **tested** means a test in `tests/` backs it; **untested** means the code is intended to satisfy it but no test exists.

### Property 1: Generated codes use the alphabet

*A code produced by `newCode()` is 8 characters from the Code alphabet.*

**Validates: Requirements 2.1**

Status: **Untested.**

### Property 2: Normalising a code is a round trip

*For any string containing a valid 8-character code with any case, dashes and spaces, `normalizeCode` returns the upper-case code; `normalizeCode(prettyCode(c)) === c`.*

**Validates: Requirements 2.4**

Status: **Untested.**

### Property 3: Device state hides family secrets

*The household state returned for a device code never contains the family code or the phone number.*

**Validates: Requirements 2.7**

Status: **Untested.**

### Property 4: Skip ahead refuses non-demo households

*`demo-skip` on a non-demo household returns 403 and changes nothing.*

**Validates: Requirements 5.9**

Status: **Tested** (`tests/knock-routes.test.ts`).

### Property 5: Skip ahead keeps the device online

*`demo-skip` with `keepOnline: true` appends a simulated heartbeat at the new household time.*

**Validates: Requirements 5.10**

Status: **Tested** (`tests/knock-routes.test.ts`).

### Property 6: Demo seed day is consistent

*After `createDemoHousehold`, at any local time, exactly one dose is taken, one is due, and the unplayed message count is 1.*

**Validates: Requirements 5.3, 5.4, 5.5, 5.6, 5.7**

Status: **Untested.**

### Property 7: Household clock and skip cap

*`houseNow` equals real time plus `clockOffsetMin`, and `demo-skip` never moves the household clock past 22:30 local.*

**Validates: Requirements 5.8**

Status: **Untested.**

### Property 8: Delete cascades to child rows

*Deleting a household removes its child rows.*

**Validates: Requirements 5.15**

Status: **Untested** (relies on Postgres `on delete cascade`; the memory store implements it by hand).

## Changes from the first draft

- Two codes instead of one. The draft had one `code`; the build separates the family code (`id`) from the device code (`device_code`) so a code read off the machine cannot open the family dashboard. Routes use `loadHouse` or `loadFamilyHouse` and `forDevice`.
- Alphabet of 27 characters, not 31. 5, S, 8 and B were also removed because they are misread when read aloud or typed by an elder. The pair keypad has 27 keys.
- `uuid` and `code` columns are gone: `id` is the family code as text, and the column list now includes `clock_offset_min`, `knock_timeout_min`, `phone`, `family_relation` and `device_code`; `last_seen` was never built (last seen is derived from events).
- The API: `POST /api/household` returns `{ code, deviceCode }`, not links and an SVG; QR is rendered in the browser. `demo: true` on `POST /api/household` and the "server action" do not exist; demo creation is its own route, `POST /api/demo`. `/demo` is a client page, not a server component that seeds on each request.
- No cookie reuse on demo rate limits. The browser keeps the demo in `sessionStorage`; the limit is 20 per hour, not 10.
- Demo seeding: three medicines, a due-now dose, a played message from Rahul and a fictional phone number were added; a missed dose only appears after Skip ahead. The draft shifted medicine times for night visitors; the build shifts the timezone instead. Seeding is not a single batched insert.
- Skip ahead (`demo-skip`, `clockOffsetMin`, `houseNow`) was added so a judge can see a missed dose and a quiet house without waiting.
- Haunt tiers (`full`, `calm`, `off`) and the papercraft diorama in the Dashboard hero were added; they were not in the first draft.
- Numeric pairing codes (3 December 2026, after the owner's iPad test). The device code is now 8 digits from `newPairingCode` (any of 0-9, no look-alike filtering), shown as `4821 7730`, typed on a phone-style 0-9 pad with a numeric keyboard; `freshPairingCode` retries on a clash. The family code keeps the 27-character alphabet, is only used in links, and always contains a letter so it can never equal a pairing code. Old letter device codes still work through links, `?code=` and a hardware keyboard. The Codes and Pair page sections above describe the first build. See `KIRO.md`, "Fix log".
- `/pair` does not save the code in `localStorage` and `/` does not redirect. Only the family code is remembered, for a "Return to your family dashboard" link.
- Not built, now tracked as tasks: code collision retry, rejecting non-alphabet characters before lookup, 64 px keys, a stricter lookup limit, the medical-device note on `/setup`, a family link on the Dashboard, and tests for codes and the demo seeder.
- Correctness properties were cut down to those the code can satisfy and each is marked tested or untested; the draft's property list assumed tests that were never written.
