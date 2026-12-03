# Requirements Document

## Introduction

Feed It gets a reason to come back and a darker edge: "Feed it before midnight", after Gremlins and the hungry-ghost offerings. Each local day ends at midnight, when Morsel puts the day in a jar on its cellar shelf. Every plate fed seals the jar with wax. A plate left unfed leaves the jar open, and feeding it later, honestly, seals it. The first time the app opens after midnight, Morsel shows the morning-after reveal: yesterday's jar being sealed, what it tasted, and tonight's craving, one of "something green", "some protein", "something with fibre" or "a food it has not tasted lately". Feeding the craving gets a special reaction and a mark on the jar. The Days tab becomes the cellar: shelves of jars, one per day.

This spec covers the pure logic module `src/lib/feast.ts`, its test file `src/lib/feast.test.ts`, and how the UI consumes it. Screens, components, styles and `src/copy.ts` are built separately and are out of scope. The optional field `lastFeastSeen?: string` on `Settings` in `src/lib/types.ts` is added by the UI work, not by this spec.

Rules from `steering/safety.md` and `steering/creature-rules.md` still hold and are restated as requirements below. Hunger and bites stay exactly as they are: honesty only, in `src/lib/hunger.ts`. The craving only suggests adding a kind of food, never less. A missed craving, an unfed plate or an empty day carries no penalty, no streak and no broken state.

## Glossary

- **Feast_Module**: `src/lib/feast.ts`. Pure functions with no React, no IndexedDB and no system clock. Time and day keys arrive as arguments.
- **Day_Key**: a local-date string `YYYY-MM-DD` from `src/lib/day.ts`. Day keys order by plain string comparison.
- **Day**: the Photos and Meals whose `day` field equals one Day_Key.
- **Active_Photo**: a Photo on a Day with `released` not set to true. Released Photos are not Active_Photos.
- **Jar**: the `Jar` value that `jarFor` returns for one Day.
- **Fed**: a Meal exists on the Day. `Jar.fed` is `meals.length`, a count for display and sealing only, never a goal.
- **Unfed**: an Active_Photo on the Day whose `mealId` is not set. `Jar.unfed` counts them.
- **Sealed**: a Jar that is not empty and has `unfed` equal to 0.
- **Open**: a Jar that is not empty and has `unfed` above 0.
- **Empty_Jar**: a Jar with no Active_Photos and no Meals. It is plain and complete, with no state attached to it.
- **Craving**: one of `plants`, `protein`, `fibre`, `new`. The `CravingKind` type. Shown to the user as "something green", "some protein", "something with fibre" and "a food it has not tasted lately".
- **Craving_Day_Basis**: the Day before the Day that the Craving belongs to, `shiftDay(day, -1)`.
- **Craving_Met**: the Craving of a Day is satisfied by a Meal on that Day, as defined in Requirement 3.
- **Core_Group**: one of the food groups `veg`, `fruit`, `protein`, `grain`, `dairy`.
- **Cellar**: the Days tab, `cellar()` output rendered as shelves of Jars, oldest first.
- **Morning_After_Reveal**: the overlay that `pendingFeast` triggers on the first open after midnight.
- **Pending_Day**: the Day_Key that `pendingFeast` returns.
- **Last_Seen**: `Settings.lastFeastSeen`, the newest Pending_Day the user has seen, or undefined.
- **Rollover**: the moment the local date changes while the app stays open.
- **Hunger_Module**: `src/lib/hunger.ts`.
- **Balance_Module**: `src/lib/balance.ts`.
- **Today_Screen**: `src/screens/Today.tsx`.
- **Store**: `src/lib/store.tsx`.
- **Scale_Transform**: multiplying the `kcal` and `grams` of every item by one positive factor.

## Requirements

### Requirement 1: The jar and its seal

**User Story:** As a person who logs meals, I want each day to end up as a jar that is sealed when every plate is fed, so that a day feels finished when I have been honest about it.

#### Acceptance Criteria

1. THE Feast_Module SHALL export `jarFor(day: string, photos: Photo[], meals: Meal[]): Jar` where `Jar` has the fields `day`, `photos`, `meals`, `fed`, `unfed`, `sealed`, `empty`, `balance`, `craving` and `cravingMet`.
2. THE Feast_Module SHALL set `Jar.photos` to the Active_Photos on `day`, sorted by `takenAt` ascending.
3. THE Feast_Module SHALL set `Jar.meals` to the Meals on `day`, sorted by `eatenAt ?? loggedAt` ascending.
4. THE Feast_Module SHALL set `Jar.fed` to `meals.length`, so a Meal without a Photo counts as fed.
5. THE Feast_Module SHALL set `Jar.unfed` to the number of Active_Photos on `day` that have no `mealId`.
6. THE Feast_Module SHALL set `Jar.empty` to true exactly when `Jar.photos` and `Jar.meals` are both empty.
7. THE Feast_Module SHALL set `Jar.sealed` to true exactly when `Jar.empty` is false and `Jar.unfed` is 0.
8. THE Feast_Module SHALL set `Jar.balance` to `computeBalance` of every item of every Meal on `day`.
9. THE Feast_Module SHALL set `Jar.craving` to `cravingFor(day, meals)` and `Jar.cravingMet` to `cravingMet(Jar.craving, day, meals)`, using the same `meals` argument that `jarFor` received.
10. WHEN a Meal is logged for the last Unfed Active_Photo of a Day, THE Feast_Module SHALL return a Jar for that Day with `sealed` true, whether the Day is today or a past Day.
11. WHEN an Active_Photo is released, THE Feast_Module SHALL exclude it from `Jar.photos` and from `Jar.unfed`, so releasing a Photo never changes a sealed Jar to open.
12. THE Feast_Module SHALL treat `Jar.fed` as a count for display and sealing only, and no function in the Feast_Module SHALL compare `fed` to a minimum, a target or any other number.
13. THE Feast_Module SHALL return the same Jar for the same arguments, independent of the order of the `photos` and `meals` arrays.

### Requirement 2: Tonight's craving

**User Story:** As a person who opens the app each day, I want Morsel to ask for one kind of food, so that I have a small, friendly reason to log something.

#### Acceptance Criteria

1. THE Feast_Module SHALL export `CravingKind` as `'plants' | 'protein' | 'fibre' | 'new'` and `CRAVING_KINDS` as `['plants', 'protein', 'fibre', 'new']`.
2. THE Feast_Module SHALL export `cravingFor(day: string, meals: Meal[]): CravingKind` that reads only the Meals whose `day` equals `shiftDay(day, -1)`.
3. WHEN the Craving_Day_Basis has at least one Meal, THE Feast_Module SHALL compute `computeBalance` of that Day's items and return the Craving of the lowest axis, mapping `veg` to `plants`, `protein` to `protein`, `fibre` to `fibre` and `variety` to `new`.
4. WHEN two or more axes are tied for the lowest value, THE Feast_Module SHALL return the tied Craving that comes first in `CRAVING_KINDS`.
5. WHEN the Craving_Day_Basis has no Meal, THE Feast_Module SHALL return `CRAVING_KINDS[stableHash(day) % 4]`, where `stableHash` is a 32-bit FNV-1a hash of the Day_Key string returned as a non-negative integer.
6. THE Feast_Module SHALL return the same Craving for the same `day` and the same Meals on the Craving_Day_Basis, whatever Meals exist on `day` or on any later Day.
7. WHEN `cravingFor` is called twice with the same arguments, THE Feast_Module SHALL return the same Craving.
8. THE Feast_Module SHALL return a Craving that is an element of `CRAVING_KINDS` for every input, including Meals with no items and items with negative, `NaN` or infinite numbers.

### Requirement 3: Feeding the craving

**User Story:** As a person who fed Morsel what it asked for, I want a special reaction and a mark on the jar, so that a small good choice is noticed.

#### Acceptance Criteria

1. THE Feast_Module SHALL export `cravingMet(kind: CravingKind, day: string, meals: Meal[]): boolean` that returns true when at least one Meal on `day` has an item that satisfies `kind`, and false otherwise.
2. WHEN `kind` is `plants`, THE Feast_Module SHALL count an item whose `group` is `veg` or `fruit`.
3. WHEN `kind` is `protein`, THE Feast_Module SHALL count an item whose `group` is `protein` or whose `protein` is at least 15.
4. WHEN `kind` is `fibre`, THE Feast_Module SHALL count an item whose `fibre` is at least 5.
5. WHEN `kind` is `new` and at least one Meal exists on `shiftDay(day, -1)` or `shiftDay(day, -2)`, THE Feast_Module SHALL count an item whose `group` is a Core_Group that appears in no Meal on those two Days.
6. WHEN `kind` is `new` and no Meal exists on `shiftDay(day, -1)` or `shiftDay(day, -2)`, THE Feast_Module SHALL count an item whose `group` is a Core_Group.
7. THE Feast_Module SHALL read no `kcal` and no `grams` value in `cravingMet`.
8. THE Feast_Module SHALL treat a negative, `NaN` or infinite `protein` or `fibre` value as 0 in `cravingMet`.
9. WHEN a Meal is added to a Day, THE Feast_Module SHALL return a `cravingMet` for that Day that is true if it was true before the addition.
10. WHEN `Jar.cravingMet` is true, THE UI SHALL show the mark on that Jar and, for today's Jar, SHALL play the special reaction once for the transition from false to true.
11. WHEN `Jar.cravingMet` is false, THE UI SHALL show the Jar exactly as it would be shown without a Craving, with no mark and no message about the missed Craving.

### Requirement 4: The cellar

**User Story:** As a person who has used the app for a while, I want a shelf of jars, one per day, so that my days are something I can look at, not a list of numbers.

#### Acceptance Criteria

1. THE Feast_Module SHALL export `cellar(today: string, photos: Photo[], meals: Meal[], days?: number): Jar[]`, with `days` defaulting to 28.
2. THE Feast_Module SHALL return exactly `days` Jars, one for each of the `days` consecutive Days that end at `today` inclusive, ordered oldest first.
3. THE Feast_Module SHALL include an Empty_Jar for every Day that has no Active_Photo and no Meal.
4. THE Feast_Module SHALL build each Jar with `jarFor`, so a Jar in the Cellar equals the Jar that `jarFor` returns for the same Day.
5. WHEN the user opens the Days tab, THE UI SHALL render the Cellar as shelves of Jars, with sealed, open, empty and craving-marked Jars each visually distinct.
6. WHILE `settings.hideNumbers` is on, THE UI SHALL show no kcal and no macro value in the Cellar.
7. THE UI SHALL show an Empty_Jar as a plain empty jar, with no dust, no cobweb, no crack, no fade and no label that says the Day was missed.
8. WHEN the user selects a Jar that is not empty, THE UI SHALL show that Day's Meals and Photos through the existing History day view.
9. THE UI SHALL NOT show any count of consecutive Days, any count of Sealed Jars as a score and any comparison of one Day's Jar with another.

### Requirement 5: The morning-after reveal

**User Story:** As a person who opens the app the morning after, I want to see yesterday's jar sealed and learn tonight's craving, so that I have a reason to open the app today.

#### Acceptance Criteria

1. THE Feast_Module SHALL export `pendingFeast(lastSeen: string | undefined, today: string, photos: Photo[], meals: Meal[]): string | null`.
2. WHEN a Day among the 7 Days `shiftDay(today, -1)` to `shiftDay(today, -7)` has a Jar that is not empty and is strictly after `lastSeen`, THE Feast_Module SHALL return the most recent such Day.
3. WHEN `lastSeen` is undefined, THE Feast_Module SHALL treat nothing as seen yet and return the most recent Day in that range with a Jar that is not empty.
4. IF no Day in that range has a Jar that is not empty, or the most recent such Day is not strictly after `lastSeen`, THEN THE Feast_Module SHALL return null.
5. THE Feast_Module SHALL NOT return `today` or any Day after `today`.
6. WHEN `lastSeen` equals the Day that `pendingFeast` would return, THE Feast_Module SHALL return null.
7. WHEN the app opens and the Pending_Day is not null, THE UI SHALL show the Morning_After_Reveal once, with that Day's Jar being sealed, what that Jar tasted, and today's Craving from `cravingFor(today, meals)`.
8. WHEN the Morning_After_Reveal is closed, THE Store SHALL write the Pending_Day to `settings.lastFeastSeen`.
9. WHILE the Pending_Day is a Jar that is Open, THE UI SHALL show that Jar as open in the Morning_After_Reveal and SHALL NOT show it as sealed.
10. WHEN the user has used the app for the first time and no Day before today has a Jar that is not empty, THE UI SHALL NOT show the Morning_After_Reveal.
11. WHEN the user returns after more than 7 Days away, THE UI SHALL show the Morning_After_Reveal for the most recent non-empty Day within those 7 Days, if there is one, and no reveal for older Days.
12. THE UI SHALL show the Morning_After_Reveal as a quick one-tap dismissal, with the app usable behind it and no wait before the user can close it.
13. WHERE `settings.reducedMotion` is on, THE UI SHALL show the Morning_After_Reveal without motion, with the same content.

### Requirement 6: Midnight rollover

**User Story:** As a person whose app stays open overnight, I want the day to turn over by itself, so that I do not log last night's supper into a day that has ended.

#### Acceptance Criteria

1. THE Feast_Module SHALL export `msToMidnight(now: number): number` that returns the milliseconds from `now` to the next local midnight, computed as the difference to `new Date(y, m, d + 1)` for the local year `y`, month `m` and date `d` of `now`.
2. THE Feast_Module SHALL return a value above 0 and at most 25 hours for every `now`, which is 24 hours plus a 1-hour tolerance for a daylight-saving change.
3. WHEN `now` is exactly a local midnight, THE Feast_Module SHALL return the time to the following midnight, not 0.
4. WHILE the app is open, THE UI SHALL set one timer for `msToMidnight(now)` and, when the timer fires, SHALL update the Store's `now`, so that `dayKey(now)` is the new Day.
5. WHEN the document becomes visible after being hidden, THE UI SHALL update the Store's `now` and set a new midnight timer, so that a device that slept through midnight rolls over.
6. WHEN the Rollover happens, THE UI SHALL derive the new Pending_Day from `pendingFeast` and show the Morning_After_Reveal if it is not null.
7. WHEN the Rollover happens, THE UI SHALL clear the previous timer, so that at most one midnight timer is active.
8. WHEN the Rollover happens while the Review screen is open, THE UI SHALL keep the open Review unchanged and SHALL file the Meal that is logged from it under the Day of its photo `takenAt`, as the Store already does.
9. THE Feast_Module SHALL NOT read the system clock inside any exported function.

### Requirement 7: A missed craving, an unfed plate or an empty day costs nothing

**User Story:** As a person who skipped a day or ignored the craving, I want nothing bad to happen, so that logging stays something I choose.

#### Acceptance Criteria

1. THE Feast_Module SHALL NOT return, and no UI that consumes the Feast_Module SHALL show, any streak count, any "days in a row" statement, any broken-streak state or any loss of earlier progress.
2. WHEN `Jar.cravingMet` is false, THE UI SHALL show no penalty, no warning, no sad Morsel pose, no red and no message on that Jar or on the Today_Screen.
3. WHEN a Jar is empty, THE UI SHALL show no dust, no cobweb, no crack, no fade and no sad Morsel pose for it.
4. WHEN a Jar is Open, THE UI SHALL show it as waiting to be sealed, with no warning colour, no countdown and no loss.
5. THE Feast_Module SHALL give a Day with no Meal and no Photo the same `Jar` fields in a past Day as in a future-looking Day, with `sealed` false, `empty` true, `fed` 0 and `unfed` 0.
6. WHEN a Meal is logged for an Unfed Active_Photo on a past Day, THE Feast_Module SHALL return that Day's Jar as sealed, with no mark of lateness.
7. THE Feast_Module SHALL NOT delete, edit or hide any Photo, Meal or Settings value, and no function in the Feast_Module SHALL write to storage.

### Requirement 8: Safety boundaries

**User Story:** As a person who may be vulnerable to restrictive eating, I want this feature to reward honest logging and varied food, never eating less, so that the new reason to return is safe.

#### Acceptance Criteria

1. THE Feast_Module SHALL NOT read any item `kcal` value, any total of `kcal`, `settings.targetKcal` or any `Settings` value, and SHALL NOT import `sumItems`, `mealKcal`, `dayTotals` or `src/lib/care.ts`.
2. THE Feast_Module SHALL NOT use the number of Meals on a Day, or `Jar.fed`, as a goal, a threshold or an input to a Craving, a seal or a mark.
3. THE Craving SHALL name only a kind of food to add, and no Craving, no label and no message SHALL suggest eating less, skipping, compensating or staying under any amount.
4. THE Feast_Module SHALL read `grams` only through `computeBalance` for the Jar balance and for `cravingFor`, to count plant portions as the Balance_Module already does, and SHALL NOT read `grams` anywhere else.
5. THE Feast_Module SHALL import only `computeBalance` from `src/lib/balance.ts`, `shiftDay` from `src/lib/day.ts` and the types from `src/lib/types.ts`.
6. THE feature SHALL leave `src/lib/hunger.ts`, `src/lib/balance.ts`, `src/lib/care.ts`, `src/lib/corrections.ts` and `src/lib/day.ts` unchanged, and `computeHunger` SHALL still take only photos, meals and `now`.
7. THE Feast_Module SHALL NOT be imported by `src/lib/hunger.ts`, so the Craving, the seal and the Morning_After_Reveal never raise hunger, never add bites and never change Morsel's mood.
8. WHEN a Day has zero logged kcal and no Photo, THE Hunger_Module SHALL return level 0, no offences and no bites, with `src/lib/feast.ts` present in the project.
9. THE UI SHALL NOT use the Craving, the seal or the mark to award praise, a badge, a sound or an animation that depends on eating less.
10. THE UI SHALL show the Craving, the seal and the mark with the same content and the same meaning whether `settings.hideNumbers` is on or off.
11. THE UI SHALL keep the care note, the three `CARE_LINKS` and the dismissal behaviour of the Today_Screen unchanged.
12. THE UI SHALL keep Morsel's body size and shape unchanged on every Day, whatever the Jar or the Craving.

### Requirement 9: Purity and structure

**User Story:** As a maintainer, I want the feast logic to be small, pure and testable, so that the new feature fits the existing modules.

#### Acceptance Criteria

1. THE Feast_Module SHALL export exactly `CravingKind`, `CRAVING_KINDS`, `cravingFor`, `cravingMet`, `Jar`, `jarFor`, `cellar`, `pendingFeast` and `msToMidnight`.
2. THE Feast_Module SHALL contain no React, no IndexedDB, no network request and no read of the system clock.
3. THE Feast_Module SHALL receive time and day keys as arguments, with no default `now` or default `today`.
4. THE Feast_Module SHALL compute Day_Keys only with `shiftDay` and compare them as strings.
5. THE Store SHALL derive `jarFor`, `cellar` and `pendingFeast` values from the photos, meals and `now` it already holds, and SHALL NOT store a Jar, a Craving or a seal in IndexedDB.
6. THE feature SHALL add only `lastFeastSeen?: string` to `Settings`, and a `Settings` object that has no `lastFeastSeen` SHALL behave as nothing seen yet.
7. WHEN the user chooses "Erase everything" in Settings, THE Store SHALL erase `lastFeastSeen` together with the other Settings, as it does for the other stored data.

### Requirement 10: Verification

**User Story:** As a maintainer, I want fast-check properties and examples that pin the feast behaviour, so that the safety rules cannot regress.

#### Acceptance Criteria

1. THE test suite SHALL contain `src/lib/feast.test.ts`, using vitest and fast-check, with `now` and Day_Keys injected and no use of the system clock.
2. THE test suite SHALL contain a property that adding or removing Meals on a Day never changes that Day's `cravingFor` result (P1).
3. THE test suite SHALL contain a property that a Scale_Transform of every item never changes `cravingFor`, `cravingMet`, `fed`, `unfed`, `sealed` or `empty` (P2). The `kcal` scale is tested for every Jar field, and the `grams` scale is tested only for the fields that do not come from `Jar.balance` and the plant axis of `cravingFor`.
4. THE test suite SHALL contain a property that adding a Meal to a Day never turns `cravingMet` from true to false and never turns `sealed` from true to false, unless the addition also adds an unfed Photo (P3).
5. THE test suite SHALL contain a property that releasing a Photo never turns `sealed` from true to false (P4).
6. THE test suite SHALL contain a property that `pendingFeast` never returns `today` or a Day after `today`, and returns null when `lastSeen` equals the Day it would return (P5).
7. THE test suite SHALL contain a property that `cellar` returns exactly `n` consecutive Days that end at `today`, oldest first, for every `n` from 1 to 60 (P6).
8. THE test suite SHALL contain a property that `cravingFor` returns a member of `CRAVING_KINDS` for every input, and examples for the tie order, the lowest-axis mapping and the no-Meal hash fallback.
9. THE test suite SHALL contain a property that `msToMidnight` is above 0 and at most 25 hours for every `now`, and examples for a time one second before midnight, exactly midnight and a daylight-saving date.
10. THE test suite SHALL contain examples for each `cravingMet` kind: the 15 g protein threshold and the 5 g fibre threshold at the boundary, the `new` kind with and without Meals on the two previous Days, and negative, `NaN` and infinite numbers.
11. THE test suite SHALL contain a test that `src/lib/hunger.ts` does not import `feast`, that `src/lib/feast.ts` does not contain the strings `kcal`, `targetKcal` or `sumItems`, and that `src/lib/feast.ts` does not import `src/lib/care.ts`.
12. WHEN `npx vitest run` and `npm run typecheck` run, THE project SHALL pass both with no errors.
