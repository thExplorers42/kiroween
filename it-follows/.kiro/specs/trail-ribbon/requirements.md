# Requirements Document

## Introduction

A UI rewrite needs two small pieces of logic that do not exist yet. Both are pure TypeScript modules with no dependencies and no React.

1. The **trail ribbon** (`src/lib/ribbon.ts`) summarises the user's Trail as a short list of rows and marks where It is on it, so the screen can show "everything It has covered, the walk It is on, and what is coming" in a few lines. It also formats day labels ("Today", "Tue", "12 Nov") for those rows.
2. The **dusk alert** (`src/lib/dusk.ts`) decides whether the app may warn the user, once per evening, that It is close and darkness is falling. It includes a sunrise and sunset calculation, so no network or geocoding service is needed.

The names, signatures and shapes of every export are fixed, because the UI is being coded against them. Nothing here changes the follower simulation, `AppData`, storage or network behaviour. The module consumes the `Trail` type from `src/lib/follower.ts`.

## Glossary

- **Trail**: The `Trail` interface exported by `src/lib/follower.ts`: `walks` sorted by `start` ascending, `cumEnd[i]` (cumulative metres at the end of walk `i`), `cumPts`, and `total` (the sum of all walk distances).
- **Walk**: One element of `Trail.walks`. This spec uses its `start` (epoch ms) and `distance` (metres).
- **It_Dist**: `itDist`, the metres along the Trail that It has covered. The caller supplies it.
- **Ribbon_Module**: `src/lib/ribbon.ts`.
- **Ribbon_Row**: One element of the array returned by `ribbonRows`. It has `kind` `covered`, `more` or `walk`.
- **Covered_Row**: A Ribbon_Row of kind `covered`. It stands for every walk before It_Walk, collapsed into one row.
- **Walk_Row**: A Ribbon_Row of kind `walk`. It stands for exactly one walk.
- **More_Row**: A Ribbon_Row of kind `more`. It stands for several walks hidden between the shown walks.
- **It_Walk**: The walk that contains It. It is the first index `i` with `itDist < cumEnd[i]`. If `itDist >= total` (caught), It_Walk is the last walk.
- **It_T**: The fraction, 0 to 1, of It_Walk that It has covered.
- **Max_Walk_Rows**: `opts.maxWalkRows`, default 3. The most Walk_Rows the ribbon normally shows. The effective limit is `max(Max_Walk_Rows, 2)`.
- **Day_Label**: The string returned by `dayLabel`.
- **Range_Label**: The string returned by `rangeLabel`.
- **Local_Day**: A calendar day in the device's time zone, taken from the local year, month and day of a timestamp (`getFullYear`, `getMonth`, `getDate`).
- **Dusk_Module**: `src/lib/dusk.ts`.
- **Sun_Times**: The object `{ sunrise, sunset }` in epoch ms returned by `sunTimes`.
- **Solar_Day**: The mean solar day at a longitude: the UTC day shifted by `lon / 15` hours. `sunTimes` uses it so its result depends on the coordinates and the timestamp only, never on the machine's time zone.
- **Sun_Altitude_Threshold**: -0.833 degrees. The altitude of the sun's centre at sunrise and sunset, allowing for refraction and the sun's radius.
- **Polar_Day**, **Polar_Night**: Days on which the sun never sets or never rises at that latitude. `sunTimes` returns `null` for both.
- **Dusk_Window**: From 30 minutes before sunset until the next sunrise. It includes the early morning before sunrise.
- **Clock_Fallback**: The Dusk_Window computed from the device's local clock: 17:30 to 06:00.
- **Lead**: Metres of the user's own path It has not covered yet.
- **ETA**: Milliseconds until It reaches the user if they stop walking.
- **Alert_Interval**: 10 hours. The minimum time between two dusk alerts.
- **Shared_Clock**: App time, `Date.now() + data.clockOffset`, held in the App shell. Callers pass it in as `now`.

## Requirements

### Requirement 1: Ribbon rows for the walks before It

**User Story:** As a user, I want the walks It has already covered shown as one line, so that a long history does not fill the screen.

#### Acceptance Criteria

1. WHEN `itDist` is at or below 0, THE Ribbon_Module SHALL treat it as 0.
2. THE Ribbon_Module SHALL find It_Walk as the first index `i` with `itDist < cumEnd[i]`, using a strict comparison.
3. IF no index satisfies the comparison (`itDist >= total`), THEN THE Ribbon_Module SHALL use the last walk as It_Walk and SHALL set It_T to 1.
4. WHILE the index of It_Walk is greater than 0, THE Ribbon_Module SHALL emit exactly one Covered_Row as the first row, standing for every walk with an index below It_Walk.
5. THE Covered_Row SHALL carry `count` (the number of walks collapsed), `firstStart` (the `start` of the first covered walk), `lastStart` (the `start` of the last covered walk), `metres` (the sum of their `distance` values) and `glyphWalkIndex` (the index of the last covered walk).
6. WHILE the index of It_Walk is 0, THE Ribbon_Module SHALL emit no Covered_Row.

### Requirement 2: The walk It is on, and the walks after it

**User Story:** As a user, I want to see which walk It is on and how far along it is, so that the ribbon says where It is on my trail.

#### Acceptance Criteria

1. THE Ribbon_Module SHALL emit the It_Walk row directly after the Covered_Row, or first when there is no Covered_Row.
2. THE It_Walk row SHALL have `kind` `walk`, `walkIndex` equal to the index of It_Walk, `metres` equal to that walk's `distance`, and `hasIt` true.
3. WHEN It is not caught, THE Ribbon_Module SHALL set `itT` of the It_Walk row to `(itDist - cumulative metres at the start of It_Walk) / distance`, clamped to the range 0 to 1.
4. IF the distance of It_Walk is 0, THEN THE Ribbon_Module SHALL set `itT` to 0, unless Criterion 1.3 applies, in which case `itT` is 1.
5. THE Ribbon_Module SHALL emit the walks after It_Walk as Walk_Rows in index order, each with `hasIt` false and `itT` 0.
6. THE Ribbon_Module SHALL set `isLast` true on the Walk_Row for the final walk of the Trail, and false on every other Walk_Row.
7. THE Ribbon_Module SHALL emit exactly one Walk_Row with `hasIt` true when the Trail is not empty.
8. WHERE a Walk_Row is the first row after a Covered_Row, THE Ribbon_Module SHALL NOT insert any other row between them.

### Requirement 3: Limiting the number of rows

**User Story:** As a user, I want the ribbon to stay short however many walks are still ahead of It, so that it fits in a card.

#### Acceptance Criteria

1. THE Ribbon_Module SHALL use an effective limit of `max(Max_Walk_Rows, 2)`, with Max_Walk_Rows defaulting to 3 when `opts` or `opts.maxWalkRows` is absent.
2. WHEN the number of walks from It_Walk to the end of the Trail is at most the effective limit, THE Ribbon_Module SHALL emit one Walk_Row for each and no More_Row.
3. WHEN that number exceeds the effective limit, THE Ribbon_Module SHALL emit the It_Walk row, then the next `effective limit - 2` walks as Walk_Rows, then one More_Row, then the last walk as a Walk_Row.
4. THE More_Row SHALL stand for every walk after the shown walks and before the last walk, and its `count` SHALL be at least 1.
5. THE More_Row SHALL carry `metres` equal to the sum of the `distance` values of the walks it stands for.
6. THE number of Walk_Rows SHALL NOT exceed `max(Max_Walk_Rows, 2)`.
7. IF `maxWalkRows` is not a finite number, THEN THE Ribbon_Module SHALL use the default of 3; otherwise it SHALL round the value down to a whole number before applying Criterion 3.1.

### Requirement 4: Coverage, totals and robustness

**User Story:** As a developer, I want the ribbon to account for every walk and every metre exactly once, so that the UI never loses or double-counts a walk.

#### Acceptance Criteria

1. THE Ribbon_Module SHALL return an empty array for an empty Trail, whatever `itDist` is.
2. THE Ribbon_Module SHALL cover every walk exactly once, in index order, through the Covered_Row (`count`), the Walk_Rows (one each) and the More_Row (`count`).
3. THE `metres` values of all rows SHALL sum to `trail.total`, within floating-point rounding.
4. THE Ribbon_Module SHALL NOT throw for a Trail containing walks of distance 0, for a negative, `NaN` or infinite `itDist`, or for a Trail with one walk.
5. IF `itDist` is `NaN`, THEN THE Ribbon_Module SHALL treat it as 0.
6. THE Ribbon_Module SHALL NOT modify the Trail or the options object it is given.
7. THE Ribbon_Module SHALL return the same rows for the same inputs, and SHALL NOT read the clock.

### Requirement 5: Day labels

**User Story:** As a user, I want walks labelled the way I would say them, so that "Tue" and "Yesterday" read at a glance.

#### Acceptance Criteria

1. THE `dayLabel` function SHALL compare Local_Days of `t` and `now`, counting calendar days and not 24-hour periods, so that daylight-saving changes do not shift a label.
2. WHEN `t` falls on the same Local_Day as `now`, THE `dayLabel` function SHALL return `Today`.
3. WHEN `t` falls on the Local_Day before `now`, THE `dayLabel` function SHALL return `Yesterday`.
4. WHEN `t` falls 2 to 6 Local_Days before `now`, THE `dayLabel` function SHALL return the short English weekday, one of `Mon`, `Tue`, `Wed`, `Thu`, `Fri`, `Sat`, `Sun`.
5. WHEN `t` falls 7 or more Local_Days before `now`, THE `dayLabel` function SHALL return the day of the month and the short English month, such as `12 Nov`, with no leading zero.
6. WHEN the year of `t` differs from the year of `now` and Criterion 5.5 applies, THE `dayLabel` function SHALL append a space and the four-digit year of `t`, such as `12 Nov 2025`.
7. WHEN `t` is later than `now` on a Local_Day after that of `now`, THE `dayLabel` function SHALL return `Today`.
8. THE `dayLabel` function SHALL take weekday and month names from fixed tables in the module, so that the result does not depend on the ICU data of the runtime. The names SHALL match the `en-GB` short forms, except that September is `Sep`.
9. WHEN `dayLabel(a, now)` equals `dayLabel(b, now)`, THE `rangeLabel` function SHALL return that single label.
10. OTHERWISE THE `rangeLabel` function SHALL return `` `${dayLabel(a, now)} to ${dayLabel(b, now)}` ``.
11. IF `t` or `now` is not a finite number, THEN THE `dayLabel` function SHALL return `Today`.

### Requirement 6: Sunrise and sunset

**User Story:** As a user, I want the dusk warning to follow the real daylight where I am, so that it does not fire at 17:30 in June or miss 15:30 in December.

#### Acceptance Criteria

1. THE `sunTimes` function SHALL compute sunrise and sunset for the Solar_Day containing `t` at latitude `lat` and longitude `lon` (degrees, east positive), using the NOAA and standard sunrise equation with the Sun_Altitude_Threshold.
2. THE `sunTimes` function SHALL return both values as epoch milliseconds.
3. THE returned `sunrise` SHALL be earlier than the returned `sunset`.
4. WHILE the day is a Polar_Day or Polar_Night at that latitude, THE `sunTimes` function SHALL return `null`.
5. IF `t`, `lat` or `lon` is not finite, or `lat` is outside -90 to 90, THEN THE `sunTimes` function SHALL return `null`.
6. THE `sunTimes` function SHALL NOT read the machine's time zone or clock. Two machines in different time zones SHALL get the same result for the same arguments.
7. THE `sunTimes` function SHALL be accurate to within 10 minutes of published NOAA values for latitudes between -60 and 66 degrees. For Edinburgh (55.9533, -3.1883) on 3 December 2026 the sunset SHALL be near 15:40 UTC and the sunrise near 08:30 UTC.

### Requirement 7: Dusk window

**User Story:** As a user, I want the app to know when it is dusk or night where I am, so that It feels closer in the dark.

#### Acceptance Criteria

1. WHEN `lonLat` is not null AND `sunTimes` returns a value for `now`, THE `isDusk` function SHALL return true if `now` is at or after `sunset - 30 minutes`.
2. WHEN `lonLat` is not null AND `sunTimes` returns a value for `now`, THE `isDusk` function SHALL return true if `now` is before `sunrise`, so that the early morning counts.
3. WHEN `lonLat` is not null AND `sunTimes` returns a value for `now` AND neither Criterion 7.1 nor 7.2 holds, THE `isDusk` function SHALL return false.
4. IF `lonLat` is null OR `sunTimes` returns null, THEN THE `isDusk` function SHALL use the Clock_Fallback: true from 17:30 up to but not including 06:00 on the device's local clock, derived from `now`.
5. THE `isDusk` function SHALL take `lonLat` as `[lon, lat]`, the GeoJSON order used everywhere in the app.
6. THE `isDusk` function SHALL read the local clock only through `new Date(now)`, and SHALL NOT call `Date.now()`.

### Requirement 8: When the dusk alert is due

**User Story:** As a user, I want at most one warning each evening, and only when It is really close, so that the alert means something.

#### Acceptance Criteria

1. THE `duskAlertDue` function SHALL return true if and only if all of these hold: `walks > 0`, `caught` is false, `isDusk(now, lonLat)` is true, `lead < 1000` metres or `eta < 8 hours` (`eta` in milliseconds), and `now - lastAlertAt > 10 hours`.
2. WHILE `walks` is 0, THE `duskAlertDue` function SHALL return false.
3. WHILE `caught` is true, THE `duskAlertDue` function SHALL return false, because the caught screen already speaks.
4. WHEN `lead` is exactly 1000 and `eta` is exactly 8 hours, THE `duskAlertDue` function SHALL return false. WHEN `now - lastAlertAt` is exactly 10 hours, it SHALL return false.
5. IF `eta` is `Infinity` or `NaN` and `lead` is not under 1000, THEN THE `duskAlertDue` function SHALL return false.
6. IF `lead` is `NaN`, THEN THE `duskAlertDue` function SHALL treat the lead condition as false.
7. WHEN `lastAlertAt` is 0, THE `duskAlertDue` function SHALL treat the interval condition as met for any realistic `now`.
8. THE `duskAlertDue` function SHALL NOT throw for any numeric input.

### Requirement 9: Tests and quality gates

**User Story:** As a maintainer, I want the two modules covered by tests that give the same result on any machine, so that the UI can rely on them.

#### Acceptance Criteria

1. Vitest example tests in `src/lib/__tests__/ribbon.test.ts` SHALL cover: the empty Trail; a single walk; It at distance 0; It exactly on a walk boundary (strict comparison); caught (`itDist` equal to and above `total`); negative `itDist`; zero-distance walks; the Covered_Row fields; `itT` mid-walk; the overflow shape for several `maxWalkRows` values including 2, 3 and 1; and `isLast`.
2. A fast-check property test SHALL hold, over generated Trails (including zero-distance walks), generated `itDist` (including negative and beyond `total`) and generated `maxWalkRows` from 0 to 8, for each of: row `metres` sum to `trail.total`; exactly one `hasIt` row for a non-empty Trail; Walk_Row count at most `max(maxWalkRows, 2)`; every walk covered exactly once in order; `itT` within 0 to 1; `isLast` true on exactly one Walk_Row, the one for the final walk.
3. Example tests for `dayLabel` and `rangeLabel` SHALL build their timestamps with local `Date` constructors (`new Date(y, m, d, h, min)`), so they pass in any time zone. They SHALL cover: same day, yesterday, 2 and 6 days ago, 7 days ago, a different year, a future time, a month and year boundary, and a daylight-saving boundary.
4. Example tests for `sunTimes` SHALL compare against `Date.UTC` values with a tolerance of 10 minutes, and SHALL NOT depend on the machine's time zone. They SHALL cover Edinburgh on 3 December 2026, the same city near midsummer, a place near the equator, a southern-hemisphere place, and `null` for polar day and polar night (such as Tromsø in June and December).
5. Example tests for `isDusk` and `duskAlertDue` SHALL cover each boundary in Requirements 7 and 8. Tests for the Clock_Fallback SHALL build `now` with a local `Date` constructor.
6. THE tests SHALL pass with the `TZ` environment variable set to `UTC`, `Europe/London`, `America/Los_Angeles` and `Asia/Kolkata`, except for assertions that are about the local clock by definition (Criterion 7.4), which use local constructors.
7. THE checkpoint SHALL run only `src/lib/__tests__/ribbon.test.ts`, `src/lib/__tests__/dusk.test.ts` and `npx tsc -b`, and they SHALL pass.

### Requirement 10: Purity and privacy

**User Story:** As a user, I want my location to stay on my device, so that the dusk alert costs me no privacy.

#### Acceptance Criteria

1. THE Ribbon_Module and THE Dusk_Module SHALL be pure: no React, no DOM, no `localStorage`, no `fetch` or any other network call, and no third-party dependency.
2. THE Ribbon_Module SHALL import only the `Trail` type from `./follower`, using `import type`.
3. THE Ribbon_Module and THE Dusk_Module SHALL NOT call `Date.now()`. Time reaches them only through the `now` argument, which callers take from the Shared_Clock.
4. THE Dusk_Module SHALL use coordinates only for arithmetic and SHALL NOT store, log or transmit them (`privacy.md`).
5. THE modules SHALL use named exports only, and `src/lib/types.ts` and `AppData` SHALL NOT change.
6. THE export names, parameter lists and `RibbonRow` shape SHALL match the signatures in this spec exactly.
