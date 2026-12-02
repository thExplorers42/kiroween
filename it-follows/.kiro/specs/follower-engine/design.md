# Design: follower engine

## Overview

`src/lib/follower.ts` is a pure module. Given the user's walks, the list of stalls, Its pace and a time `now`, it returns where It is and how far behind the user it is. Nothing about It is stored. The UI calls `buildTrail` when walks change and `simulate` whenever the clock ticks (about once per second while visible), then `pointAt` and `sliceTrail` to draw.

```
walks ──► buildTrail ──► Trail ─┬─► simulate(trail, stalls, pace, now) ──► FollowerState
                                ├─► pointAt(trail, itDist)            ──► TrailPoint (map marker)
                                └─► sliceTrail(trail, 0, itDist)      ──► covered lines (red)
finished walk ──► shakeOffFor(walksBefore, stalls, pace, walk) ──► Stall | null
```

## Data model

From `src/lib/types.ts`:

- `Pt = [lon, lat, timestampMs]`
- `Walk { id, name?, start, end, points: Pt[], distance (m), steps, stepSource: 'motion' | 'estimate' | 'manual' }`. Manual walks have `points: []` and usually `start === end`.
- `Stall { at, duration, reason: 'shook-off' | 'rest-day' }`.
- `Settings.paceMPerDay`, default 3,500. The demo seed sets 4,200.

From `src/lib/follower.ts`:

- `Trail { walks (sorted), cumEnd: number[], cumPts: number[][], total }`
- `FollowerState { itDist, youDist, lead, caught, caughtSince, catches, eta, stalledUntil, speed }`
- `TrailPoint { lonLat, walkIndex, offMap }`
- Constants: `msPerDay = 86_400_000`, `SHAKE_OFF_M = 1000`, `SHAKE_OFF_STALL_MS = 12 h`.

## Algorithms

### buildTrail (Req 1)

Sort a copy of the walks by `start`. Keep a running offset `off`. For each walk with points, push `off` then add haversine segment lengths. If the raw length differs from `walk.distance` by more than 1 m, scale the cumulative values about `off` by `distance / raw`, so the stored distance (which may have been filtered differently during recording) is the source of truth. Add `walk.distance` to `off` and push it to `cumEnd`. Walks without points get an empty `cumPts` entry but still extend `cumEnd`.

### userDistanceAt (Req 3.3)

Walk through the sorted walks. Completed walks contribute their `cumEnd`. For the walk in progress at `t`, find the last point with timestamp `<= t` and use its cumulative distance. Stop at the first walk that starts after `t`.

### simulate (Req 2 to 6)

Event-driven integration rather than ticking. Speed `v = pace / msPerDay`.

1. If there is no first walk or it has not ended, return lead = youDist, ETA = youDist / v.
2. `t0 = first.end`. Collect event times strictly between `t0` and `now`: every walk end, every stall start and end. Add `now`. Sort.
3. State: `f = 0` (It), `L = cumEnd[0]` (completed trail), `caught = false`, `catches = 0`.
4. For each event `e`: let `dt = e - t`. If not stalled at `t` (stalls are half-open `[at, at + duration)`), then if `L - f <= v * dt` It arrives: set `f = L`, and if not already caught mark caught, increment `catches`, `caughtSince = t + (L - f) / v`. Otherwise `f += v * dt`. Then set `t = e` and recompute `L` as the completed distance at `e`. If `L` grew by more than 0.5 m and It was caught with more than 0.5 m of room, clear caught.
5. `lead = max(0, youDist - f)`. `eta = 0` if caught, else `lead / v` plus remaining stall time.

Because stall bounds are events, "stalled at the start of the interval" is the same as "stalled for the whole interval". Cost is O((W + S) log(W + S) + (W + S) * W) per call because `completedDistance` scans walks; fine for thousands of walks. If history grows large, replace the scan with a pointer that advances alongside the sorted events.

### pointAt (Req 7)

Find the first walk whose `cumEnd >= dist` (or the last walk). If it has no points, search backwards for the last GPS point, then forwards for the first, and return it with `offMap: true`. Otherwise clamp at the ends and binary search `cumPts` for the segment, then linearly interpolate lon and lat. Linear interpolation in degrees is accurate enough for segments of a few metres.

### sliceTrail (Req 7.5)

For each walk with points whose cumulative range overlaps `[from, to]`, emit the interpolated start, all interior points strictly inside the range, and the interpolated end. Drop lines with fewer than 2 points.

### shakeOffFor (Req 6)

If `walk.distance < 1000`, return null. Simulate the trail built from `walksBefore` at `walk.start`. If caught, return a 12 h stall starting at `walk.end`. The caller (recording flow, demo seed) appends the stall to `AppData.stalls` when saving the walk.

### Rest token stall (Req 8, planned)

`restStall(stalls, spentAt)` returns `{ at, duration: 24 h, reason: 'rest-day' }` where `at = max(spentAt, end of any stall covering spentAt)`. No change to `simulate` is needed beyond widening the `reason` type.

## Correctness properties

These are the invariants for property-based tests in `src/lib/__tests__/follower.property.test.ts` (planned, fast-check). Generators produce 1 to 12 non-overlapping walks (each `end >= start`, next `start >= previous end`), a mix of GPS walks (2 to 40 points, timestamps inside `[start, end]`) and manual walks (`points: []`), 0 to 4 stalls, pace 500 to 20,000 m/day, and query times from before the first walk to 30 days after the last.

| # | Property | Validates |
|---|---|---|
| P1 | It never passes you: `itDist <= completedDistance(now) + 1e-6` | 3.1 |
| P2 | Lead is never negative: `lead >= 0` and `lead === max(0, youDist - itDist)` | 3.2 |
| P3 | Monotone: for `t1 <= t2`, `simulate(t1).itDist <= simulate(t2).itDist + 1e-6` | 3.4 |
| P4 | Never faster than pace: `simulate(t2).itDist - simulate(t1).itDist <= v * (t2 - t1) + 1e-6` | 2.3 |
| P5 | Determinism: calling `simulate` twice with equal inputs, or with walks in shuffled order, gives equal results | 2.5, 2.6, 1.1 |
| P6 | Stall freezes It: for `t1, t2` both inside one stall, `itDist` is equal | 6.4, 8.2 |
| P7 | Caught means at the end: if `caught` then `completedDistance(now) - itDist <= 0.5` (the resume threshold) and `eta === 0` | 4.1, 4.2 |
| P8 | Trail length: `buildTrail(walks).total === sum(walk.distance)` | 1.2, 1.4 |
| P9 | `pointAt` stays on the trail: for GPS walks, the returned point lies within the bounding box of the segment's two points | 7.1, 7.2 |
| P10 | Off-map flag: `pointAt(d).offMap` is true exactly when `d` falls strictly inside a manual walk's span (between the previous walk's `cumEnd` and its own) | 7.3 |

## Error handling

- Empty walk list: `buildTrail` returns an empty trail, `simulate` returns zeros, `pointAt` returns null. The UI shows the empty state.
- All walks manual: `pointAt` returns null because no GPS point exists. The UI hides Its marker and says It is off the map.
- Pace 0: `v = 0`, It never moves, ETA is `Infinity`. `fmtDuration` renders `∞`.
- Walks with a single point: cumulative array has one entry; `pointAt` returns that point.
- Overlapping walks (should not happen; the recorder only allows one walk at a time) would make `userDistanceAt` stop at the first in-progress walk. Import validation rejects them.
- Clock skew: a `now` earlier than the first walk end gives the "not started" state rather than negative values.

## Testing strategy

- Example tests in `src/lib/__tests__/follower.test.ts` (exist, passing) cover: constant pace and ETA, catching up on rest days, resuming after a new walk, 12 h shake-off, interpolation, off-map manual steps, and the demo seed shape.
- Property tests (planned) cover P1 to P10 with fast-check, 200 runs each, with shrinking to a minimal failing walk list.
- The agent hook `.kiro/hooks/follower-tests.json` runs both files whenever `follower.ts` or `stats.ts` changes.
