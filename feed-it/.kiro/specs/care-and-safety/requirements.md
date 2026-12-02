# Requirements: Care and safety

## Introduction

Calorie tracking can reinforce restriction. These requirements make Feed It safe by default: no shame or limit framing, no praise for low intake, a gentle care note when logs suggest very low intake over several days, and a way to use the app without seeing numbers. They apply across every screen and string. See `steering/safety.md` and `steering/tone.md`.

## Glossary

- **Logged day**: a past day (not today) with at least one Meal.
- **Low day**: one of the last 4 finished days (today excluded) that is either a logged day whose total kcal is under `max(1000, 0.5 * Daily target)` (`LOW_INTAKE_KCAL` is 1000), or a day with no Meal on or after the earliest logged day within the last 7 finished days. The current definition lives in `.kiro/specs/care-net-gaps/`.
- **Care note**: a dismissable card on Today with supportive copy and links to support services.
- **Care links**: the three entries of `CARE_LINKS` in `src/lib/care.ts`, in this order: Beat (UK), NEDA (US), Find a helpline (anywhere). Each has a `label` and an `href`.
- **Daily target**: `Settings.targetKcal`, default 2000, adjustable from 1200 to 5000 in steps of 50. It is a soft guide, labelled "Daily fuel".
- **Fullness word**: a qualitative label used instead of numbers when numbers are hidden (`fullnessWord` for a day, `portionWord` for a meal or item).

## Requirement 1: Care note

**User story:** As a user who may be struggling with food, I want a gentle, private nudge toward support, so that I can get help without feeling judged.

### Acceptance criteria

1. THE SYSTEM SHALL decide visibility with a pure function `shouldShowCare(meals, settings, now)` in `src/lib/care.ts`.
2. WHEN 3 or more of the last 4 finished days (excluding today) are low days THE SYSTEM SHALL show the care note on Today.
3. IF no Meal exists on any of the last 7 finished days THEN THE SYSTEM SHALL NOT show the care note.
4. THE SYSTEM SHALL count a day with no meals as a low day only when it is on or after the earliest logged day within the last 7 finished days, so that stopping logging is noticed and a break before the person returns is not counted.
5. WHEN the user dismisses the care note THE SYSTEM SHALL set `careDismissedUntil` to today plus 6 days and hide the note while `careDismissedUntil` is today or later, which is 7 days including today.
6. THE care state SHALL NOT be an input to `computeHunger`, and showing the note SHALL NOT change Morsel's mood.
7. THE care note SHALL contain supportive copy with no numbers, no instruction to eat more, and the three care links, each labelled with its region and opening in a new tab with `rel="noreferrer"`.
8. THE care note SHALL NOT trigger any network request, notification, or data sharing; the check runs only on the device.
9. THE care links SHALL be defined once in `CARE_LINKS` and SHALL be verified current (each loads an eating-disorder support page in a browser) before every production release.
10. THE SYSTEM SHALL let the user preview the care note from Settings at any time without hiding it for a week.
11. THE care note SHALL offer a "Hide numbers for me" button while numbers are shown.

## Requirement 2: No restriction framing in the UI

**User story:** As a user, I want the app to treat food neutrally, so that tracking doesn't make me feel bad.

### Acceptance criteria

1. THE SYSTEM SHALL present the daily target only as a soft guide ("Daily fuel", about N kcal) drawn as a fill bar.
2. THE SYSTEM SHALL NOT render "remaining", "left", "over", "exceeded", "limit", or "budget" for any total.
3. THE SYSTEM SHALL render totals below, at, and above the target with the same fill color and no warning icon, and SHALL cap the fill at 100%.
4. THE SYSTEM SHALL NOT include achievements, streaks, colors, sounds, or animations that respond to eating less or staying under a value.
5. THE SYSTEM SHALL NOT suggest exercise, compensation, or skipping meals.
6. THE SYSTEM SHALL NOT collect weight, BMI, body measurements, or body photos.
7. THE SYSTEM SHALL screen copy against the banned terms in `steering/tone.md` with the copy-guard hook (on writes to `src/copy.ts`, screens and components) and the copy-tone-lint hook.

## Requirement 3: Hide numbers

**User story:** As a user who finds numbers stressful, I want to hide calorie and macro values, so that I can still log and enjoy Morsel without counting.

### Acceptance criteria

1. THE SYSTEM SHALL provide a "Hide numbers" setting, off by default, that persists across sessions.
2. WHILE hide numbers is on THE SYSTEM SHALL NOT render a kcal or macro value on Today, Review, History, or the remembered-corrections list in Settings, and SHALL hide the daily target input.
3. WHILE hide numbers is on THE SYSTEM SHALL describe a day with `fullnessWord(kcal, target)`: "Empty belly" (0), "A first nibble" (under 25% of the target), "Getting there" (under 55%), "Well fed" (under 85%), "Full and cosy" (under 115%), "Feasted" (above).
4. WHILE hide numbers is on THE SYSTEM SHALL describe a meal or item with `portionWord(kcal)`: "a small bite" (under 150), "a snack-sized plate" (under 450), "a proper meal" (under 900), "a feast".
5. THE fullness words SHALL be neutral or warm; "Feasted" SHALL NOT be styled or worded as a problem.
6. WHILE hide numbers is on THE SYSTEM SHALL NOT render grams that the model wrote into an item's portion text. (Not yet true: the portion text is shown as is.)
7. THE SYSTEM SHALL route every number shown to the user through a branch on `settings.hideNumbers`; there is no single formatter yet.

## Requirement 4: Honesty without accusation

**User story:** As a user, I want Morsel's reaction to edited estimates to feel curious, not accusing, so that I can correct the model freely.

### Acceptance criteria

1. THE SYSTEM SHALL always allow the user to edit any item down to any non-negative value, remove any item, and choose a smaller portion chip.
2. WHEN the typed kcal total falls below 60% of what Morsel saw (`looksUnderlogged`) THE SYSTEM SHALL show the Review hint that offers "Use Morsel's estimate" back, with no words implying lying, cheating, or guilt.
3. THE SYSTEM SHALL NOT block logging, show a confirmation dialog, or require a reason when the user edits an estimate down.
