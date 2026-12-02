---
inclusion: always
---

# Creature rules: what drives Morsel

Morsel has two independent channels. Keep them separate in code, copy, and art.

## 1. Mood and hunger: honesty and consistency only

Inputs (all in `src/lib/hunger.ts`):

- Photos taken vs meals logged: a photo from today with no meal after the 45-minute grace period.
- Plausible portions: a logged meal more than 40% under the model's own estimate for the same photo.
- Unlogged photographed meals, nothing else.

Never inputs to hunger level or bites: total kcal, meal count, fuel range, time since last meal, weight, or anything that gets "better" when the user eats less. Eating little with honest logs keeps Morsel calm and fed. A logging gap (a long time since the last logged meal during waking hours) may make Morsel *peckish*, and the time of day may make it sleepy. Both are idle animation only: they never raise the hunger level and never bite. `moodFor` in `hunger.ts` may read the time since the last meal for this mood alone; the level and bites never do.

## 2. Appearance: nutritional balance of today's log

Inputs (all in `src/lib/balance.ts`): the `group`, `fibre`, and `protein_g` of today's logged items. Never kcal.

| Trait | Driven by | Levels |
|---|---|---|
| Sprouts on its head | veg + fruit items | 0 / 1-2 items / 3+ items |
| Glossy coat | fibre grams | < 10 / 10-24 / 25+ |
| Sturdy horns | protein grams | < 25 / 25-49 / 50+ |
| Belly pattern | distinct core groups (veg, fruit, protein, grain, dairy) | 0-1 / 2-3 / 4-5 |

Rules:

- Traits only **add** flourishes to a complete, cute base Morsel. The base form is never sickly, thin, faded, or sad.
- Morsel's body size and shape never change with calories or anything else. No "fat", "thin", "bloated", or "stuffed-looking" art.
- Treats, fats, and drinks never remove a trait. Adding any item never lowers a trait (monotone).
- Appearance resets each local day; yesterday's look is not "lost", it's just yesterday's.
- Appearance works the same with numbers hidden.

## No streak shame

- No streak counters that break, no "you lost your streak", no wilting or death states for missing days.
- A missed day leaves Morsel as it was: content, a bit sleepy. Coming back is greeted warmly.
- Past bites belong to their day and do not carry over.

## When in doubt

If a change would make Morsel look or act worse because the user ate less, more, or "the wrong food", it is wrong. Morsel reacts to what it is shown and how varied it is, not to how much.
