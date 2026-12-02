# Requirements: Care and safety

## Introduction

Calorie tracking can reinforce restriction. These requirements make Feed It safe by default: no shame or limit framing, no praise for low intake, a gentle care note when logs suggest very low intake over several days, and a way to use the app without seeing numbers. They apply across every screen and string. See `steering/safety.md` and `steering/tone.md`.

## Glossary

- **Logged day**: a past day (not today) with at least one Meal.
- **Low day**: a logged day whose total kcal is under 1000.
- **Care note**: a dismissable card on Today with supportive copy and links to support services.
- **Care links**: Beat (UK, https://www.beateatingdisorders.org.uk), NEDA (US, https://www.nationaleatingdisorders.org), and Find A Helpline (international, https://findahelpline.com).
- **Fullness**: a qualitative label used instead of numbers when numbers are hidden.

## Requirement 1: Care note

**User story:** As a user who may be struggling with food, I want a gentle, private nudge toward support, so that I can get help without feeling judged.

### Acceptance criteria

1. THE SYSTEM SHALL decide visibility with a pure function `shouldShowCareNote(dayTotals, today, dismissedAt, now)` in `src/lib/care.ts`.
2. WHEN 3 or more of the last 4 logged days (excluding today) are low days THE SYSTEM SHALL show the care note on Today.
3. IF fewer than 3 logged days exist THEN THE SYSTEM SHALL NOT show the care note.
4. THE SYSTEM SHALL NOT count days with no meals as low days.
5. WHEN the user dismisses the care note THE SYSTEM SHALL store `careDismissedAt` and hide the note for 7 days.
6. WHILE the care note is visible THE SYSTEM SHALL keep Morsel in a warm state (`idle` or `content`), never a hungry or alarmed state caused by the note.
7. THE care note SHALL contain supportive copy with no numbers, no instruction to eat more, and the three care links (Beat, NEDA, Find A Helpline), each labelled with its region and opening in a new tab with `rel="noopener"`.
8. THE care note SHALL NOT trigger any network request, notification, or data sharing; the check runs only on the device.
9. THE care links SHALL be defined once in `CARE_LINKS` and SHALL be verified current (each loads an eating-disorder support page in a browser) before every production release.
10. THE SYSTEM SHALL make the care links reachable at any time from Settings ("Support"), independent of whether the note is showing.

## Requirement 2: No restriction framing in the UI

**User story:** As a user, I want the app to treat food neutrally, so that tracking doesn't make me feel bad.

### Acceptance criteria

1. THE SYSTEM SHALL present the daily target only as a fuel range (min-max band).
2. THE SYSTEM SHALL NOT render "remaining", "left", "over", "exceeded", "limit", or "budget" for any total.
3. THE SYSTEM SHALL render totals below, inside, and above the fuel range with the same accent color and no warning icon.
4. THE SYSTEM SHALL NOT include achievements, streaks, colors, sounds, or animations that respond to eating less or staying under a value.
5. THE SYSTEM SHALL NOT suggest exercise, compensation, or skipping meals.
6. THE SYSTEM SHALL NOT collect weight, BMI, body measurements, or body photos.
7. All user-facing strings SHALL live in `src/copy.ts` and SHALL pass the banned-terms check in `src/copy.test.ts`.

## Requirement 3: Hide numbers

**User story:** As a user who finds numbers stressful, I want to hide all calorie and macro values, so that I can still log and enjoy Morsel without counting.

### Acceptance criteria

1. THE SYSTEM SHALL provide a "Hide numbers" setting, off by default, that persists across sessions.
2. WHILE hide numbers is on THE SYSTEM SHALL NOT render any kcal or gram value on Today, Review, History, Settings summaries, or in Morsel's speech or aria labels.
3. WHILE hide numbers is on THE SYSTEM SHALL show fullness for the day using `fullnessFor(total, fuelMin, fuelMax)`: "just starting" (< 25% of min), "snacky" (< 60%), "getting there" (< 100%), "well fed" (within range), "feasted" (above max).
4. THE fullness labels SHALL be neutral or warm; "feasted" SHALL NOT be styled or worded as a problem.
5. WHILE hide numbers is on THE fuel range band SHALL render without tick labels, with the marker position still shown.
6. All number rendering SHALL go through one formatter that returns null when hide numbers is on, so components cannot bypass the setting.

## Requirement 4: Honesty without accusation

**User story:** As a user, I want Morsel's reaction to edited estimates to feel curious, not accusing, so that I can correct the model freely.

### Acceptance criteria

1. THE SYSTEM SHALL always allow the user to edit any item down to any non-negative value.
2. WHEN a meal becomes a shaved meal THE SYSTEM SHALL show copy that offers Morsel's first guess back, with no words implying lying, cheating, or guilt.
3. THE SYSTEM SHALL NOT block logging, show a confirmation dialog, or require a reason when the user edits an estimate down.
