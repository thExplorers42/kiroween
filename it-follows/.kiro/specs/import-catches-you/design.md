# Bugfix Design: importing history must not catch you

## Overview

Add an optional `origin { at, dist }` to `AppData`. `simulate()` takes it as an optional fifth argument and, when present, starts It at `dist` at time `at` instead of at distance 0 at the end of the first walk. A pure helper `originAfterImport()` in `follower.ts` computes the origin for an import. The GPX preview and `App` both call it, so the preview shows exactly what confirm does. With no origin, `simulate()` takes the same path as today.

Requirements covered: see `bugfix.md` (1.x defects, 2.x fixes, 3.x preserved).

## Data model

`src/lib/types.ts`:

```ts
/** At time `at`, It stood at trail distance `dist`. Set by importing history. */
export interface Origin {
  at: number;   // shared-clock ms
  dist: number; // metres along the sorted trail, imported walks included
}

export interface AppData {
  // ...existing fields
  /** Optional. Absent in data saved before this fix and in demo data. */
  origin?: Origin;
}
```

`store.ts` `load()`: keep `origin` only if both fields are finite numbers and `dist >= 0`; otherwise drop it. `emptyData()` leaves it undefined. JSON import in Settings goes through the same validation. `wipe` already removes the whole key. No migration is needed, and `version` stays 1.

## Engine change: `simulate(trail, stalls, pace, now, origin?)`

```ts
export function simulate(trail, stalls, paceMPerDay, now, origin?: Origin): FollowerState
```

1. Existing guard: no walks gives the zero state. Without an origin, keep the `first.end > now` guard as now.
2. With an origin:
   - `L0 = completedDistance(trail, origin.at)`; `f0 = clamp(origin.dist, 0, L0)`.
   - If `now < origin.at`: return a pinned state with `itDist = min(f0, completedDistance(trail, now))`, `caught = false`, `catches = 0`, `eta = lead / v`. This covers demo time skips backwards and clock skew without a jump later.
   - Otherwise `t0 = origin.at`, `f = f0`, `L = L0`.
3. Without an origin: `t0 = first.end`, `f = 0`, `L = trail.cumEnd[0]`. (`completedDistance(trail, first.end)` can be larger than `cumEnd[0]` if another walk ends at the same instant. To keep output identical, do not replace this line; only the origin branch uses `completedDistance`.)
4. The event loop is unchanged. Events are already filtered to `> t0`, so walk ends and stall bounds before `origin.at` are ignored. Stalls that cover `origin.at` still apply because `stalledAt` reads the full list.
5. Catches are counted only inside the loop, which starts at `origin.at`, so none before it are counted.

Why `catches` is not "start at 1 and subtract": the loop never sees time before `t0`, so there is nothing to subtract.

### `originAfterImport`

```ts
export function originAfterImport(args: {
  walksBefore: Walk[];
  imported: Walk[];
  stalls: Stall[];
  pace: number;
  now: number;
  originBefore?: Origin;
}): Origin
```

1. `before = simulate(buildTrail(walksBefore), stalls, pace, now, originBefore)`. `leadBefore = walksBefore.length ? before.lead : 0`.
2. `after = buildTrail([...walksBefore, ...imported])`; `total = completedDistance(after, now)`.
3. `weekWalked` = sum of `distance` of walks in `[...walksBefore, ...imported]` with `end` in `(now - 7 * msPerDay, now]`. Chosen by `end`, so a walk in progress is not counted twice and a walk that started before the window but ended inside it counts whole. This favours the user by a small amount.
4. `lead = min(total, max(leadBefore, weekWalked, pace))`. `pace` is `paceMPerDay`, which is one day of Its pace in metres.
5. Return `{ at: now, dist: total - lead }`.

Properties of the result when `total > 0` and `pace > 0`:

- `lead > 0` unless `total = 0`, so It is not caught at `now`. When `total = 0` (nothing imported and no walks) there is no trail and the state is the zero state.
- `lead >= leadBefore` (capped by `total`), so importing never moves It closer. Because `leadBefore <= youDist_before <= total`, the cap never lowers it below `leadBefore`.
- Trail coordinates shift when imported walks sort before existing ones, which is why the origin is recomputed on every import instead of adjusted. `dist` is always expressed in the new trail's coordinates.
- A later import replaces the origin. This is the point of passing `originBefore`: the lead before comes from the current origin.

Trade-off: the helper runs on every import, not only on imports that precede the first walk. It is simpler and correct under coordinate shifts, but a caught user who imports recent walks that are not duplicates gets a lead of at least the week walked, and so is un-caught. That is accepted: the walks are real distance walked, nothing is punishing, and shake-off by walking is unaffected. The alternative (apply only when `isBugCondition`) needs shifting an old origin through inserted walks. Revisit if abuse matters.

## Callers

| Place | Change |
|---|---|
| `App.tsx` `st` | `simulate(trail, data.stalls, pace, now, data.origin)`; add `data.origin` to the memo deps. |
| `App.tsx` `onImportWalks` | `const origin = originAfterImport({ walksBefore: d.walks, imported: walks, stalls: d.stalls, pace: d.settings.paceMPerDay, now, originBefore: d.origin })`; `setData(d => ({ ...d, walks: [...d.walks, ...walks], origin }))`. Compute inside the updater from `d`, not from a stale closure. Leaves `stalls`, `settings`, `clockOffset`, `lastTapeAt` alone. |
| `App.tsx` caught overlay trigger | No change. It follows `st.caught`/`st.catches`, which are now correct. Confirm that the overlay does not fire from a `catches` increase that predates the import (it reads the new state, whose catches count only after the origin). |
| `GpxImport.tsx` | New prop `origin?: Origin`. `before = simulate(trail, stalls, pace, now, origin)`. `after = simulate(buildTrail([...existing, ...newWalks]), stalls, pace, now, originAfterImport({...}))`. Lead line shows `before.lead → after.lead`. `Walks.tsx` passes `data.origin` down. |
| `shakeOffFor` | Add optional `origin?: Origin` and pass it to `simulate` so "was caught at walk start" agrees with the app. `App.tsx` passes `d.origin`. Demo calls stay as they are. |
| `Tape.tsx` | Pass `origin` through its props to `simulate`. Samples before `origin.at` use the pinned state. |
| `copy.ts` `importImpactLines` | After a fix, `after.caught` is false in the bug case, so the existing "lead behind" and ETA lines apply. The "start of the trail" line (hadTrail false) now also gets the lead sentence. Normal and calm variants stay side by side. No new threat wording. |

## Bug condition and expected behaviour

`isBugCondition` and the fix and preservation properties are in `bugfix.md`. In short: when an import puts a walk before the first existing walk (or the app was empty), the new state is not caught, has zero catches, and has lead equal to the Import lead. In every other case the output of `simulate` with no origin is identical.

## Correctness properties

Added to `src/lib/__tests__/follower.property.test.ts` (same generators: `walksArb`, `paceArb`, `stallsArb`, `RUNS`). An `originArb` is derived: pick a time `at` in `[first.end, last.end + 30 days]`, pick `dist` in `[0, completed(at)]`.

| # | Property | Validates |
|---|---|---|
| O1 | Preservation: `simulate(trail, stalls, pace, t, undefined)` equals the result of the unmodified function for any input. Implemented by keeping the old function's results as a golden check: compare against a frozen reference copy `legacySimulate` in the test file. | 3.1, 3.4 |
| O2 | Not caught at origin: for an origin from `originAfterImport` with `total > 0`, `simulate(..., origin.at, origin)` has `caught === false`, `catches === 0` and `lead > 0`. | 2.4 |
| O3 | Catches only after the origin: for any `origin` and `t >= origin.at`, `s.catches` equals the number of caught episodes in a reference run that starts at `origin.at`; and `s.caughtSince === null \|\| s.caughtSince >= origin.at`. | 2.4 |
| O4 | Import lead formula: for any `walksBefore`, `imported`, `now`, with `after = simulate(buildTrail(all), stalls, pace, now, originAfterImport(...))` evaluated at `now`, `after.lead === min(total, max(leadBefore, weekWalked, pace))` within 1e-6. | 2.2 |
| O5 | Import never closes the gap: `after.lead >= before.lead - 1e-6` when `walksBefore` is non-empty. | 2.3 |
| O6 | Never caught by an import in the bug condition: when `isBugCondition`, `after.catches === 0` and `!after.caught` at `now`. | 1.1, 1.2, 1.3, 2.6 |
| O7 | Determinism: equal inputs with an origin give equal state, and shuffling the walk order gives the same state. | 3.4 |
| O8 | Engine rules with an origin, for `t >= origin.at`: never passes you (`itDist <= completed(t) + 1e-6`), lead `>= 0` and equals `max(0, youDist - itDist)`, monotone in `t`, never faster than pace between two times after the origin, frozen inside a stall. These repeat P1 to P4 and P6 with an origin. | 3.4 |
| O9 | Clamp: an origin with `dist` larger than the completed trail at `at`, or negative, behaves as the clamped value, and does not throw. | 2.4 |
| O10 | Pinned before the origin: for `t < origin.at`, `caught === false`, `catches === 0`, and `itDist <= origin.dist`. | 2.4 |

The ten existing properties P1 to P10 stay untouched and run with no origin, which proves preservation at the property level.

## Example tests (`follower.test.ts`)

1. The repro: one 1 km walk today, an imported 2 km walk 21 days ago, pace 3500. Without the fix `catches >= 1`. With the origin from `originAfterImport`: `caught === false`, `catches === 0`, lead `= min(total, max(leadBefore, weekWalked, pace))`. For this fixture `total = 3000`, the 2 km walk is outside the 7-day window so `weekWalked = 1000`, and `leadBefore <= 1000`, so `lead = min(3000, 3500) = 3000` and `origin.dist = 0`. The lead is capped at the whole trail, so It starts at the first imported step.
2. Empty app, import only past walks: not caught, lead equals the Import lead.
3. After the import, 2 days of rest: It advances at pace from `origin.dist` and can catch the user later. The catch count is then 1 and counts only that.
4. Existing caught user, import of recent walks: lead is at least the lead before; nothing is lost.
5. `load()` with a malformed origin drops it; without an origin loads unchanged.

## Edge cases

- `now < origin.at` (demo time skip backwards): pinned, covered by O10.
- Walks removed so the trail is shorter than `origin.dist`: clamped to the completed trail (O9). The user may then be caught by the normal rules, which is the same as deleting walks today.
- Pace 0: `lead = min(total, max(leadBefore, weekWalked, 0))`, It never moves, `eta` is `Infinity`, as now.
- Imported walks all in the future are `future` status and cannot be imported, so `end <= now` holds for imports.
- A stall that covers `origin.at` keeps It still, as with any stall.

## Out of scope

No change to parsing, classification or duplicate rules. No UI beyond the preview numbers and the existing copy. No change to the caught overlay component. Tape UI is unchanged apart from the extra argument.


## Revision 2 (judge review)

Requirements: `bugfix.md`, "Revision 2 (judge review)" (1.5, 1.6, 2.2r to 2.4r, 2.6r, 2.8, 2.9, 3.8). This section replaces the `originAfterImport` steps 3 and 4, the O2 to O10 rows that encode the old formula, and the `catches` rule in "Engine change".

### Data model

```ts
export interface Origin {
  at: number;
  dist: number;
  /** Catches counted at `at`, before the import. Absent in older data: counts as 0. */
  catches?: number;
}
```

`validOrigin` in `store.ts` keeps `catches` when it is a finite integer `>= 0`. A missing `catches` stays missing (so older origins round-trip unchanged). A present but invalid `catches` (negative, fractional, non-number) drops the whole origin, like a bad `at` or `dist`.

### Engine change

`simulate()` adds `base = origin?.catches ?? 0` to the catches counted after `origin.at`. The loop is unchanged; only the returned `catches` changes (`base + catches`). The pinned state for `now < origin.at` returns `catches = base`, so the count never dips when the demo clock moves back.

### `originAfterImport` (revised)

1. `before = simulate(buildTrail(walksBefore), stalls, pace, now, originBefore)`. `leadBefore = walksBefore.length ? before.lead : 0`.
2. `catchesBefore = walksBefore.length ? before.catches : (originBefore?.catches ?? 0)`.
3. `total = completedDistance(buildTrail([...walksBefore, ...imported]), now)`.
4. `oneHour = pace / 24`. `lead = min(total, max(leadBefore, oneHour))`.
5. Return `{ at: now, dist: total - lead, catches: catchesBefore }`.

`weekWalked` is gone. A user with a lead keeps exactly that lead. A caught user (`leadBefore = 0`) gets `oneHour` (3500 / 24 = 146 m at the default pace), enough to be un-caught at `now` and to be caught again within an hour of resting, and the catch already counted stays counted.

Trade-off: a caught user who imports gets one hour of grace, which they could not get by any other means. That is accepted: it is small, and the alternative (keep them caught at the moment of import) triggers the overlay from an import, which 2.6 forbids. When `total = 0` there is no trail and the state is the zero state. When `pace = 0`, `oneHour = 0` and a caught user stays caught.

Repeat import: with `imported = []` and the same `now`, `leadBefore >= min(total, oneHour)` already holds after a first import, so `lead` is unchanged, `dist` is unchanged and `catches` is carried over. Callers do not call the helper for an empty import (GpxImport disables Add with nothing ready).

### Properties (revised)

| # | Property |
|---|---|
| O2 | Not caught at the origin from an import when `total > 0`: `caught === false`, `lead > 0`, and `catches === catchesBefore` (not 0). |
| O3 | Catches after the origin are added to `origin.catches`: for `t >= origin.at`, `s.catches >= base`, `s.catches - base` is non-decreasing in `t`, and `caughtSince` is null or `>= origin.at`. |
| O4 | Lead after import equals `min(total, max(leadBefore, pace / 24))` within 1e-6. |
| O5 | Lead never closes: `after.lead >= before.lead - 1e-6` when `walksBefore` is non-empty, and `after.lead <= max(before.lead, pace / 24) + 1e-6`. |
| O6 | An import to the front of the trail never catches: `!after.caught` and `after.catches === catchesBefore`. |
| O7, O8, O8b, O9 | Unchanged in meaning. Generated origins may carry a `catches` value, and O8 also checks `s.catches >= base`. |
| O10 | Pinned before the origin: `caught === false`, `catches === base`, `itDist <= origin.dist`. |
| O11 | Catches never decrease across an import: `after.catches >= before.catches` (any `walksBefore`, any `imported`, any `now`). |
| O12 | Repeat import changes nothing: after importing, an import of `[]` at the same `now` (with `originBefore` set to the first origin) gives equal `lead`, `itDist`, `caught` and `catches`. |
| O13 | Old origins (no `catches`) behave as `catches: 0`: `simulate(..., {at, dist})` equals `simulate(..., {at, dist, catches: 0})`. |

P1 to P10 and O1 stay untouched.

### Example tests

1. Demo repro: a user with a lead and 2 catches imports an old walk. Lead unchanged, catches still 2.
2. Caught user imports: lead is `pace / 24`, not caught, catches unchanged; after 2 hours of rest, caught again and catches is one higher.
3. The earlier fixture (1 km today, 2 km 21 days ago): lead is `min(3000, max(leadBefore, 145.8))`.
4. `validOrigin`: accepts `catches` of 0 and 3, drops `-1`, `1.5` and `'x'`, keeps an origin with no `catches`.

### Callers

No new call sites. `App.tsx` `onImportWalks` and `GpxImport.tsx` already use `originAfterImport`; the origin they store or preview now carries `catches`. `SettingsView` JSON import already runs `withValidOrigin`.
