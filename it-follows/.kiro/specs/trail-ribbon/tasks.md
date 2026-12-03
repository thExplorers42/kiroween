# Implementation Plan: Trail Ribbon

## Overview

TypeScript throughout. Two pure modules with no dependencies, built and tested one at a time: `src/lib/ribbon.ts`, then `src/lib/dusk.ts`. Export names and shapes are fixed by the UI rewrite and must match `requirements.md` exactly. `fast-check` and `vitest` are already dev dependencies.

Tick a task only when its code exists.

## Tasks

- [x] 1. Implement `src/lib/ribbon.ts`
  - [x] 1.1 Types and `ribbonRows`
    - Export `RibbonRow` and `ribbonRows(trail, itDist, opts?)`. Import only `type { Trail }` from `./follower`.
    - Clamp `itDist` (negative and `NaN` to 0, `Infinity` caught). Find It_Walk with a strict `<` against `cumEnd`; caught uses the last walk with `itT` 1.
    - Emit the Covered_Row (one, only when It_Walk is not the first walk), the It_Walk row, then the remaining walks. Apply the overflow shape with effective limit `max(floor(maxWalkRows), 2)`, default 3, and no More_Row when it would be empty.
    - Build new objects. Do not mutate the Trail or the options.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 10.1, 10.2, 10.3, 10.5, 10.6_
  - [x] 1.2 `dayLabel` and `rangeLabel`
    - Count local calendar days with `Date.UTC(localYear, localMonth, localDate) / 86_400_000`. Use fixed weekday and month name tables, with `Sep` for September.
    - `diff <= 0` is `Today`, 1 is `Yesterday`, 2 to 6 is the weekday, 7 or more is `d MMM` with the year appended when it differs from `now`'s year. Non-finite input returns `Today`.
    - `rangeLabel` returns the single label when both ends match, otherwise `A to B`.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 10.1, 10.3, 10.6_

- [x] 2. Ribbon tests
  - [x]* 2.1 Example tests in `src/lib/__tests__/ribbon.test.ts` for `ribbonRows`
    - Empty Trail; one walk; It at 0; It exactly on a boundary; caught at `total` and above; negative and `NaN` `itDist`; zero-distance walks (first, middle, last); Covered_Row fields; `itT` mid-walk; overflow shapes for `maxWalkRows` 3, 2, 1, 0 and 5; no empty More_Row; `isLast`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 4.1, 4.4, 4.5, 9.1_
  - [x]* 2.2 Property tests in the same file
    - Properties 1 to 8 of the design: metres conserved, one It, bounded rows, coverage in order, `itT` bounds, `isLast`, It position, no throw and no mutation. Generate Trails with `buildTrail`, including zero-distance walks, `itDist` below 0, inside and above `total`, and `maxWalkRows` from 0 to 8 or absent.
    - _Requirements: 1.2, 1.3, 2.3, 2.5, 2.6, 2.7, 2.8, 3.6, 4.2, 4.3, 4.4, 4.6, 9.2_
  - [x]* 2.3 Label tests in the same file for `dayLabel` and `rangeLabel`
    - Build every timestamp with `new Date(y, m, d, h, min)`. Cover same day, yesterday, 2 and 6 days ago, 7 days ago, a different year, a year boundary, a future time, September, a daylight-saving boundary, non-finite input, and `rangeLabel` equal and unequal ends (including the property `rangeLabel(a, a, now) === dayLabel(a, now)`).
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 9.3_

- [x] 3. Implement `src/lib/dusk.ts`
  - [x] 3.1 `sunTimes`
    - Guard non-finite input and `|lat| > 90`. Compute the Solar_Day from `t` and `lon / 15` hours (no machine time zone). Apply the sunrise equation with altitude -0.833 degrees, return epoch ms, return `null` when `cos omega` is outside -1 to 1 or not finite.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 10.1, 10.3, 10.4_
  - [x] 3.2 `isDusk`
    - With `lonLat` (`[lon, lat]`) and a non-null `sunTimes`: true when `now >= sunset - 30 min` or `now < sunrise`. Otherwise use the local clock through `new Date(now)`: true from 17:30 up to but not including 06:00.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 10.3_
  - [x] 3.3 `duskAlertDue`
    - The conjunction from Requirement 8.1 with strict comparisons. Cheap checks first. Never throws.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 10.1, 10.3, 10.4, 10.6_

- [x] 4. Dusk tests
  - [x]* 4.1 `sunTimes` example tests in `src/lib/__tests__/dusk.test.ts`
    - Compare with `Date.UTC` values and a tolerance of 10 minutes. Cases: Edinburgh 3 Dec 2026, Edinburgh near midsummer, an equatorial city, Sydney in December, `null` for Tromsø on 21 June and 21 December, and `null` for non-finite input. Take expected values from the NOAA solar calculator and note the source next to each.
    - Also assert `sunrise < sunset` and that the result is the same for `t` anywhere inside the same Solar_Day.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 9.4_
  - [x]* 4.2 `isDusk` and `duskAlertDue` example tests in the same file
    - `isDusk`: just before and after `sunset - 30 min`, just before and after `sunrise`, mid-day, `lonLat` null, polar `lonLat`, and the fallback at 17:29, 17:30, 05:59 and 06:00 (local constructors).
    - `duskAlertDue`: each conjunct false in turn with the others true; `lead` 999 and 1000; `eta` just under and exactly 8 hours; `lastAlertAt` exactly 10 hours ago and 1 ms past; `Infinity` and `NaN`; `lastAlertAt` 0.
    - A test that `Date.now` is never called (`vi.spyOn(Date, 'now')`) while all three functions run.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 9.5, 10.3_

- [x] 5. Checkpoint
  - Run only `npx vitest run src/lib/__tests__/ribbon.test.ts src/lib/__tests__/dusk.test.ts` and `npx tsc -b`. Repeat the two test files under `TZ=UTC`, `TZ=Europe/London`, `TZ=America/Los_Angeles` and `TZ=Asia/Kolkata`.
  - _Requirements: 9.6, 9.7_
