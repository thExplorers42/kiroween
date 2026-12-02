# Requirements: Corrections memory

## Introduction

The model will get the user's regular foods wrong in the same way every time (a home-made flatbread read as "naan", a small bowl read as a large one). When the user corrects an item the model returned, Feed It remembers the correction on the device and applies it the next time the model returns the same food, marked with a "remembered" badge. Corrections never weaken the honesty mechanic.

## Glossary

- **Model item**: a `FoodItem` as returned by `/api/analyze` (or a demo sample), before any user edit.
- **Correction key**: `normalizeName(modelItem.name)`: lowercased, diacritics removed, non-alphanumerics replaced by spaces, whitespace collapsed, trimmed.
- **Correction**: the user's remembered values for one key: name, portion, kcal, and macros.
- **Honest band**: a kcal value at least 60% of the current model estimate for that item.

## Requirement 1: Remember corrections

**User story:** As a regular user, I want my fixes to stick, so that I don't correct the same food every day.

### Acceptance criteria

1. WHEN the user logs a meal THE SYSTEM SHALL compare each logged item to the model item it came from and, IF the name, portion, or kcal changed, store a Correction keyed by the model item's correction key.
2. THE SYSTEM SHALL NOT store corrections for items the user added manually, for fallback items (`source: "fallback"`), or for removed items.
3. WHEN a Correction already exists for a key THE SYSTEM SHALL overwrite it with the newest values and increment `timesApplied` only when it is later applied.
4. THE SYSTEM SHALL store corrections only in IndexedDB on the device (`src/lib/corrections.ts` via `db.ts`) and SHALL NOT send them to the server.
5. IF a model item's name normalizes to an empty string THEN THE SYSTEM SHALL NOT store a correction for it.

## Requirement 2: Apply corrections

**User story:** As a user, I want remembered fixes applied automatically and clearly marked, so that I trust what I'm logging.

### Acceptance criteria

1. WHEN analysis returns items THE SYSTEM SHALL look up each item's correction key and, IF a Correction exists, apply its name and portion and set `remembered: true`.
2. WHEN a Correction's kcal is within the honest band for the current model item (≥ 60% of the model's kcal) THE SYSTEM SHALL also apply its kcal and scale protein, carbs, fat, and fibre by the same ratio.
3. IF a Correction's kcal is below the honest band THEN THE SYSTEM SHALL keep the model's kcal and macros and show a hint that Morsel saw more this time, so corrections can never silently create a shaved meal.
4. THE SYSTEM SHALL show a "remembered" badge on corrected items in Review, with an accessible label naming what was remembered.
5. WHEN the user taps the badge THE SYSTEM SHALL offer "Use the model's guess this time" (revert this item only) and "Forget this fix" (delete the Correction).
6. THE SYSTEM SHALL keep the raw model items and raw `modelKcal` on the Photo and Meal unchanged, so the honesty comparison always uses the model's own estimate.
7. THE SYSTEM SHALL keep the model's `group`, `bbox`, and `confidence` for corrected items unless the user changes them.

## Requirement 3: Manage corrections

**User story:** As a user, I want to see and clear what the app has learned, so that I stay in control.

### Acceptance criteria

1. THE SYSTEM SHALL list remembered corrections in Settings as "model name → your name, portion" (kcal shown only when numbers are visible), newest first.
2. THE SYSTEM SHALL let the user forget one correction or all corrections.
3. WHILE demo mode is on THE SYSTEM SHALL use a separate corrections store, so demo corrections never affect real use.
4. WHEN "clear data" runs THE SYSTEM SHALL also clear corrections.
