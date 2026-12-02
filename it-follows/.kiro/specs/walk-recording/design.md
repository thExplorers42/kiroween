# Design: walk recording

## Overview

Recording is a React hook, `useRecorder` (`src/hooks/useRecorder.ts`), that owns the browser APIs (geolocation, device motion, wake lock, timers) and exposes `{ state, error, live, start, stop, cancel }`. Pure pieces live in `src/lib`: the step detector (`steps.ts`), geometry (`geo.ts`) and stats (`stats.ts`). The App saves the returned `Walk` into `AppData`, applies shake-off, and persists with `store.save`.

```
tap Start ─► requestMotion() ─► StepDetector ◄── devicemotion events
          └► wakeLock.request('screen')
          └► geolocation.watchPosition ─► filter (accuracy, jitter, speed) ─► LiveWalk.points/distance
every 1 s ─► publish(): steps = trusted sensor count or round(distance / stride)
tap Stop  ─► Walk | null ─► App: shakeOffFor ─► stalls ─► save(AppData)
```

## Data model

`LiveWalk { start, points: Pt[], distance, steps, stepSource, accuracy, simulated }` is the in-progress record held in a ref and mirrored to state for rendering. On stop it becomes a `Walk`:

- `id`: `w-` plus base-36 start time.
- `name`: `walkTitle(start)`, for example "Tuesday evening walk".
- `end`: max of stop time and last fix timestamp.

Rest days are not stored as a counter. `restBank(walks, stalls, now, goal)` in `src/lib/stats.ts` derives `{ earned, spent, balance }`. Spending a rest day stores a `Stall { at: now, duration: REST_DAY_MS, reason: 'rest-day' }`.

## Algorithms

### GPS filter

Constants in `useRecorder.ts`: `MAX_ACCURACY_M = 35`, `MIN_MOVE_M = 4`, `MAX_SPEED_MS = 7`. A fix is rejected if accuracy is worse than 35 m, if it is under 4 m from the last accepted fix, or if `distance / max(1 s, dt)` exceeds 7 m/s. `watchPosition` uses `enableHighAccuracy: true`, `maximumAge: 2000`, `timeout: 30000`.

### Step detection

`StepDetector.push(ax, ay, az, t)` with `accelerationIncludingGravity`:

1. Magnitude, then exponential smoothing (alpha 0.35).
2. Slow running mean (alpha 0.02) and mean absolute deviation (alpha 0.02).
3. Threshold `mean + max(0.6, 1.1 * dev)`.
4. A step is a local maximum above the threshold, 280 ms to 2,500 ms after the previous peak. The first peak after a pause arms the window without counting.

Trust rule in `publish()`: use the sensor count only when it has more than 200 samples and its count exceeds half of the stride estimate; otherwise use `round(distance / strideM)`.

### Daily stats

`lastDays(walks, now, n)` buckets by `dayKey(walk.end)` in local time. `streak(walks, now, goal)` walks back up to 365 days; an unmet today is skipped rather than ending the streak.

### Banked rest days

`restBank`: group steps by local day of `walk.end` (only walks ended by `now`); each day with `steps >= goal * BANK_MULTIPLE` (1.5) earns one; `spent` counts `'rest-day'` stalls at or before `now`; `balance = clamp(earned - spent, 0, BANK_MAX = 3)`. Because both sides are derived from history, the balance survives export and import unchanged.

### Shake-off on save

```
const stall = shakeOffFor(data.walks, data.stalls, settings.paceMPerDay, walk);
next = { ...data, walks: [...data.walks, walk], stalls: stall ? [...data.stalls, stall] : data.stalls };
save(next);
```

### Export and import

Export: `JSON.stringify(data)` into a `Blob`, `URL.createObjectURL`, a temporary `<a download="it-follows-YYYY-MM-DD.json">`, revoke the URL. Import: `<input type="file" accept="application/json">`, `file.text()`, `JSON.parse`, validate shape, force `mode` to the current mode, merge `DEFAULT_SETTINGS`, then save. Validation lives in a pure `validateImport(raw): AppData | string` (planned, `src/lib/store.ts`) so it can be tested.

## Error handling

| Situation | Behaviour |
|---|---|
| No `navigator.geolocation` | `state = 'error'`, message offers manual entry |
| Permission denied | stop watch, release wake lock, message on how to allow it |
| Timeout or position unavailable | keep watching, show "No GPS fix yet. Step outside or wait a moment." |
| Motion denied or missing | silent fallback to stride estimate |
| Wake lock rejected | ignored; recording continues |
| Walk too short on stop | `stop()` returns null; UI says the walk was too short to save |
| localStorage throws | `save` swallows the error; app keeps state in memory |
| Unmount while recording | cleanup clears the watch, interval, motion listener and wake lock |

## Testing strategy

- Unit tests (planned) for `StepDetector` with synthetic sine-wave acceleration at 1.8 Hz (should count about 1.8 steps per second) and with flat noise (should count close to zero).
- Unit tests (planned) for a pure `acceptFix(prev, next)` extracted from the hook, covering the three filters.
- Existing tests cover `lastDays` and `streak` through the demo seed; add direct tests for `streak` edge cases (unfinished today, gap yesterday) and `restBank` (cap at 3, spent count).
- Manual check on a phone: record a 5 minute walk, compare distance with a known route, check the wake lock keeps the screen on.
