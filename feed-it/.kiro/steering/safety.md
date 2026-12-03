---
inclusion: always
---

# Safety: disordered-eating safeguards

Calorie trackers can feed restriction. Feed It is designed so the game rewards honesty, never eating less. Every feature, string, color, and animation must hold to these rules. If a request conflicts with them, follow these rules and say why.

## Hard rules

1. **Hunger never comes from low intake.** See `creature-rules.md`. `computeHunger(photos, meals, now)` takes only honesty signals: unlogged photos past the 45-minute grace period (last 36 hours only), and meals whose typed kcal is below 60% of `meal.estimateKcal`. Daily total, meal count, and time since last meal are not inputs to the level or the bites. A test proves a day with zero logged kcal and no photos gives hunger 0 (`hunger.test.ts`).
2. **Peckish is cosmetic.** Peckish (a logging gap) and sleepy (late night) change Morsel's idle animation only. They are produced by `moodFor` at level 0, never produce bites, and never show a prompt to eat.
3. **Nothing is deleted by the game.** Bites are a visual mask, derived on every recompute and never stored. The photo Blob and meal record are untouched. Every bite is reversible by the honest action.
4. **No limit framing.** The daily target (`settings.targetKcal`, default 2000, adjustable 1200-5000, labelled "Daily fuel" and shown as "~2,000 kcal") is a soft guide drawn as a fill bar. There is no min-max band yet. No red, no "over", no countdown of calories left. A total above the target uses the same fill as one below it, and the fill is capped at 100%.
5. **No praise for low intake.** No achievement, streak, color, sound, or animation keyed to eating less or staying under. The record and the whispers are about showing a plate. A small honest log counts as showing up. Neither the note nor a notification may fire because a day was small, and neither may praise it.
6. **Care note.** `shouldShowCare` shows a gentle, dismissable note when at least 3 of the last 4 finished days (today excluded) are low. A finished day with a log is low when its total is under `max(1000, 0.5 * Daily fuel)` kcal (a total equal to the threshold is not low). A finished day with no log is low too, but only on or after the earliest logged day within the last 7 finished days, so stopping logging is noticed and a break before coming back is not counted. With no log in those 7 days, no day counts. Dismissing sets `careDismissedUntil` to today + 6 days, so the note stays hidden for 7 days including today. The care state is never an input to hunger. Settings has a "Preview the check-in" button; the links are not listed in Settings outside that preview. Resource links, in this order, as defined in `CARE_LINKS` (`src/lib/care.ts`), the only place they live:
   - Beat (UK): https://www.beateatingdisorders.org.uk/get-information-and-support/get-help-for-myself/i-need-support-now/helplines/
   - NEDA (US): https://www.nationaleatingdisorders.org/get-help/
   - Find a helpline (anywhere): https://findahelpline.com/topics/eating-body-image

   Links must be verified current before each release: open each in a real browser and confirm it still points to eating-disorder support (NEDA returns 403 to plain curl because of bot protection, so a curl check is not enough); the `verify-production` steering walk checks this. If a service changes or closes, replace it rather than leave a dead link.
7. **Hide numbers.** A setting hides kcal and macro values on Today, Review, History, the daily target input and the remembered-corrections list, and shows words instead. `fullnessWord` gives "Empty belly", "A first nibble", "Getting there", "Well fed", "Full and cosy", "Feasted" for a day; `portionWord` gives "a small bite", "a snack-sized plate", "a proper meal", "a feast" for a meal or item. Known gap: portion text that the model writes, such as "1 bowl, ~300 g", is shown as is with numbers hidden.
8. **Appearance is mood, never body.** Morsel's pose shows its mood (content, waiting, chewing, dozing, wondering, nibbling a photo). Its body size and shape never change, and no pose depends on kcal. Balance (`balance.ts`: plants, protein, fibre, variety) is shown as plain meters. No streak shame.
9. **No body data.** No weight, BMI, body measurements, or before/after photos. No goals framed as weight loss.
10. **Editing down is allowed.** Users can always edit an item down; the model can be wrong. Removing an item and choosing a smaller portion chip (×0.5) are honest declarations that lower the estimate and never count as under-logging. Only kcal typed below 60% of `seenKcal` makes Morsel curious, and the Review hint offers the original estimate back ("Use Morsel's estimate") without accusation.
11. **No compensation suggestions.** No exercise offsets, no "make up for it tomorrow".

## Review checklist

- Can any code path raise hunger because the user ate little? Must be no.
- Does removing an item or picking a smaller portion chip ever count as under-logging? Must be no.
- Does any UI turn red or show a warning state based on a total? Must be no.
- Is the care note reachable, dismissable, and free of alarm? Must be yes.
- With hide-numbers on, does any kcal value still render? Must be no (known gap: model portion text with grams).
- Can any input make Morsel look thinner, smaller, sicker, or sadder? Must be no.
- Are the care links current and reachable? Must be yes.
