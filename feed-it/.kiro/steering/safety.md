---
inclusion: always
---

# Safety: disordered-eating safeguards

Calorie trackers can feed restriction. Feed It is designed so the game rewards honesty, never eating less. Every feature, string, color, and animation must hold to these rules. If a request conflicts with them, follow these rules and say why.

## Hard rules

1. **Hunger never comes from low intake.** See `creature-rules.md`. `computeHunger` takes only honesty signals: unlogged photos past the 45-minute grace period, and logged kcal more than 40% under the model's estimate for the same photo. Daily total, meal count, and time since last meal are not inputs. A test must prove a day with zero logged kcal and no photos gives hunger 0.
2. **Peckish is cosmetic.** Time-of-day peckishness changes Morsel's idle animation only. It never produces bites and never shows a prompt to eat.
3. **Nothing is deleted by the game.** Bites are a visual mask. The photo Blob and meal record are untouched. Every bite is reversible by the honest action.
4. **No limit framing.** The daily target is a fuel range (min-max band), shown as a soft band. No red, no "over", no countdown of calories left. Above the range uses the same neutral or warm color as inside it.
5. **No praise for low intake.** No achievement, streak, color, sound, or animation keyed to eating less or staying under.
6. **Care note.** If the logged total is under 1000 kcal on 3 or more of the last 4 logged days (days with at least one meal, today excluded), show a gentle, dismissable note. Morsel stays warm (idle/content), never alarmed. Dismissing hides it for 7 days. Days with no logs are not counted as low days. Resource links, in this order:
   - Beat (UK): https://www.beateatingdisorders.org.uk
   - NEDA (US): https://www.nationaleatingdisorders.org
   - Find A Helpline (international): https://findahelpline.com
   Links must be verified current before each release: open each in a real browser and confirm it still points to eating-disorder support (NEDA returns 403 to plain curl because of bot protection, so a curl check is not enough); the `verify-production` steering walk checks this. If a service changes or closes, replace it rather than leave a dead link. Links live in one constant (`CARE_LINKS` in `src/lib/care.ts`), not scattered in components.
7. **Hide numbers.** A setting hides every kcal and macro value app-wide, including Review, History, and the fuel range, and shows qualitative fullness ("just starting", "snacky", "getting there", "well fed", "feasted") instead.
8. **Appearance is balance, not body.** Morsel's looks come from food groups, fibre, and protein of today's log (`balance.ts`), never from kcal, and its body size and shape never change. No streak shame.
9. **No body data.** No weight, BMI, body measurements, or before/after photos. No goals framed as weight loss.
10. **Editing down is allowed.** Users can always edit an item down; the model can be wrong. The >40% signal only makes Morsel curious, and copy offers the original estimate back without accusation.
11. **No compensation suggestions.** No exercise offsets, no "make up for it tomorrow".

## Review checklist

- Can any code path raise hunger because the user ate little? Must be no.
- Does any UI turn red or show a warning state based on a total? Must be no.
- Is the care note reachable, dismissable, and free of alarm? Must be yes.
- With hide-numbers on, does any kcal value still render? Must be no.
- Can any input make Morsel look thinner, smaller, sicker, or sadder? Must be no.
- Are the care links current and reachable? Must be yes.
