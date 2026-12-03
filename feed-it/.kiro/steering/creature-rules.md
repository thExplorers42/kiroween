---
inclusion: always
---

# Creature rules: what drives Morsel

Morsel has two independent channels. Keep them separate in code, copy, and art.

## 1. Mood and hunger: honesty and consistency only

Inputs (all in `src/lib/hunger.ts`):

- **Unlogged photos.** A photo with no meal, taken more than 45 minutes ago (`GRACE_MS`), not released by the user.
- **Under-logged meals.** A logged meal whose typed kcal total is below 60% (`UNDERLOG_RATIO`) of `meal.estimateKcal`. The check is skipped when the estimate is under 150 kcal or missing (offline placeholders and hand-added meals have none).
- Only photos from the last 36 hours count (`WINDOW_MS`). Older ones are forgiven.

How the honesty reference works:

- Each `FoodItem` carries `seenKcal`: the model's kcal for that item, times the portion the user declared with the ×0.5 / ×1.5 / ×2 chips.
- `meal.estimateKcal` is the sum of `seenKcal` over the items still on the list when the meal is logged (`seenEstimate`).
- Removing an item, or choosing a smaller portion chip, lowers `seenKcal` and therefore the estimate. That is an honest declaration and never counts as under-logging.
- Only kcal typed below 60% of what was seen counts (`looksUnderlogged`, the same rule Review uses to show its hint).
- Items the user added by hand, and offline placeholder items, have no `seenKcal` and never trigger the check.

Level and bites:

- `level = min(3, offences + 1 if the oldest offence is more than 3 hours old)`, and 0 with no offences.
- Bites land on the most recent other photos, never the offending one, on any day, and are not stored. Released photos are skipped. Each level lets Morsel take two photos. Stage runs 1-3, deepest on the newest photos and when the oldest offence is over an hour old.
- Bites disappear as soon as the offences do. Nothing is deleted.

Never inputs to hunger level or bites: total kcal, meal count, daily target, time since last meal, weight, or anything that gets "better" when the user eats less. Eating little with honest logs keeps Morsel calm and fed. `moodFor` may read the time since the last logged meal, for these level-0 moods only: `full` (a meal in the last 90 minutes), `sleepy` (23:00-06:00), `peckish` (from 10:00, only once at least one photo or meal exists, and when nothing was logged or photographed today or the last meal was over 5 hours ago), else `content`. With no photo and no meal at all (a brand-new user), Morsel is `content`, or `sleepy` at night, never `peckish` or `full`. Peckish and sleepy are idle animation only: they never raise the level, never bite, and never show a prompt to eat.

## 2. Appearance: nutritional balance of today's log

Inputs (all in `src/lib/balance.ts`): the `group`, `fibre` and `protein` of today's logged items, plus `grams` for plant items only to count veg portions. Never kcal.

`computeBalance` returns four axes from 0 to 1 and the list of core groups present. Since the clay redesign (3 December 2026, and the stitched-puppet night art the same evening) Morsel's art no longer reads them: it shows one of six mood poses (`poseFor` in `src/components/Morsel.tsx`), and the axes are drawn as the Plants / Protein / Fibre / Variety meters on the home screen. The table below is the felt-era mapping, kept because the axis thresholds still drive the meters and `nextCraving`:

| Trait | Driven by | Axis reaches 1 at | Art |
|---|---|---|---|
| Sprouts on its head | veg + fruit portions (about 80 g each, an item counts at most 3, an item with no weight counts 1) | 4 portions | 0 sprouts at 0, 1 above 0, 2 from 0.3, 3 from 0.75 |
| Glossy coat | fibre grams | 25 g | sheen grows with the axis |
| Sturdy horns | protein grams | 70 g | horns grow with the axis |
| Belly pattern | distinct core groups (veg, fruit, protein, grain, dairy) | 5 groups | one coloured spot per group present |

Rules:

- Traits only **add** flourishes to a complete, cute base Morsel. The base form is never sickly, thin, faded, or sad.
- Morsel's body size and shape never change with calories or anything else. No "fat", "thin", "bloated", or "stuffed-looking" art.
- Treats, fats, drinks and `other` items count toward no axis except what their own fibre and protein add. They never remove a trait. Adding any item never lowers a trait (monotone). Negative or non-finite numbers count as 0.
- Appearance is computed from today's meals and resets each local day. Yesterday's look is not "lost", it's just yesterday's.
- Appearance works the same with numbers hidden.

## Jars and cravings (`feast.ts`)

- A day's jar seals when it has a photo or meal and no unfed photo; released photos never block it. Feeding a past day's plate later seals that jar with no mark of lateness.
- The craving is the lowest balance axis of yesterday's log (a stable pick when yesterday is empty). It only ever names a food to add. A missed craving shows nothing.
- No jar field, craving or reveal reads kcal, grams as an amount, meal counts as a goal, or the daily target. The brine fill is identical in every non-empty jar.
- Lights-out on the home screen comes only from `hunger.offences`. Peckish and sleepy never dim anything.

## No streak shame

- No streak counters that break, no "you lost your streak", no wilting or death states for missing days.
- A missed day leaves Morsel as it was: content, a bit sleepy. Coming back is greeted warmly.
- Bites are derived, not stored, and offences age out after 36 hours, so nothing from a past day lingers.
- The record (`ledger.ts`) may say when a plate usually arrives, what kinds of food were on it, and that the person came back. It never counts a streak, never says one was lost, and never changes because a day was small. A whisper after several shown days and then a blank one (`notices.ts`) uses the same voice: the page was blank, the earlier days are still in the notes. A logged meal of any size, including a very small one, counts as showing up.

## When in doubt

If a change would make Morsel look or act worse because the user ate less, more, or "the wrong food", it is wrong. Morsel reacts to what it is shown and how varied it is, not to how much.
