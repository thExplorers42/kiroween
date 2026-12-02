# Requirements: Morsel and the honesty hunger

## Introduction

Morsel is the creature on the Today screen. It eats exactly what the user logs, its looks reflect the nutritional balance of today's log, and it gets hungry only when the log is less than honest: photos taken but not logged, or kcal typed far below what the model saw. Hungry Morsel nibbles the photos in the Larder; honest actions heal it. Morsel's hunger must never be driven by how much the user eats.

## Glossary

- **Unlogged photo**: a Photo with no `mealId`, not `released`, taken more than 45 minutes ago (`GRACE_MS`) and within the last 36 hours (`WINDOW_MS`).
- **Seen kcal** (`FoodItem.seenKcal`): the model's kcal for that item, times the portion the user declared with the ×0.5 / ×1.5 / ×2 chips.
- **Estimate** (`Meal.estimateKcal`): the sum of seen kcal over the items still on the list when the meal is logged.
- **Under-logged meal**: a Meal whose photo is within the window, whose estimate is at least 150 kcal, and whose typed kcal total is below 60% of the estimate (`UNDERLOG_RATIO`).
- **Offence**: one unlogged photo or one under-logged meal, tied to its photo (`Offence.kind` is `unlogged` or `underlogged`).
- **Hunger level**: integer 0-3 derived from offences.
- **Bite stage**: integer 1-3 on a photo that Morsel is nibbling; 3 hides the thumbnail behind crumbs.
- **Peckish**: a cosmetic mood that may follow a logging gap at level 0. **Sleepy** and **full** are the other cosmetic level-0 moods. None changes the level or produces bites.
- **Balance**: four axes from 0 to 1 (`veg`, `protein`, `fibre`, `variety`) and the core groups present, computed from today's logged items.

## Requirement 1: Morsel eats what you log

**User story:** As a user, I want to watch Morsel eat the food I logged, so that logging feels rewarding.

### Acceptance criteria

1. WHEN a meal is logged from Review THE SYSTEM SHALL play an eat animation in which the plate photo drops in above Morsel and each item (up to 8) arcs into Morsel's mouth as a circular crop cut by its bbox, labelled with the item name.
2. WHEN an item has no bbox THE SYSTEM SHALL use a default crop of the photo's middle and a spread-out start position for that item.
3. THE eat animation SHALL start items 0.55 s apart and take about `0.7 + 0.55 × items + 1.4` seconds in total, and its layer SHALL NOT capture pointer input.
4. WHILE the eat animation plays THE SYSTEM SHALL show Morsel in the `full` mood with its mouth open, and add each eaten item to the balance meters as it is bitten.
5. WHEN the eat animation ends THE SYSTEM SHALL announce "Morsel ate N items" in a polite live region.
6. WHILE reduced motion is on (the Calmer motion setting or `prefers-reduced-motion: reduce`) THE SYSTEM SHALL shorten the stagger to 0.15 s and replace the arc with a 0.3 s straight fade into the mouth.
7. THE eat animation SHALL be the same regardless of meal size or kcal; no extra reward for small meals and no reluctance for large ones.

## Requirement 2: Hunger from honesty signals only

**User story:** As a user, I want Morsel to react to whether I'm logging honestly, not to how much I eat, so that the game never pushes me to eat less.

### Acceptance criteria

1. THE SYSTEM SHALL compute hunger with a pure function `computeHunger(photos, meals, now)` in `src/lib/hunger.ts`, and SHALL derive it on every change instead of storing it.
2. WHEN a Photo has no `mealId`, is not released, and `now - takenAt` is more than 45 minutes and at most 36 hours THE SYSTEM SHALL count it as an `unlogged` offence that began at `takenAt + 45 min`.
3. WHEN a Photo's Meal has an estimate of at least 150 kcal and its typed kcal total is below 60% of the estimate THE SYSTEM SHALL count an `underlogged` offence that began at the meal's `loggedAt`, provided the photo is within 36 hours.
4. THE SYSTEM SHALL set each item's `seenKcal` to the model's kcal when an analysis arrives, and SHALL scale it with the portion chips (×0.5, ×1, ×1.5, ×2).
5. THE SYSTEM SHALL set `Meal.estimateKcal` to the sum of `seenKcal` over the items remaining when the meal is logged, so that removing an item or choosing a smaller portion chip lowers the estimate and SHALL NOT count as under-logging.
6. WHEN the user types a kcal value THE SYSTEM SHALL leave `seenKcal` unchanged, so that only typed kcal below 60% of seen kcal counts.
7. THE SYSTEM SHALL NOT check items without `seenKcal` (items added by hand, offline placeholders), and SHALL NOT check meals without a photo.
8. THE hunger level SHALL be 0 with no offences, and otherwise `min(3, offences + 1)` when the oldest offence began more than 3 hours ago, or `min(3, offences)` when it did not.
9. THE SYSTEM SHALL NOT use the day's total kcal, the number of meals, the daily target, or time since last meal as inputs to the hunger level or to bites.
10. WHEN the hunger level is 0 THE SYSTEM MAY set Morsel's mood to `full` (a meal logged in the last 90 minutes), `sleepy` (23:00 to 06:00), or `peckish` (from 10:00, when nothing was logged or photographed today or the last meal was over 5 hours ago), via `moodFor`. These moods are cosmetic: they change only Morsel's idle animation, never raise the level, never produce bites, and never show a prompt.
11. THE SYSTEM SHALL ignore photos older than 36 hours and photos the user released.

## Requirement 3: Morsel nibbles the Larder

**User story:** As a user, I want an unlogged plate to make Morsel visibly nibble my photos, so that I notice what I haven't logged.

### Acceptance criteria

1. WHILE the hunger level is above 0 THE SYSTEM SHALL bite the most recent photos that are not offending and not released, on any day, two photos per level.
2. THE SYSTEM SHALL NOT bite a photo that is itself an offence, so the user can still find and log it.
3. THE bite stage SHALL be `clamp(1..3, level − floor(rank / 2) + (rank is 0 and the oldest offence is over 1 hour old ? 1 : 0))`, where rank is the photo's position among the victims, newest first.
4. THE Larder and the meal rows SHALL render each bitten Photo through `BittenThumb`, which applies an SVG mask with 1, 2, or 4 bites for stages 1, 2, 3; at stage 3 the thumbnail SHALL be dimmed behind crumbs and an "Eaten" label.
5. THE SYSTEM SHALL NOT delete, modify, or re-encode the Photo Blob or Meal record because of bites. Bites are presentation only and are not stored.
6. WHEN the user taps a bitten thumbnail THE SYSTEM SHALL open that photo in Review. THE Today screen SHALL list each offence with a one-line reason and a "Log it" or "Check portions" button.
7. WHILE the hunger level is 1 THE SYSTEM SHALL show Morsel `hungry`, and WHILE it is 2 or 3 `ravenous`; both look wistful and mischievous, never angry.
8. Bitten thumbnails SHALL remain reachable by keyboard and screen reader, with an accessible label that states the log status and the bite stage.

## Requirement 4: Healing

**User story:** As a user, I want honest actions to undo the bites, so that the mechanic is forgiving.

### Acceptance criteria

1. WHEN an unlogged Photo is logged THE SYSTEM SHALL remove its offence and the bites it caused on the next derivation.
2. WHEN an under-logged meal is edited so its typed kcal reaches 60% of the estimate, including via "Use Morsel's estimate", THE SYSTEM SHALL remove its offence and the bites it caused.
3. WHEN the user taps "I didn't eat this" on an unlogged photo THE SYSTEM SHALL mark it released and stop counting it.
4. WHEN the user removes a meal from the log THE SYSTEM SHALL clear the photo's `mealId` and mark it released, without deleting the photo.
5. WHEN the hunger level drops THE SYSTEM SHALL play a short "spit it back out" animation on Morsel for 1.4 s and show the healing line from `copy.ts` as a toast.
6. THE SYSTEM SHALL recompute hunger whenever photos or meals are written, when the app becomes visible, and every 30 seconds.
7. Offences older than 36 hours SHALL stop counting, so old unlogged photos are forgiven.

## Requirement 5: Appearance reflects balance

**User story:** As a user, I want Morsel's look to reflect how varied and nourishing today's food was, so that I'm nudged toward balance without counting or restricting.

### Acceptance criteria

1. THE SYSTEM SHALL compute appearance with a pure function `computeBalance(items)` in `src/lib/balance.ts` from today's logged items' `group`, `fibre` and `protein`, and from `grams` only to size veg and fruit portions.
2. THE SYSTEM SHALL set `veg` to veg and fruit portions divided by 4, where a portion is about 80 g, one item counts at most 3 portions, and an item with no weight counts 1.
3. THE SYSTEM SHALL set `fibre` to total fibre grams divided by 25, `protein` to total protein grams divided by 70, and `variety` to the number of distinct core groups divided by 5, each clamped to 0-1.
4. THE core groups SHALL be `veg`, `fruit`, `protein`, `grain` and `dairy`; items of group `fat`, `treat`, `drink` or `other` SHALL add nothing to `variety` or `groups`.
5. THE SYSTEM SHALL treat negative and non-finite `protein`, `fibre` and `grams` values as 0.
6. THE SYSTEM SHALL NOT use kcal, the daily target, meal count, or any body data as appearance inputs, and SHALL NOT change Morsel's body size, outline, or color saturation based on any input.
7. WHEN an item is added to today's log THE SYSTEM SHALL NOT lower any axis; `treat`, `drink`, `fat`, and `other` items never remove a trait.
8. THE Morsel art SHALL show 0-3 sprouts (none at 0, 1 above 0, 2 from 0.3, 3 from 0.75 on the `veg` axis), horns and coat sheen that grow with `protein` and `fibre`, and one belly spot per core group present.
9. WHEN the local day changes THE SYSTEM SHALL start from an empty balance without any loss, wilting, or sad state, and SHALL NOT show streaks.
10. WHILE hide-numbers is on THE SYSTEM SHALL show traits unchanged, and the balance meters SHALL show no kcal or gram values.
11. THE Morsel `aria-label` SHALL describe Morsel's mood and, where the screen supplies one, its traits in words with no numbers.
