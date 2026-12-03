# Design Document

## Overview

Two new pure modules in `src/lib`, with no dependencies and no browser APIs:

- `ribbon.ts` turns a `Trail` and It's distance into at most a handful of rows, and formats day labels.
- `dusk.ts` computes sunrise and sunset from latitude, longitude and a timestamp, and decides whether a dusk alert is due.

The signatures are fixed by the UI rewrite and are reproduced exactly below. Nothing here touches `follower.ts`, `AppData`, storage or the network, so this spec changes no steering file. Listing `ribbon.ts` and `dusk.ts` in `structure.md` is left to the UI work.

```mermaid
flowchart LR
    F["follower.ts: Trail, itDist"] -->|"type only"| R["ribbon.ts: ribbonRows, dayLabel, rangeLabel"]
    Now["Shared_Clock now"] --> R
    Now --> D["dusk.ts: sunTimes, isDusk, duskAlertDue"]
    Loc["lonLat (device only)"] --> D
    R --> UI["UI rewrite"]
    D --> UI
```

## Components and interfaces

### `src/lib/ribbon.ts`

```ts
import type { Trail } from './follower';

export type RibbonRow =
  | { kind: 'covered'; count: number; firstStart: number; lastStart: number; metres: number; glyphWalkIndex: number }
  | { kind: 'more'; count: number; metres: number }
  | { kind: 'walk'; walkIndex: number; metres: number; hasIt: boolean; itT: number; isLast: boolean };

export function ribbonRows(trail: Trail, itDist: number, opts?: { maxWalkRows?: number }): RibbonRow[];
export function dayLabel(t: number, now: number): string;
export function rangeLabel(a: number, b: number, now: number): string;
```

#### `ribbonRows` algorithm

Let `n = trail.walks.length`. Distances come from `walks[i].distance`; the start offset of walk `i` is `i === 0 ? 0 : cumEnd[i - 1]`.

1. `n === 0` returns `[]` (4.1).
2. `d = Number.isFinite(itDist) ? Math.max(itDist, 0) : (itDist === Infinity ? Infinity : 0)`. `NaN` and negatives become 0 (1.1, 4.5). `+Infinity` stays and means caught.
3. `caught = d >= trail.total`. `itWalk = caught ? n - 1 : first i with d < cumEnd[i]` (a linear scan or binary search; both give the first index, 1.2, 1.3). Because `d < total = cumEnd[n - 1]` when not caught, a match always exists.
4. `itT`: if `caught`, 1. Otherwise `clamp((d - start) / distance, 0, 1)`, and 0 if `distance <= 0` (2.3, 2.4). A non-caught `itWalk` always has `distance > 0` (its `cumEnd` exceeds `d` and the previous `cumEnd` is at most `d`), so the zero-distance branch is reached only through the caught case, where Criterion 1.3 wins.
5. If `itWalk > 0`, push the `covered` row: `count = itWalk`, `firstStart = walks[0].start`, `lastStart = walks[itWalk - 1].start`, `metres = sum of distance over 0..itWalk-1`, `glyphWalkIndex = itWalk - 1` (1.4, 1.5). Metres are summed from the distances, not from `cumEnd[itWalk - 1]`, so every row uses one source and the sum matches `total` as closely as the data allows.
6. `limit = max(floor(opts.maxWalkRows) , 2)`, or 3 when absent or not finite (3.1, 3.7). `tail = n - itWalk` is the number of walks that would become Walk_Rows.
7. If `tail <= limit`: push a `walk` row for each `i` in `itWalk..n-1` (3.2).
8. Otherwise: push the `itWalk` row; push rows for `itWalk + 1 .. itWalk + (limit - 2)`; push `more` with `count = (n - 2) - (itWalk + (limit - 2))` and `metres` from the distances of those walks; push the row for `n - 1` (3.3 to 3.5). Walk_Rows pushed are `1 + (limit - 2) + 1 = limit`. `count` is at least 1 because `tail > limit` means `n - itWalk >= limit + 1`, so `n - 2 - itWalk - limit + 2 = n - itWalk - limit >= 1`.

A `walk` row is built by one helper: `walkIndex`, `metres = distance`, `hasIt = i === itWalk`, `itT = hasIt ? itT : 0`, `isLast = i === n - 1` (2.2, 2.5, 2.6).

The function builds new objects and never writes to `trail` or `opts` (4.6). It has no loops over anything but walks, so cost is O(n).

#### Resolved ambiguities

- A caught Trail whose last walk has distance 0: the spec gives both "itT = 1 when caught" and "itT = 0 when distance is 0". Caught takes precedence (Criterion 2.4), because the caught rule is stated first and describes the state of the whole Trail.
- `maxWalkRows` below 2 is not an error: the effective limit is `max(maxWalkRows, 2)`, because the overflow shape needs a row for It and a row for the last walk. With a limit of 2 the shape is It row, More row, last row.
- With `limit = 2` and `tail = 2` there is no overflow, so there is no empty More_Row.
- `+Infinity` for `itDist` is treated as caught, not as 0, because it is greater than `total`. `NaN` has no order, so it is 0.

#### `dayLabel` and `rangeLabel`

```ts
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
```

`dayIndex(ms)` is `Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000` using the local fields of `new Date(ms)`. This yields a whole number per local calendar day, and the difference of two such numbers is exact across daylight-saving changes (5.1).

`diff = dayIndex(now) - dayIndex(t)`:

| `diff` | Result |
|---|---|
| `<= 0` (same day or future) | `Today` (5.2, 5.7) |
| `1` | `Yesterday` |
| `2..6` | `WEEKDAYS[local weekday of t]` |
| `>= 7` | `${day} ${MONTHS[month]}`, plus ` ${year}` when the local year of `t` differs from that of `now` |

Non-finite `t` or `now` returns `Today` (5.11). Name tables are fixed in code instead of `toLocaleDateString('en-GB')`, because newer ICU data prints `Sept` for September in `en-GB`, and runtimes differ (5.8). The names equal the `en-GB` forms in every other case.

`rangeLabel(a, b, now)` computes both labels once, returns the first if they are equal, and otherwise `` `${la} to ${lb}` `` (5.9, 5.10).

### `src/lib/dusk.ts`

```ts
export function sunTimes(t: number, lat: number, lon: number): { sunrise: number; sunset: number } | null;
export function isDusk(now: number, lonLat: [number, number] | null): boolean;
export function duskAlertDue(o: {
  now: number; lonLat: [number, number] | null; lead: number; eta: number;
  caught: boolean; walks: number; lastAlertAt: number;
}): boolean;
```

Constants: `DUSK_LEAD_MS = 30 * 60_000`, `ALERT_LEAD_M = 1000`, `ALERT_ETA_MS = 8 * 3_600_000`, `ALERT_INTERVAL_MS = 10 * 3_600_000`, `FALLBACK_FROM_MIN = 17 * 60 + 30`, `FALLBACK_TO_MIN = 6 * 60`.

#### `sunTimes`

Guard: any of `t`, `lat`, `lon` not finite, or `|lat| > 90`, returns `null` (6.5).

The calendar day is the Solar_Day: `solarDay = floor((t + lon / 15 * 3_600_000) / 86_400_000)`. This is the UTC day number shifted by the longitude's mean solar offset. It uses no machine time zone, so the same arguments give the same answer anywhere (6.6). `lon` is east positive.

Then the standard sunrise equation (Wikipedia "Sunrise equation", which follows the NOAA solar calculator), with angles in degrees:

1. `jd = solarDay + 2440587.5 + 0.5` (Julian date of noon UTC on that day number; `2440587.5` is the Julian date of the Unix epoch).
2. `n = Math.ceil(jd - 2451545.0 + 0.0008)` (whole days since J2000.0).
3. `Jstar = n - lon / 360` (mean solar time; the longitude correction).
4. `M = (357.5291 + 0.98560028 * Jstar) mod 360` (solar mean anomaly).
5. `C = 1.9148 sin M + 0.0200 sin 2M + 0.0003 sin 3M` (equation of the centre).
6. `lambda = (M + C + 180 + 102.9372) mod 360` (ecliptic longitude).
7. `Jtransit = 2451545.0 + Jstar + 0.0053 sin M - 0.0069 sin 2 lambda` (solar transit).
8. `sin delta = sin lambda * sin 23.4397°` (declination).
9. `cos omega = (sin(-0.833°) - sin lat * sin delta) / (cos lat * cos delta)`.
10. If `cos omega > 1` the sun never rises (Polar_Night); if `cos omega < -1` it never sets (Polar_Day). Both return `null` (6.4). At `|lat| = 90`, `cos lat` is about 0, so the division gives `±Infinity` or `NaN`; a non-finite `cos omega` also returns `null`.
11. `omega = acos(cos omega)`; `Jrise = Jtransit - omega / 360`; `Jset = Jtransit + omega / 360`.
12. Convert: `ms = (J - 2440587.5) * 86_400_000`.

`sunrise < sunset` holds because `omega > 0` after the guard (6.3). When `cos omega` is exactly ±1, `omega` is 0 or 180 and the result is degenerate but finite; this does not occur in the tests.

Accuracy: the equation is good to about a minute at mid latitudes and degrades near the polar circles, where the sun moves along the horizon. The 10 minute tolerance in Requirement 6.7 covers the range up to 66 degrees. The spec's sanity example gives sunrise near 08:30 UTC for Edinburgh; the equation as written gives about 08:24 UTC, which is inside the tolerance. The tests should assert against a value taken from the NOAA calculator for that date and place and keep the 10 minute tolerance.

Assumption: the transit falls within the Solar_Day it was computed for, which holds for all longitudes because the day number is shifted by the longitude. A sunset that falls after solar midnight (very high latitudes near the polar day boundary) is not handled specially.

#### `isDusk`

```ts
export function isDusk(now, lonLat) {
  if (lonLat) {
    const s = sunTimes(now, lonLat[1], lonLat[0]);   // lonLat is [lon, lat]
    if (s) return now >= s.sunset - DUSK_LEAD_MS || now < s.sunrise;
  }
  const d = new Date(now);
  const m = d.getHours() * 60 + d.getMinutes();
  return m >= FALLBACK_FROM_MIN || m < FALLBACK_TO_MIN;
}
```

`now >= sunset - 30 min` is the evening half. `now < sunrise` is the early-morning half: since `sunTimes` returns the times of the Solar_Day containing `now`, any `now` before that day's sunrise is still night from the previous evening (7.1 to 7.3). Between sunrise and `sunset - 30 min` the result is false. A non-finite `now` makes every comparison false and `new Date(NaN).getHours()` is `NaN`, so the function returns false and never throws.

`lonLat` is `[lon, lat]` as everywhere in the app (7.5). The local clock is read only from `new Date(now)` (7.6).

#### `duskAlertDue`

```ts
return o.walks > 0 && !o.caught && isDusk(o.now, o.lonLat)
  && (o.lead < ALERT_LEAD_M || o.eta < ALERT_ETA_MS)
  && o.now - o.lastAlertAt > ALERT_INTERVAL_MS;
```

Comparisons with `NaN` are false, so a `NaN` lead or ETA simply fails its half of the `||` (8.5, 8.6). `Infinity` ETA is not below 8 hours. Strict operators give the exact-boundary results in Criterion 8.4. With `lastAlertAt` of 0 the difference is `now`, far above 10 hours (8.7). The function short-circuits on cheap checks first, so `sunTimes` is computed only when it matters.

The App owns the caller's side: it passes the Shared_Clock as `now`, and stores `lastAlertAt` itself (for example as a number under its own key, decided when the UI is wired and covered by `privacy.md` as a timestamp only). This spec does not add storage.

## Data models

No new stored data. `RibbonRow` is a discriminated union on `kind`. `Trail` and `Walk` are unchanged. `dusk.ts` has no types of its own beyond inline parameter objects.

## Correctness properties

Each property is one fast-check test in `ribbon.test.ts` unless noted. Generators: a list of 0 to 12 walks, each with a `start` strictly increasing and a `distance` that is 0 about one time in five, otherwise 1 to 5000, turned into a Trail by `buildTrail`; `itDist` drawn from `fc.oneof(negatives, 0, values in 0..total, total, values above total)`; `maxWalkRows` from 0 to 8 or absent.

1. **Metres conserved.** The sum of `metres` over all rows equals `trail.total` within `1e-6 * max(1, total)`. Validates 4.3, 1.5, 3.5.
2. **One It.** A non-empty Trail has exactly one row with `hasIt`. Validates 2.7.
3. **Bounded rows.** The count of `walk` rows is at most `max(maxWalkRows ?? 3, 2)`. Validates 3.6.
4. **Coverage.** Expanding each row into the walk indices it stands for (`covered`: `0..count-1`; `walk`: `walkIndex`; `more`: the gap up to the next `walk` row) gives `0..n-1` exactly once and in order. Validates 4.2, 2.8.
5. **`itT` bounds.** Every `walk` row has `0 <= itT <= 1`, and rows with `hasIt` false have `itT` 0. Validates 2.3, 2.5.
6. **`isLast`.** Exactly one `walk` row has `isLast`, and it is the row for walk `n - 1`. Validates 2.6.
7. **It position.** The `hasIt` row's `walkIndex` is the first `i` with `itDist' < cumEnd[i]` (with `itDist'` the clamped value), or `n - 1` when caught. Validates 1.2, 1.3.
8. **No throw, no mutation.** `ribbonRows` never throws on any generated input, and a deep clone of the Trail taken before the call equals the Trail after. Validates 4.4, 4.6.
9. **Range label.** In `ribbon.test.ts` as a property over local `Date` constructors: `rangeLabel(a, a, now) === dayLabel(a, now)`. Validates 5.9.

The dusk module gets example tests only. Its properties are cheap to state but the sunrise equation is checked better against known values than against invariants.

## Error handling

- Empty Trail: `[]`.
- Zero-distance walks: no division by zero (guarded in `itT`); they still count as walks in `count` and coverage.
- `itDist` negative or `NaN`: 0. `Infinity`: caught.
- Non-finite `maxWalkRows`: default 3. Fractional: rounded down. Below 2: limit 2.
- `dayLabel` with non-finite input: `Today`.
- `sunTimes` with bad input or no sunrise or sunset: `null`. Every caller of `sunTimes` handles `null` (`isDusk` falls back to the clock).
- `isDusk` with a non-finite `now`: false.
- `duskAlertDue`: only comparisons and boolean operators, so it cannot throw.

## Testing strategy

- `src/lib/__tests__/ribbon.test.ts`: example tests and the properties above (fast-check, at least 200 runs each). Example Trails are built with `buildTrail` from walks with no GPS points, so `distance` alone drives the result.
- `dayLabel` and `rangeLabel` tests build `now` and `t` with `new Date(y, m, d, h, min).getTime()`, so they are correct in every time zone. They include 6 and 7 days ago, a year boundary (`now` on 5 Jan, `t` on 28 Dec), a future time, and a spring-forward and fall-back date for the machine's zone (using local constructors, the day arithmetic holds whatever the zone).
- `src/lib/__tests__/dusk.test.ts`:
  - `sunTimes`: compare with `Date.UTC(...)` values and a tolerance of `10 * 60_000`. Cases: Edinburgh 3 Dec 2026; Edinburgh at midsummer (sunrise about 03:30 UTC, sunset about 20:20 UTC); Quito or Nairobi near 06:00 and 18:00 local solar time all year; Sydney in December (sunset around 09:00 UTC); `null` for Tromsø (69.65 N, 18.96 E) on 21 June and 21 December. Expected values come from the NOAA solar calculator and are written next to each case as comments.
  - `isDusk`: just before and after `sunset - 30 min` and `sunrise` for Edinburgh using UTC `now` values; a mid-day `now` is false; a null `lonLat` and a polar `lonLat` use the Clock_Fallback with `now` built from local constructors at 17:29, 17:30, 05:59 and 06:00.
  - `duskAlertDue`: each conjunct false in turn with the others true; `lead` 999 and 1000; `eta` just under and exactly 8 hours; `lastAlertAt` exactly 10 hours ago and 10 hours and 1 ms ago; `Infinity` and `NaN` inputs.
  - A test that the module never reads the system clock: `vi.spyOn(Date, 'now')` and assert it was not called while exercising all three functions.
- Time zones: run the two files under `TZ=UTC`, `TZ=Europe/London`, `TZ=America/Los_Angeles` and `TZ=Asia/Kolkata` once during the checkpoint.
- Checkpoint command: `npx vitest run src/lib/__tests__/ribbon.test.ts src/lib/__tests__/dusk.test.ts` then `npx tsc -b`. The full suite and lint are left to the UI work that consumes these modules.
