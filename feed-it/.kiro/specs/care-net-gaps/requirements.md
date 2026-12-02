# Requirements Document

## Introduction

An adversarial review found two safety gaps. This feature closes both in pure logic (`src/lib/care.ts`, `src/lib/hunger.ts`) and changes no UI, copy or care links.

1. **Care net blind spot.** `lowIntakeDays` looks only at days that have logs, against a flat 1000 kcal. A person who stops logging, a classic warning sign, never reaches the gentle care note. The threshold also ignores the Daily fuel setting.
2. **False first-run hunger.** `moodFor` treats "never logged anything" as a very long gap, so a brand-new user sees Morsel `peckish` on day one. That reads as a creature pressuring a person to eat.

Rules from `steering/safety.md` and `steering/creature-rules.md` still hold: hunger never comes from low intake, the care note is calm and dismissable, and care state never feeds `computeHunger`.

## Glossary

- **Care_Module**: `src/lib/care.ts`, pure functions with no React and no IndexedDB.
- **Mood_Module**: `moodFor` in `src/lib/hunger.ts`.
- **Finished_Day**: a local day key strictly before the day key of `now`. Today is never a Finished_Day.
- **Care_Window**: the 4 Finished_Days immediately before today (`WINDOW_DAYS`, today minus 1 through today minus 4).
- **Activity_Window**: the 7 Finished_Days immediately before today (today minus 1 through today minus 7).
- **First_Active_Day**: the earliest `Meal.day` among the meals that fall on a day of the Activity_Window. Meals older than the Activity_Window and meals today are ignored. Undefined when no Meal falls in the Activity_Window.
- **Empty_Day**: a day with no Meal.
- **Day_Total**: the summed `kcal` of every item of every Meal on a day.
- **Low_Threshold**: `max(LOW_INTAKE_KCAL, 0.5 * settings.targetKcal)`, where `LOW_INTAKE_KCAL` is 1000.
- **Low_Day**: a Finished_Day in the Care_Window that the Care_Module counts toward the trigger (see Requirements 1 and 2).
- **Care_Trigger**: `LOW_DAYS_TRIGGER`, 3 Low_Days.
- **Care_Note**: the dismissable card on Today, unchanged by this feature.
- **Zero_Data_State**: `meals.length === 0` and `photos.length === 0`.
- **Sleep_Hours**: local hours 23:00 up to but not including 06:00.

## Requirements

### Requirement 1: Empty finished days count toward the care net

**User Story:** As a person who has stopped logging, I want the app to notice the gap and offer support, so that a warning sign is not invisible to the app.

#### Acceptance Criteria

1. THE Care_Module SHALL evaluate exactly the 4 Finished_Days of the Care_Window and no other day.
2. WHEN a Finished_Day in the Care_Window is an Empty_Day on or after the First_Active_Day, THE Care_Module SHALL count it as a Low_Day.
3. WHEN a Finished_Day in the Care_Window is earlier than the First_Active_Day, THE Care_Module SHALL exclude it from the Low_Days. A Meal older than the Activity_Window never moves the First_Active_Day, so a person returning after a break does not have the break days counted as empty.
4. IF there are no meals, THEN THE Care_Module SHALL return no Low_Days.
5. IF no Meal exists on any day of the Activity_Window (the First_Active_Day is undefined), THEN THE Care_Module SHALL return no Low_Days.
6. WHEN a Finished_Day in the Care_Window has at least one Meal, THE Care_Module SHALL count it as a Low_Day only when its Day_Total is below the Low_Threshold.
7. THE Care_Module SHALL exclude today and any future day from the Low_Days.
8. THE Care_Module SHALL return the Low_Days as day keys ordered from most recent to oldest.

### Requirement 2: Low threshold scales with the Daily fuel setting

**User Story:** As a person with a larger Daily fuel target, I want the care net to judge my days against my own target, so that a low day for me is recognised.

#### Acceptance Criteria

1. THE Care_Module SHALL compute the Low_Threshold as the larger of `LOW_INTAKE_KCAL` and half of `settings.targetKcal`.
2. THE Care_Module SHALL treat a Day_Total equal to the Low_Threshold as not low.
3. WHEN `settings.targetKcal` is at most 2000, THE Care_Module SHALL use a Low_Threshold of 1000.
4. IF `settings.targetKcal` is not a finite number, THEN THE Care_Module SHALL use a Low_Threshold of `LOW_INTAKE_KCAL`.
5. WHEN `settings.targetKcal` increases and the meals stay the same, THE Care_Module SHALL return a set of Low_Days that contains every Low_Day returned before the increase.
6. WHEN items are added to a Meal, or a Meal is added, on a day that already had at least one Meal, THE Care_Module SHALL return a set of Low_Days that is a subset of the set returned before the addition.
7. WHEN a Meal is added on an Empty_Day that is on or after the First_Active_Day, THE Care_Module SHALL return no more Low_Days than before the addition. This holds without any other precondition, because such a Meal never moves the First_Active_Day and the Activity_Window already has a Meal. A Meal added on an Empty_Day before the First_Active_Day, or the first Meal in the Activity_Window, may move the First_Active_Day earlier and is outside this criterion.

### Requirement 3: Trigger, dismissal and call signatures

**User Story:** As a user, I want the care note to appear only when the pattern is clear and to stay hidden after I dismiss it, so that the note never nags.

#### Acceptance Criteria

1. THE Care_Module SHALL keep `LOW_DAYS_TRIGGER` at 3 and `WINDOW_DAYS` at 4.
2. WHEN the Care_Module returns at least 3 Low_Days and `careDismissedUntil` is absent or earlier than today, THE Care_Module SHALL make `shouldShowCare` return true.
3. WHEN `careDismissedUntil` is today or later, THE Care_Module SHALL make `shouldShowCare` return false regardless of the Low_Days.
4. THE Care_Module SHALL export `lowIntakeDays(meals: Meal[], settings: Settings, now?: number): string[]`.
5. THE Care_Module SHALL keep `shouldShowCare(meals: Meal[], settings: Settings, now?: number): boolean` with its current signature and pass `settings` to `lowIntakeDays`.
6. THE Care_Module SHALL derive "today" from the injected `now` through `dayKey`, and SHALL NOT read the system clock when `now` is supplied.
7. WHEN the Today screen calls `shouldShowCare(s.meals, s.settings, s.now)`, THE Care_Module SHALL accept the call with no change to the screen.

### Requirement 4: Care state stays separate from hunger, copy and links

**User Story:** As a user, I want the stronger care net to stay gentle and separate from Morsel's hunger, so that logging less never makes Morsel hungrier or the app louder.

#### Acceptance Criteria

1. THE Care_Module SHALL NOT be imported by `hunger.ts`, and `computeHunger` SHALL NOT take `Settings` or the Care_Note state as an input.
2. WHEN every Finished_Day is an Empty_Day and there are no photos, THE computeHunger function SHALL return level 0, no offences and no bites.
3. WHEN the number of Low_Days changes, THE computeHunger function SHALL return the same HungerState for the same photos, meals and `now`.
4. THE Care_Module SHALL keep `CARE_LINKS` as exactly Beat (UK), NEDA (US) and Find a helpline (anywhere), in that order, with unchanged URLs.
5. THE Care_Note SHALL keep its current copy, which has no number, no accusation and no instruction to eat.
6. WHILE `settings.hideNumbers` is on, THE Care_Note SHALL show no kcal value, and no part of the Low_Threshold SHALL be rendered in any state.
7. THE Care_Module SHALL run on the device only and SHALL NOT issue a network request.
8. THE feature SHALL leave `src/copy.ts`, `src/screens/*.tsx` and `src/components/*.tsx` unchanged.

### Requirement 5: No pressure on a brand-new user

**User Story:** As a brand-new user, I want Morsel to be calm before I have logged anything, so that the first screen does not push me to eat.

#### Acceptance Criteria

1. WHILE the state is the Zero_Data_State and the hunger level is 0 and the local hour of `now` is outside the Sleep_Hours, THE Mood_Module SHALL return `content`.
2. WHILE the state is the Zero_Data_State and the hunger level is 0 and the local hour of `now` is within the Sleep_Hours, THE Mood_Module SHALL return `sleepy`.
3. WHILE the state is the Zero_Data_State, THE Mood_Module SHALL NOT return `peckish` or `full`.
4. WHEN the hunger level is 1, THE Mood_Module SHALL return `hungry`, and WHEN the hunger level is 2 or more, THE Mood_Module SHALL return `ravenous`, in every state including the Zero_Data_State.
5. WHILE at least one photo or one Meal exists, THE Mood_Module SHALL return the same mood as before this feature for the same inputs.
6. THE Mood_Module SHALL NOT change the output of `computeHunger` levels, offences or bites.

### Requirement 6: Verification

**User Story:** As a maintainer, I want property tests that pin the new behaviour, so that the care net cannot regress.

#### Acceptance Criteria

1. THE test suite SHALL contain fast-check properties, with `now` injected, for each of: eating more never makes a day low; no Low_Day precedes the First_Active_Day; no Low_Days without a Meal in the Activity_Window; the Low_Threshold never falls below 1000 and scales with `targetKcal`; a covering `careDismissedUntil` always hides the Care_Note; the Zero_Data_State mood.
2. THE test suite SHALL replace the existing care properties and examples that assume empty days are ignored (C1, C3 and the two-logged-days example) with versions that match Requirements 1 and 2.
3. THE test suite SHALL keep the `CARE_LINKS` test, the dismissal tests and the "hunger is 0 with zero logged kcal and no photos" test passing without change in meaning.
4. WHEN `npx vitest run` and `npm run typecheck` run, THE project SHALL pass both with no errors.
5. THE test suite SHALL contain the example "only log 8 days ago plus one meal yesterday gives no low days", and the property for Requirement 2.7 SHALL carry no precondition beyond the day being on or after the First_Active_Day.
6. THE feature SHALL record the superseded statements in `steering/safety.md` (rule 6), `steering/creature-rules.md` (peckish condition) and `.kiro/specs/care-and-safety/` (Requirement 1, criteria 3 and 4) as updated.
