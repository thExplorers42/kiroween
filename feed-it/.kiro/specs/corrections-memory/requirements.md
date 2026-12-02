# Requirements: Corrections memory

## Introduction

The model will get the user's regular foods wrong in the same way every time (a home-made flatbread read as "naan", a small bowl read as a large one). When the user corrects an item the model returned, Feed It remembers the correction on the device and applies it the next time the model returns the same food, marked with a "remembered" badge. Corrections never weaken the honesty mechanic.

## Glossary

- **Model item**: a `FoodItem` as returned by analysis (or a sample), before any user edit. Its `seenAs` is the model's original name.
- **Correction key**: `normName(seenAs)`: lowercased, text in brackets and punctuation removed, filler words (a, an, the, of, with, and, slice, bowl, plate, cup, glass) and plural "s" dropped, whitespace collapsed. Names with no Latin letters (for example "दाल") are kept as typed, lowercased.
- **Correction**: the user's remembered values for one key: `name`, `portion`, `grams`, `kcal`, `protein`, `carbs`, `fat`, `fibre`, `group`, `uses`, `updatedAt`.
- **Honest band**: a remembered kcal that is at least 60% of the model's current kcal for that item (`UNDERLOG_RATIO`).
- **Meaningful edit**: a change of normalized name, a change of portion text, or a kcal change of more than 10% of the model item's kcal.

## Requirement 1: Remember corrections

**User story:** As a regular user, I want my fixes to stick, so that I don't correct the same food every day.

### Acceptance criteria

1. WHEN the user logs a meal from Review THE SYSTEM SHALL compare each logged item to the item Review showed (matched by `id`) and, IF the edit is meaningful and the item has a `seenAs`, store a Correction under `normName(seenAs)`.
2. THE SYSTEM SHALL NOT store corrections for items the user added by hand (no `seenAs`) or for removed items. Placeholder items from an offline analysis are treated like model items.
3. WHEN a Correction already exists for a key THE SYSTEM SHALL overwrite it with the newest values and increment `uses`.
4. THE SYSTEM SHALL store corrections only in IndexedDB on the device (the `corrections` key in the `feed-it` store, through `db.ts`) and SHALL NOT send them to the server.
5. THE SYSTEM SHALL ignore edits that change only kcal by 10% or less.

## Requirement 2: Apply corrections

**User story:** As a user, I want remembered fixes applied automatically and clearly marked, so that I trust what I'm logging.

### Acceptance criteria

1. WHEN analysis returns items THE SYSTEM SHALL look up each item's key and, IF a Correction exists, apply its name and group, raise `confidence` to at least 0.9, and set `remembered`.
2. WHEN the Correction's kcal is in the honest band for the current model item (or the model's kcal is 0) THE SYSTEM SHALL also apply its portion, grams, kcal, protein, carbs, fat and fibre and set `remembered: true`.
3. IF the Correction's kcal is below the honest band THEN THE SYSTEM SHALL keep the model's portion, grams, kcal and macros, apply only name and group, and set `remembered: 'name-only'`, so a correction can never silently create an under-logged meal.
4. THE SYSTEM SHALL show a "Remembered" chip on corrected items in Review, or "Name remembered" for name-only items, with a tooltip hint and, for name-only, an accessible label that includes the hint. Hints SHALL contain no kcal or gram values.
5. THE SYSTEM SHALL leave the model's `seenKcal`, `bbox` and `id` unchanged on corrected items, so the honesty comparison always uses the model's own estimate.
6. THE SYSTEM SHALL leave the input items unmutated, and applying corrections twice SHALL give the same result as once.

## Requirement 3: Manage corrections

**User story:** As a user, I want to see and clear what the app has learned, so that I stay in control.

### Acceptance criteria

1. THE SYSTEM SHALL list remembered corrections in Settings as "model name → your name", newest first, with portion and kcal (kcal only when numbers are visible).
2. WHEN the user chooses "Erase everything" THE SYSTEM SHALL also clear corrections.
3. THE SYSTEM SHALL let the user forget one correction, or all corrections, without erasing the rest of their data. (Not implemented.)
4. THE SYSTEM SHALL let the user revert a remembered item to the model's guess from the badge. (Not implemented.)
