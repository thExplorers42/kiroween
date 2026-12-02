# Requirements: Morsel and the honesty hunger

## Introduction

Morsel is the creature on the Today screen. It eats exactly what the user logs, its looks reflect the nutritional balance of today's log, and it gets hungry only when the log is less than honest: photos taken but not logged, or estimates edited far below what the model saw. Hungry Morsel nibbles the photo gallery; honest actions heal it. Morsel's hunger must never be driven by how much the user eats.

## Glossary

- **Skipped photo**: a Photo from today with `mealId` null, more than 45 minutes after `takenAt`.
- **Shaved meal**: a Meal from today with `modelKcal > 0` whose logged kcal total is below 60% of `modelKcal` (more than 40% under).
- **Offense**: one skipped photo or one shaved meal.
- **Hunger level**: integer 0-3 derived from offenses.
- **Bite stage**: integer 0-3 per Photo; 3 hides the thumbnail behind crumbs.
- **Peckish**: a cosmetic idle state (mood `peckish`) that may follow a logging gap, meaning a long time since the last logged meal during waking hours. It never changes the hunger level and never bites.
- **Trait**: an appearance flourish (sprouts, gloss, horns, belly pattern) at level 0-2, driven by balance, never by kcal.

## Requirement 1: Morsel eats what you log

**User story:** As a user, I want to watch Morsel eat the food I logged, so that logging feels rewarding.

### Acceptance criteria

1. WHEN a meal is logged with a photo THE SYSTEM SHALL play an eat animation in which each item with a bbox is cropped from the photo as a circle and flies into Morsel's mouth, labelled with the item name.
2. WHEN an item has no bbox THE SYSTEM SHALL fly a labelled crumb token instead of a crop.
3. THE eat animation SHALL stagger items by about 120 ms and finish within 1.8 s, and SHALL NOT block navigation after it ends.
4. WHEN the eat animation ends THE SYSTEM SHALL show Morsel in a content state and announce "Morsel ate N items" in a polite live region.
5. WHILE `prefers-reduced-motion: reduce` is set THE SYSTEM SHALL replace the flight with a short fade of the item labels near Morsel's mouth.
6. THE eat animation SHALL be the same regardless of meal size or kcal; no extra reward for small meals and no reluctance for large ones.

## Requirement 2: Hunger from honesty signals only

**User story:** As a user, I want Morsel to react to whether I'm logging honestly, not to how much I eat, so that the game never pushes me to eat less.

### Acceptance criteria

1. THE SYSTEM SHALL compute hunger with a pure function `computeHunger(input)` in `src/lib/hunger.ts` whose inputs are today's Photos, today's Meals, `now`, and the local hour only.
2. WHEN a Photo from today has `mealId` null and `now - takenAt > 45 min` THE SYSTEM SHALL count it as an offense.
3. WHEN a Meal from today has `modelKcal > 0` and its logged kcal total is less than `0.6 × modelKcal` THE SYSTEM SHALL count it as an offense.
4. THE hunger level SHALL be `min(3, max(offenseCount, highest bite stage))` and 0 when there are no offenses.
5. THE SYSTEM SHALL NOT use the day's total kcal, the number of meals, the fuel range, or time since last meal as inputs to the hunger level or to bites. With no offenses the level is 0 whatever the time since the last meal.
6. WHEN the hunger level is 0 and there is a logging gap (a long time since the last logged meal during waking hours) THE SYSTEM MAY set Morsel's mood to `peckish`. Peckish (and `sleepy`) are cosmetic: they change only Morsel's idle animation, never raise the hunger level, never produce bites, and never show a prompt. The mood is produced by `moodFor` in `src/lib/hunger.ts`.
7. Photos and meals from previous days SHALL NOT affect today's hunger.

## Requirement 3: Morsel nibbles the gallery

**User story:** As a user, I want skipped photos to get visibly nibbled, so that I notice what I haven't logged.

### Acceptance criteria

1. WHILE a Photo is an offense THE SYSTEM SHALL give it a bite stage based on how long it has been an offense: stage 1 from 0 h, stage 2 from 2 h, stage 3 from 5 h. For a shaved meal the offense starts at `loggedAt`; for a skipped photo at `takenAt + 45 min`.
2. THE Gallery SHALL render each bitten Photo through `BittenThumb`, which applies an SVG mask with 1, 2, or 3 bites; at stage 3 the thumbnail SHALL be covered by a crumbs illustration.
3. THE SYSTEM SHALL NOT delete, modify, or re-encode the Photo Blob or Meal record because of bites. Bites are presentation only.
4. WHEN the user taps a bitten thumbnail THE SYSTEM SHALL explain in one line why it was bitten and offer the healing action: "Log it" for a skipped photo, "Use Morsel's first guess" for a shaved meal.
5. WHILE hunger level ≥ 1 THE SYSTEM SHALL show Morsel in the matching hungry state (`hungry1`-`hungry3`), which looks wistful and mischievous, never angry.
6. Bitten thumbnails SHALL remain reachable by keyboard and screen reader, with an accessible label that states the bite stage and the healing action.

## Requirement 4: Healing

**User story:** As a user, I want honest actions to undo the bites, so that the mechanic is forgiving.

### Acceptance criteria

1. WHEN a skipped Photo is logged THE SYSTEM SHALL remove its offense and its bites on the next hunger computation.
2. WHEN a shaved meal is edited so its kcal total is at least `0.6 × modelKcal`, including via "Use Morsel's first guess", THE SYSTEM SHALL remove its offense and its bites.
3. WHEN a Photo's bite stage decreases to 0 THE SYSTEM SHALL play a short "spit it back out" animation on that thumbnail (reduced-motion: crossfade) and show a healing line from `copy.ts`.
4. WHEN the user deletes an unlogged Photo THE SYSTEM SHALL remove its offense; deleting is the user's choice and is never prompted by Morsel.
5. THE SYSTEM SHALL recompute hunger on app focus, after every photo or meal write, and once a minute while the Today screen is visible.

## Requirement 5: Appearance reflects balance

**User story:** As a user, I want Morsel's look to reflect how varied and nourishing today's food was, so that I'm nudged toward balance without counting or restricting.

### Acceptance criteria

1. THE SYSTEM SHALL compute appearance with a pure function `computeBalance(items)` in `src/lib/balance.ts` whose inputs are today's logged items' `group`, `fibre`, and `protein_g` only.
2. THE SYSTEM SHALL set `sprouts` from the count of `veg` and `fruit` items: 0 for none, 1 for 1-2, 2 for 3 or more.
3. THE SYSTEM SHALL set `gloss` from total fibre: 0 under 10 g, 1 for 10-24 g, 2 for 25 g or more.
4. THE SYSTEM SHALL set `horns` from total protein: 0 under 25 g, 1 for 25-49 g, 2 for 50 g or more.
5. THE SYSTEM SHALL set `belly` from the number of distinct core groups present (`veg`, `fruit`, `protein`, `grain`, `dairy`): 0 for 0-1, 1 for 2-3, 2 for 4-5.
6. THE SYSTEM SHALL NOT use kcal, fuel range, meal count, or any body data as appearance inputs, and SHALL NOT change Morsel's body size, outline, or color saturation based on any input.
7. WHEN an item is added to today's log THE SYSTEM SHALL NOT lower any trait; `treat`, `drink`, `fat`, and `other` items never remove a trait.
8. WHEN a meal is logged THE SYSTEM SHALL animate newly gained traits after the eat animation (reduced motion: fade in).
9. WHEN the local day changes THE SYSTEM SHALL reset traits to 0 without any loss, wilting, or sad state, and SHALL NOT show streaks.
10. WHILE hide-numbers is on THE SYSTEM SHALL show traits unchanged, and Morsel's accessible label SHALL describe traits in words (e.g. "sprouting, glossy") with no numbers.
