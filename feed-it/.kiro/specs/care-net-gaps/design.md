# Design Document

## Overview

Two pure-logic changes close the gaps in `requirements.md`.

1. `lowIntakeDays` in `src/lib/care.ts` evaluates the last 4 finished calendar days, counts empty days as low (bounded by the earliest logged day inside the last 7 finished days, so a break before that day is never counted), and uses a threshold that scales with the Daily fuel setting.
2. `moodFor` in `src/lib/hunger.ts` returns `content` (or `sleepy` in Sleep_Hours) when nothing at all has been logged or photographed.

No UI, copy or care-link change. `Today.tsx` already calls `shouldShowCare(s.meals, s.settings, s.now)`, and that signature is unchanged.

### Out of scope

- `src/copy.ts`, `src/screens/*.tsx` and `src/components/*.tsx` are out of scope and must not change. The Care_Note copy stays as it is.
- `CARE_LINKS`, the hide-numbers setting, `computeHunger`, `findOffences`, `balance.ts` and `corrections.ts` are untouched.
- Dismissal writing (`careDismissedUntil = today + 6`) is untouched.

### Safety check

- Hunger: `care.ts` is not imported by `hunger.ts`, and `computeHunger` still takes only photos, meals and `now`. A day with no logs still gives hunger 0 (safety rule 1). The empty-day count feeds only the Care_Note.
- Mood: the first-run change makes Morsel calmer, never hungrier. `peckish` and `sleepy` stay idle-only (safety rule 2).
- No limit framing: the Low_Threshold is never shown. It is a detection rule for a supportive note, not a target. The note copy has no numbers.
- Appearance: untouched, still derived from balance, never from kcal.
- No praise for low intake: nothing rewards a low or empty day. Only the supportive note can appear.

### Documents that this design supersedes

Three statements become false once this ships, and the implementation includes updating them (task 6):

- `steering/safety.md` rule 6: "Days with no logs are not counted as low days" and the "3 of the last 4 logged days" wording.
- `steering/creature-rules.md`: `peckish` "when nothing was logged or photographed today" now excludes the Zero_Data_State.
- `.kiro/specs/care-and-safety/requirements.md` Requirement 1 criteria 2 to 4 and the matching algorithm in its `design.md`.

## Architecture

```
Today.tsx --shouldShowCare(meals, settings, now)--> care.ts
                                                      |-- lowIntakeDays(meals, settings, now)
                                                      |-- lowIntakeThreshold(settings)
store.tsx --computeHunger(photos, meals, now)--> hunger.ts --moodFor(level, photos, meals, now)
```

`care.ts` imports `dayKey`, `shiftDay` and `sumItems` from `day.ts`. `hunger.ts` and `care.ts` never import each other. Time arrives as `now`.

## Components and Interfaces

### `src/lib/care.ts`

```ts
export const LOW_INTAKE_KCAL = 1000      // unchanged
export const WINDOW_DAYS = 4             // unchanged
export const LOW_DAYS_TRIGGER = 3        // unchanged
export const ACTIVITY_DAYS = 7           // new

/** max(1000, half the Daily fuel). Non-finite target falls back to 1000. */
export function lowIntakeThreshold(settings: Pick<Settings, 'targetKcal'>): number

/** Low days among the last WINDOW_DAYS finished days, most recent first. */
export function lowIntakeDays(meals: Meal[], settings: Pick<Settings, 'targetKcal'>, now = Date.now()): string[]

export function shouldShowCare(meals: Meal[], settings: Settings, now = Date.now()): boolean
```

`lowIntakeDays` takes `Pick<Settings, 'targetKcal'>` so callers may pass a full `Settings`. The old `lowIntakeDays(meals, now)` form is removed because `settings` is now the second parameter. TypeScript flags every old caller: `shouldShowCare`, `src/lib/care.test.ts` and `src/lib/logic.test.ts`. No other `src/` file calls it.

### Algorithm

```
lowIntakeDays(meals, settings, now):
  today     = dayKey(now)
  if meals is empty: return []
  logged    = set of meal.day
  recent    = [shiftDay(today, -k) for k = 1..ACTIVITY_DAYS if in logged]
  if recent is empty: return []                           // dormant: nothing in the last 7 finished days
  first     = min(recent)                                 // First_Active_Day, older and today's meals ignored
  threshold = lowIntakeThreshold(settings)
  totals    = day -> sum of item kcal over that day's meals
  result    = []
  for k = 1..WINDOW_DAYS:                                 // most recent first
    d = shiftDay(today, -k)
    if d < first: continue
    if d not in logged: result.push(d)                    // empty day, counted
    else if totals[d] < threshold: result.push(d)
  return result

shouldShowCare(meals, settings, now):
  if settings.careDismissedUntil and careDismissedUntil >= today: false      // dismissal wins
  return lowIntakeDays(meals, settings, now).length >= LOW_DAYS_TRIGGER

lowIntakeThreshold(s) = Number.isFinite(s.targetKcal) ? max(1000, 0.5 * s.targetKcal) : 1000
```

Notes:

- Day keys are `YYYY-MM-DD`, so string comparison orders them (as the existing code already relies on). `shiftDay` handles month ends and DST.
- `first` is the earliest logged day among the 7 finished days only. Meals older than that, and meals today, never move it. A person whose first meal is today has no recent log, so gets no Low_Days. A person who logged 8 days ago, took a break, and logged yesterday has `first = yesterday`, so the break days are before `first` and are not counted.
- The activity check covers 7 finished days, a superset of the 4-day window. A person whose only recent log is on day -7 has `first = -7`, so all 4 window days are empty and counted, and the note shows. A person whose last log was on day -8 or earlier gets nothing.
- `Settings.targetKcal` ranges 1200-5000, so the effective threshold ranges 1000-2500. At 2000 or lower it equals today's behaviour.
- A logged day with a total equal to the threshold is not low (strict `<`).

### `src/lib/hunger.ts`

```ts
export function moodFor(level: number, photos: Photo[], meals: Meal[], now: number): Mood {
  if (level >= 2) return 'ravenous'
  if (level === 1) return 'hungry'
  const h = new Date(now).getHours()
  const sleeping = h >= 23 || h < 6
  if (meals.length === 0 && photos.length === 0) return sleeping ? 'sleepy' : 'content'  // new
  ... existing body unchanged
}
```

The new branch sits after the level checks and before `lastMeal` is read. The rest of the function is byte-for-byte the same, so any state with a photo or meal behaves as before. The `lastMeal = 0` reduction is left as is for non-empty states, because a state with photos and no meals today is a real "nothing logged yet" case where `peckish` after 10:00 is intended.

## Data Models

No type, storage or IndexedDB change. `Settings`, `Meal` and `Photo` are as in `src/lib/types.ts`.

## Correctness Properties

A property is a statement that holds for all valid inputs. Generators produce meals on days offset from `NOW` (2026-10-31 19:00 local), `targetKcal` in 1200-5000 stepped 50, and `careDismissedUntil` offsets of -3 to 10 days.

### Property 1: Eating more never makes a day low

*For any* meals and settings, and any day that already has a meal, adding items or a meal to that day keeps `lowIntakeDays` a subset of what it was before. A day with total at or above the threshold stays not low.

**Validates: Requirements 2.6, 1.6**

### Property 2: Logging a meal on an empty day never adds a low day

*For any* meals and settings, adding a meal on an empty Finished_Day that is on or after the First_Active_Day gives no more Low_Days than before, with no other precondition. Such a meal leaves the First_Active_Day where it is. A meal on a day before the First_Active_Day, or the first meal in the Activity_Window, can move it earlier and is not covered.

**Validates: Requirements 2.7**

### Property 3: A low day is never earlier than the first active day

*For any* meals and settings, every returned day is greater than or equal to the earliest `meal.day` among meals on `today - 1 .. today - 7`, is within `shiftDay(today, -1..-4)`, and `lowIntakeDays([])` is `[]`. Every day is before today, and the list is ordered most recent first.

**Validates: Requirements 1.1, 1.3, 1.4, 1.7, 1.8**

### Property 4: Dormant users are not counted

*For any* meals with no meal on `today - 1 .. today - 7`, `lowIntakeDays` is `[]` and `shouldShowCare` is false.

**Validates: Requirements 1.5**

### Property 5: Stopping logging is noticed

*For any* meals whose earliest meal is on or before `today - 4` and whose only logs in the Activity_Window are on `today - 5 .. today - 7`, the four window days are all low and `shouldShowCare` is true when not dismissed.

**Validates: Requirements 1.2, 3.2**

### Property 6: Threshold floor and scaling

*For any* `targetKcal`, `lowIntakeThreshold` is at least 1000, equals 1000 when `targetKcal <= 2000` or not finite, and equals `0.5 * targetKcal` above 2000. A logged day with total `t` is low exactly when `t < threshold`. Raising `targetKcal` never removes a Low_Day.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

### Property 7: Dismissal wins

*For any* meals and any `careDismissedUntil` on or after today, `shouldShowCare` is false. With a dismissal before today or absent, it equals `lowIntakeDays(...).length >= 3`.

**Validates: Requirements 3.2, 3.3**

### Property 8: Hunger is independent of the care net

*For any* meals with no photos, `computeHunger` returns level 0, no offences and no bites. `computeHunger` output for fixed photos, meals and `now` does not change when `Settings` change, because it takes none.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 9: First-run mood

*For any* `now` and `meals = []`, `photos = []`, `moodFor(0, ...)` is `sleepy` when the local hour is 23 or 0-5, else `content`, and is never `peckish` or `full`. For levels 1 and 2 or more it returns `hungry` and `ravenous`.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4**

### Property 10: Mood preservation for non-empty states

*For any* state with at least one photo or one meal, `moodFor` equals a copy of the pre-change function kept in the test file as `legacyMoodFor`.

**Validates: Requirements 5.5, 5.6**

### Examples (plain unit tests)

- Default target, meals only on `today - 6` and `today - 5` (800 kcal each): the four window days are `-1 .. -4`. `-1`..`-4` are empty and on or after the first active day (-6), so 4 Low_Days, and the note shows.
- First meal today, nothing before: no Low_Days.
- Meals on days -1 (500 kcal) and -2 (500 kcal) only: day -3 and -4 are before the first day. 2 Low_Days, no note.
- Target 3000 (threshold 1500): a day with 1400 is low, 1500 is not.
- Target 1200: threshold 1000, a day with 999 is low, 1000 is not.
- Last log on `today - 8`: nothing is shown.
- Only log 8 days ago plus one meal yesterday (1500 kcal): the first active day is yesterday, so `-2 .. -4` precede it and are not counted. No Low_Days, no note. This is the returning-after-a-break case.
- `moodFor(0, [], [], 14:00)` is `content`. `moodFor(0, [], [], 02:00)` is `sleepy`. `moodFor(0, [photoYesterday], [], 14:00)` is `peckish` (unchanged).

## Error Handling

- Non-finite or missing `targetKcal` falls back to the 1000 threshold.
- Empty `meals` returns `[]` early. A `Meal` with zero items counts as a logged day with total 0.
- Corrupt `Meal.day` values are not validated; the store writes them from `dayKey`.

## Testing Strategy

All logic is pure and tested with vitest and fast-check, `now` injected, in `src/lib/care.test.ts`, `src/lib/hunger.test.ts` and `src/lib/logic.test.ts`. There are no component tests, so UI behaviour stays as covered by the existing manual check.

- Write the new properties and examples first and watch the care and mood ones fail on unfixed code, then implement.
- Existing tests that encode the old behaviour are rewritten, not deleted without replacement:
  - `care.test.ts` "two logged days are not enough": still passes (the earlier days precede the first day), keep.
  - "999 is low, 1000 is not", "shows with 3 of 4": update the call to the new signature.
  - P5 / C2 property: rewrite to the new rule on a generated 4-day window.
  - C1 (older logged days have no effect): replace with Property 3 and 4 style tests, because logs older than 7 days are ignored and logs inside the Activity_Window set the first active day.
  - C3 (empty days change nothing): remove, it asserts the opposite of Requirement 1.
  - C4 (dismissal) and the `CARE_LINKS` test: keep.
  - `logic.test.ts` care examples: update signature, add a stopped-logging case.
- `hunger.test.ts` keeps its property that `moodFor` returns peckish or sleepy only at level 0, and adds Properties 9 and 10.
- Final run: `npx vitest run` and `npm run typecheck`.
