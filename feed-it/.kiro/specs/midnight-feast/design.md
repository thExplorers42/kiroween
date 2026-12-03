# Design Document: Midnight feast

## Overview

Midnight feast gives each local day a jar. A day's jar is sealed when every plate photographed that day has been fed (logged as a meal), and open while a plate is still unfed. Each day also carries one craving, a kind of food to add (plants, protein, fibre, or something new). The first open after midnight shows a morning-after reveal of yesterday's jar. The Days tab becomes a cellar of jars.

Status, stated plainly:

- **Built and tested:** the pure module `src/lib/feast.ts` and its tests in `src/lib/feast.test.ts`. They cover Requirements 1, 2, 3.1 to 3.9, 4.1 to 4.4, 5.1 to 5.6, 6.1 to 6.3, 6.9, 7.5 to 7.7, 8.1, 8.2, 8.4, 8.5, 8.7, 9.1 to 9.4 and 10.
- **Not built:** every UI piece (Today.tsx changes, the reveal sheet, the cellar in History.tsx, the midnight timer, the store derivations, `Settings.lastFeastSeen`, the lights-out chrome). A grep of `src/` finds no reference to `feast` or `lastFeastSeen` outside `feast.ts` and its test. The UI sections below are the design the UI work will follow, not a description of existing code.

Design decisions:

1. **Everything is derived.** A jar, a craving and a seal are functions of photos, meals and `now`. None is stored (Requirement 9.5). A past day sealed late is sealed with no mark of lateness (7.6).
2. **No calories anywhere in the module.** `feast.ts` never reads `kcal`. It reads `grams` only through `computeBalance` (8.1, 8.4).
3. **Honesty and food variety only.** The craving names a kind of food to add. Nothing in the module can be reached by eating less (Requirement 8).
4. **One clock rule.** Time enters as arguments. The one timer lives in the UI (Requirement 6).

Approved decisions that shape the implementation:

- **P2 scaling:** scaling `kcal` leaves every jar field unchanged. Scaling `grams` leaves the seal, the counts and `cravingMet` unchanged, and leaves `craving` unchanged only when the day before is untouched. Grams feed plant portions in `computeBalance`, so the balance and a craving based on the day before can legitimately move.
- **Released photos** are not counted. A day whose only photo was released is an empty jar.
- **Backfilling a past day** may change a later day's `new` mark, because `cravingMet('new', ...)` reads the two previous days. This is acceptable because nothing is stored.
- **`msToMidnight`** is bounded at 25 h (24 h plus a 1 h daylight-saving tolerance), with a 24 h fallback.

## Architecture

```mermaid
flowchart LR
  subgraph lib[src/lib, pure]
    feast[feast.ts]
    balance[balance.ts]
    day[day.ts]
    types[types.ts]
    hunger[hunger.ts]
  end
  feast -->|computeBalance| balance
  feast -->|shiftDay| day
  feast -.->|types only| types
  hunger -. must not import .-> feast
  store[store.tsx] -->|jarFor, cellar, pendingFeast| feast
  store -->|computeHunger| hunger
  store --> db[db.ts]
  db -->|idb-keyval, settings| idb[(IndexedDB feed-it/kv)]
  today[Today.tsx] --> store
  reveal[Reveal sheet] --> store
  history[History.tsx, the cellar] --> store
  app[App.tsx, midnight timer] --> store
```

Module rules:

- `feast.ts` imports only `computeBalance` from `./balance`, `shiftDay` from `./day`, and types from `./types`. A test enforces this (9.1, 8.5).
- `hunger.ts` must not import `feast`, and `feast.ts` must not import `hunger.ts` or `care.ts`. The hunger level, the bites and Morsel's mood never read a jar, a craving or a seal (8.7).
- `balance.ts`, `care.ts`, `corrections.ts` and `day.ts` are unchanged (8.6).
- `db.ts` stays the only module that imports `idb-keyval`. `Settings.lastFeastSeen?: string` is saved with the rest of `settings`. `DEFAULT_SETTINGS` is unchanged, so a missing `lastFeastSeen` means nothing seen yet (9.6). `wipe()` already erases settings, which removes it (9.7).
- The store derives `jarFor`, `cellar` and `pendingFeast` from the photos, meals and `now` it holds. It stores no jar, craving or seal (9.5).

### Consumers (planned)

| Consumer | Uses | Requirements |
|---|---|---|
| Today.tsx | `jarFor(today, ...)` for today's jar, the craving line, and the craving mark | 3.10, 3.11, 7.2 |
| Reveal sheet | `pendingFeast`, `jarFor(pending, ...)`, `cravingFor(today, meals)` | 5.7 to 5.13 |
| History.tsx (Days tab, the cellar) | `cellar(today, ...)`; selecting a non-empty jar opens the existing day view | 4.5 to 4.9 |
| App.tsx | one midnight timer and a `visibilitychange` listener that update the store's `now` | 6.4 to 6.8 |

### Morning-after reveal and rollover

```mermaid
sequenceDiagram
  actor U as User
  participant A as App.tsx
  participant S as Store
  participant F as feast.ts
  participant D as db.ts
  participant R as Reveal sheet

  U->>A: Open app after midnight
  A->>S: now = Date.now()
  S->>F: pendingFeast(lastFeastSeen, dayKey(now), photos, meals)
  F-->>S: day or null
  alt day is null
    S-->>A: no reveal
  else day found
    S->>F: jarFor(day, photos, meals)
    S->>F: cravingFor(today, meals)
    S-->>R: jar, balance, plates, craving
    R-->>U: jar seals (or stays open), plates, balance line, tonight's craving
    U->>R: Dismiss
    R->>S: markFeastSeen(day)
    S->>S: in-memory lastFeastSeen = day
    S->>D: save settings with lastFeastSeen = day
  end

  Note over A: App stays open overnight
  A->>A: setTimeout(msToMidnight(now))
  A->>S: timer fires, now = Date.now()
  S->>F: pendingFeast(...) for the new day
  A->>A: clear old timer, set a new one

  Note over A: Device slept through midnight
  U->>A: document becomes visible
  A->>S: now = Date.now()
  A->>A: clear old timer, set a new one
  S->>F: pendingFeast(...)
```

At most one timer is active. The timer is cleared and reset on every rollover and every `visibilitychange` to visible (6.4, 6.5, 6.7). An open Review is not touched by a rollover. The meal it logs is filed under the day of its photo's `takenAt`, as the store already does (6.8).

### Lights-out state (design extension, not in the approved requirements)

The brief asks for a darkened home screen while Morsel has an honesty offence. The approved requirements do not cover it, so the UI work must confirm it before building it. It is described here so it is built inside the safety rules.

Inputs: the existing `HungerState` from `computeHunger` and nothing else. `feast.ts` is not involved, and no calorie, total, jar or craving value is an input.

```mermaid
stateDiagram-v2
  [*] --> Lit
  Lit --> Dim: hunger.offences.length > 0
  Dim --> Lit: every offence cleared
  Dim --> Dim: offences change (level 1 to 3 may deepen the dim)
  note right of Dim
    Cleared by feeding the unlogged plate
    or restoring the honest estimate.
    Derived on every recompute, never stored.
    Nothing is deleted. No red, no warning text,
    no countdown, no prompt to eat.
  end note
```

Rules for this state:

- It follows `hunger.ts` exactly: `findOffences` (unlogged photo past the 45-minute grace in the last 36 hours, or typed kcal below 60% of what the model saw). Eating little, meal count, the daily target and time since the last meal never darken the screen (safety rule 1).
- It is a mood and chrome effect only, like Morsel's poses. Text, buttons and tab bar keep full contrast and tap targets (the haunted-ui rule: horror never goes on body text or controls). The dim applies to the backdrop and the lamp, not to content.
- Tiers: `full` dims and flickers gently, `calm` dims without flicker, `off` and reduced motion (`reduce-motion` class or `prefers-reduced-motion`) apply a static, small tint change with the same meaning. The state reads the same with numbers hidden.
- It never shows red, a warning, a countdown, a loss, or a message that says what to eat. The existing offence list on Today already names the plate to feed, and stays the only place that does.
- It heals as soon as the offences go. The photo Blob and meal record are untouched.
- Peckish and sleepy are not offences and never dim the screen.

## Components and Interfaces

All signatures below are as implemented in `src/lib/feast.ts`.

```ts
export type CravingKind = 'plants' | 'protein' | 'fibre' | 'new'
export const CRAVING_KINDS: CravingKind[] // ['plants', 'protein', 'fibre', 'new']

export function cravingFor(day: string, meals: Meal[]): CravingKind
export function cravingMet(kind: CravingKind, day: string, meals: Meal[]): boolean
export function jarFor(day: string, photos: Photo[], meals: Meal[]): Jar
export function cellar(today: string, photos: Photo[], meals: Meal[], days = 28): Jar[]
export function pendingFeast(
  lastSeen: string | undefined, today: string, photos: Photo[], meals: Meal[],
): string | null
export function msToMidnight(now: number): number
```

The module exports exactly these nine names (`Jar` is an interface and so does not show up at runtime). The test checks the seven runtime exports.

### Behaviour as implemented

- **`cravingFor`** reads only meals whose `day` equals `shiftDay(day, -1)`. With none, it returns `CRAVING_KINDS[fnv1a(day) % 4]`. Otherwise it runs `computeBalance` on those items and returns the lowest of `veg`, `protein`, `fibre`, `variety`, in that order. A tie goes to the earlier kind because the scan uses a strict `<` (2.2 to 2.5).
- **`cravingMet`** looks at meals on `day`:
  - `plants`: an item in group `veg` or `fruit`.
  - `protein`: group `protein`, or `protein` of at least 15 g.
  - `fibre`: `fibre` of at least 5 g.
  - `new`: a core group (`veg`, `fruit`, `protein`, `grain`, `dairy`) absent from the meals of the two previous days. If neither of those days has a meal, any core-group item counts.
  - Negative, `NaN` and infinite values count as 0. `kcal` and `grams` are not read (3.1 to 3.8).
- **`jarFor`** keeps photos of the day that are not released, sorted by `takenAt` then `id`. It keeps meals of the day, sorted by `eatenAt ?? loggedAt` then `id`. `unfed` counts those photos with no `mealId`. `empty` is "no photos and no meals". `sealed` is "not empty and unfed is 0". The `id` tiebreak is what makes the result independent of input order (1.13). `balance` covers all items of the day's meals. The craving is `cravingFor(day, meals)` and `cravingMet` is checked against it.
- **`cellar`** builds `days` jars from `shiftDay(today, -(days-1))` to `today`, oldest first, by calling `jarFor`.
- **`pendingFeast`** walks back from `shiftDay(today, -1)` to `shiftDay(today, -7)`, newest first. It returns `null` as soon as a day is `<= lastSeen`, and returns the first day whose jar is not empty. Today and later are never examined.
- **`msToMidnight`** returns the difference to `new Date(y, m, d + 1)` in local time. If that is not above 0 or is above 25 h, it returns 24 h. At exactly midnight it returns the time to the next midnight.

## Data Models

```ts
export interface Jar {
  day: string          // YYYY-MM-DD
  photos: Photo[]      // not released, by takenAt then id
  meals: Meal[]        // by eatenAt ?? loggedAt then id
  fed: number          // meals.length, a count for display only
  unfed: number        // photos with no mealId
  sealed: boolean      // !empty && unfed === 0
  empty: boolean       // no photos and no meals
  balance: Balance     // computeBalance of the day's items
  craving: CravingKind // cravingFor(day, meals)
  cravingMet: boolean  // cravingMet(craving, day, meals)
}
```

A jar's `meals` array carries the meal objects including items. That is why the scaling tests compare jars with the meals reduced to ids.

### Derived versus stored

| Value | Where it lives |
|---|---|
| Jar, seal, fed, unfed, empty | Derived on every render. Never stored. |
| Craving and `cravingMet` | Derived. Never stored. |
| Cellar | Derived. Never stored. |
| Pending feast day | Derived from `lastFeastSeen`, `now`, photos, meals. |
| Lights-out state | Derived from `computeHunger`. Never stored. |
| `Settings.lastFeastSeen?: string` | Stored in IndexedDB with `settings`. The newest reveal day the user has seen. Added by the UI work (9.6). |
| `now`, midnight timer | Store and App state in memory. |

`DEFAULT_SETTINGS` is unchanged. `wipe()` removes the settings record and so `lastFeastSeen` (9.7).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Reflection: criteria that name one scenario (the mapping of each axis to a kind, the tie order, the hash fallback, the exact thresholds, daylight-saving dates) are examples, not properties, and are listed in the Testing Strategy. Properties 1 and 4 each cover several criteria. The order-independence property (Property 7) was added during implementation because a stable sort with no tiebreak could have produced different jars for different array orders.

Test names refer to `it(...)` titles in `src/lib/feast.test.ts`.

### Property 1: Later meals never change the craving

*For all* meal lists and all meals dated on `day` or later, adding those meals leaves `cravingFor(day, meals)` unchanged, and `cravingFor` always returns a member of `CRAVING_KINDS`, including for items with negative, `NaN` or infinite numbers.

**Validates: Requirements 2.6, 2.7, 2.8, 10.2**

Test: `P1: meals on the day or later never change the craving` and `returns a member of CRAVING_KINDS for every input`.

Note on scope: the implemented property adds meals on `day` or later, not removes meals on `day`. Removing meals on `day` has the same effect because `cravingFor` filters to `shiftDay(day, -1)` only.

### Property 2: Scaling does not change the seal, counts or the met craving

*For all* photos and meals and every positive factor `f`, multiplying every item's `kcal` by `f` leaves every jar field unchanged (compared with meal payloads reduced to ids), for the day, the day before and four days earlier. Multiplying every item's `grams` by `f` on all meals except those of the day before leaves `fed`, `unfed`, `sealed`, `empty`, `craving`, `cravingMet` and the meal ids unchanged. The balance is excluded from the grams comparison because plant portions come from grams.

**Validates: Requirements 8.1, 8.4, 10.3**

Tests: `P2 (kcal): scaling kcal never changes any jar field`, `P2 (grams): scaling grams never changes seal, counts or cravingMet, nor craving when the day before is untouched`, and the safety test `the craving never depends on how much was eaten: dropping every kcal and gram keeps seal, counts and met` (which, despite its title, sets `kcal` to 0 and compares all jar fields except meal payloads).

### Property 3: Adding meals only keeps things met and sealed

*For all* photos and meals and any extra meals added on `day`, if the jar was sealed and no unfed photo is added then it stays sealed. If `cravingMet` was true it stays true. The craving itself is unchanged. The same holds for `cravingMet` of every kind taken alone.

**Validates: Requirements 3.9, 7.6, 10.4**

Tests: `P3: adding a meal never turns cravingMet from true to false` and `P3: adding a meal keeps a sealed jar sealed unless an unfed photo is added too`.

### Property 4: Releasing a photo never opens a sealed jar

*For all* photos and meals, releasing any one photo never turns a sealed jar open and never increases `unfed`.

**Validates: Requirements 1.11, 10.5**

Test: `P4: releasing a photo never turns a sealed jar open`.

### Property 5: The reveal day is in range and is seen once

*For all* photos, meals and `lastSeen` (or none), if `pendingFeast` returns a day `r` then `r` is before `today`, on or after `shiftDay(today, -7)`, strictly after `lastSeen` when there is one, and its jar is not empty. Calling `pendingFeast` again with `lastSeen = r` returns `null`.

**Validates: Requirements 5.2, 5.3, 5.4, 5.5, 5.6, 10.6**

Test: `P5: never today or later, within 7 days, strictly after lastSeen, and null once seen`.

### Property 6: The cellar is n consecutive days ending today

*For all* `n` from 1 to 60, all `today` values and all photos and meals, `cellar` returns exactly `n` jars. The last is `today`, the one at index `i` is `shiftDay(today, i - (n - 1))`, and each equals `jarFor` of that day.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 10.7**

Test: `P6: exactly n consecutive days ending today for n in 1..60`.

### Property 7: Jars do not depend on array order

*For all* photos and meals, `jarFor` over the arrays reversed returns a jar equal to `jarFor` over the arrays as given, including when `takenAt`, `eatenAt` or `loggedAt` tie.

**Validates: Requirements 1.13**

Test: `same jar whatever the order of the arrays (ties included)`.

### Property 8: Midnight is near and never now

*For all* `now` from 0 to year 2100 in milliseconds, `msToMidnight(now)` is above 0 and at most 25 hours.

**Validates: Requirements 6.2, 10.9**

Test: `always above 0 and at most 25 h`.

## Error Handling

**No data.**
- An empty day gives an empty jar: `sealed` false, `empty` true, `fed` 0, `unfed` 0, balance all zero. Past, present and far-future empty days are identical (7.5). Test: `an empty past day looks the same as any other empty day`.
- A day whose only photo was released is empty (test: `a day with only a released photo is empty`).
- `pendingFeast` returns `null` for a first-ever open, an empty history, or when only today has data (5.10).
- With no meals the day before, the craving comes from the FNV-1a hash of the day key, so it is stable for a given day and still varies across days (test: `the hash fallback reaches more than one kind across days`).

**Clock moved backwards.**
- If `lastSeen` is later than the current `today` (the user changed the device date back), `pendingFeast` returns `null` at the first day it checks, because that day is `<= lastSeen`. No reveal shows and no error is raised. The reveal returns when the clock passes `lastSeen` again.
- `cellar` and `jarFor` take whatever `today` they are given and still return `n` consecutive days.
- `msToMidnight` is bounded. If the difference is not above 0 or is above 25 h, it returns 24 h, so a bad clock cannot create a zero-delay timer loop.
- The UI resets the timer on every rollover and every `visibilitychange` to visible, so a stale timer cannot fire at a wrong time (6.5, 6.7).

**Storage unavailable.**
- Writing `lastFeastSeen` goes through the store's normal settings save in `db.ts`. If the IndexedDB write fails, the store still updates its in-memory `lastFeastSeen`, so the reveal dismisses and does not return during the session. On the next open the reveal may show again for the same day. It never blocks the app, and no photo, meal or setting is lost or changed. This is the same failure mode as every other settings write.
- Jars and cravings are derived, so there is nothing else to fail to save.

**Malformed numbers.** `protein` and `fibre` values that are negative, `NaN` or infinite count as 0 in `cravingMet`. `computeBalance` applies the same rule to its inputs.

**Inputs are never mutated.** `jarFor` sorts copies produced by `filter`. A test checks this on photos and meals (test: `does not mutate its inputs`).

## Testing Strategy

Property-based testing applies to `feast.ts` because it is a set of pure functions over a large input space. It does not apply to the UI, the timer or the settings write.

**Setup.** `vitest` in the `node` environment, `fast-check` for properties. Day keys and `now` are injected in every test. The tests never read the system clock. There are no React component tests and no `api/` tests (tech.md).

**Property tests.** Each of Properties 1 to 8 is a single `fc.assert(fc.property(...))`. fast-check runs 100 runs by default, and no test sets a lower count. Generators produce meals with zero to four items, numbers that include `NaN`, infinities, negatives and zero, and photos that are either unfed or linked to a meal on their own day.

Tag format used in the test file: `P1` to `P6` appear in the test titles. Properties 7 and 8 are identified by the titles listed above. The tests do not carry `Feature: midnight-feast` comment tags.

**Example tests** (each pins one scenario):

- Craving: the lowest-axis mapping for each of `plants`, `protein`, `fibre`, `new`. The tie order: all zero gives `plants`, protein equal to fibre gives `protein`, fibre equal to variety gives `fibre`. The hash fallback equals `CRAVING_KINDS[fnv(d) % 4]`. Several meals of the day before combine. Meals on the day or later are ignored.
- `cravingMet`: veg or fruit for `plants`. Protein at exactly 15 is met, 14.99 is not. Fibre at exactly 5 is met, 4.99 is not. Negative, `NaN` and infinite values never meet. Only meals on the day count. `new` with a core group absent from the two previous days, day minus 2 counting and day minus 3 not counting, and with no recent meals. `kcal` and `grams` do not change the result.
- Jar: empty day, released-only day, open then sealed on both today and a past day, a meal with no photo, sort order, balance across meals, craving fields.
- Cellar: default 28 days, month and year ends, each jar equals `jarFor`.
- `pendingFeast`: most recent non-empty day, photo-only day, released photo, first-ever open, strictly after `lastSeen`, the 7-day limit (7 days back included, 8 not), today and the future ignored.
- `msToMidnight`: one second before midnight, exactly midnight, five daylight-saving dates at six hours each, month and year ends.
- Safety: one plants item meets `plants` whatever else is on the day, so meal count is no threshold. Inputs are not mutated.

**Module-boundary tests** (read `feast.ts` and `hunger.ts` as text):

- The export list is exactly the seven runtime names, and `CRAVING_KINDS` equals the four kinds.
- `hunger.ts` does not mention `feast`.
- `feast.ts` contains no `kcal`, no `sumItems`, `mealKcal` or `dayTotals`, no import from `./care`, no `Date.now` or `performance.now`, no `react`, `idb-keyval` or `fetch(`, and no `grams`.
- `feast.ts` imports only `computeBalance` from `./balance`, `shiftDay` from `./day`, and types from `./types`.

**Gap against Requirement 10.11.** The requirement lists the strings `kcal`, `targetKcal` and `sumItems`. The test checks `/kcal/i`, which covers `targetKcal`, and `sumItems|mealKcal|dayTotals`. Coverage matches the intent.

**Gap against Requirement 10.2.** The requirement says adding or removing meals on a day. The test adds meals on the day and later, which are the only meals that could matter. The behaviour under removal follows from `cravingFor` reading only the day before.

**Not covered by automated tests.**

- Requirement 8.8 (hunger is 0 with no photos and no kcal) is covered by `hunger.test.ts`, which exists already.
- Requirements 3.10, 3.11, 4.5 to 4.9, 5.7 to 5.13, 6.4 to 6.8, 7.1 to 7.4, 8.9 to 8.12 and 9.5 to 9.7 are UI or store behaviour. They are checked by `npm run typecheck`, `npm run build`, and a production walk on a phone-width and a desktop-width viewport. The walk must confirm: the reveal shows once and dismisses in one tap, an open jar shows as waiting with no warning colour, an empty jar is plain, no streak or comparison appears, hide-numbers shows no kcal in the cellar, reduced motion shows the same content, the care note and its three links are unchanged, and, if the lights-out state is built, controls and text stay legible in all three tiers and the screen returns to lit when the offence is cleared.
- Commands: `npx vitest run src/lib/feast.test.ts`, `npm test`, `npm run typecheck`, `npm run build`.
