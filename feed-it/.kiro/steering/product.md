---
inclusion: always
---

# Product: Feed It

Feed It is a photo calorie tracker with a creepy-cute creature named **Morsel** that eats exactly what you log. Kiroween 2026 entry, category **Costume Contest**: a haunting, polished UI where the spooky design serves the function instead of decorating it.

## Core loop

1. Snap or upload a meal photo.
2. `api/analyze.ts` sends a downscaled copy to Azure Foundry `gpt-5-mini` (vision) and returns food items with portion, kcal, macros, fibre, food group, a normalized bounding box, and a per-item confidence (shown in the UI).
3. The user edits items (rename, change portion or kcal, add, remove) and logs the meal. Edits to model items are remembered on the device and auto-applied next time the model returns the same food, with a "remembered" badge.
4. Morsel eats the actual items: circular crops of the photo, cut by each item's bbox, fly into its mouth with the item names as morsels.
5. The Today screen shows the day's total against a **fuel range** (a target band, never a limit). History shows past days.

## The honesty mechanic

Morsel's hunger is driven **only** by honesty signals, never by eating little:

- A photo taken today that has not been logged after a 45-minute grace period.
- A logged meal whose kcal was edited more than 40% below the model's own estimate for the same photo.

Hunger is 0-3. At 1 or more, Morsel nibbles the photo gallery: thumbnails get bite marks in stages 1-3; stage 3 hides the thumbnail behind crumbs. **Nothing is ever deleted.** Logging the skipped photo or restoring the honest estimate heals the bites, and Morsel spits the bite back out.

Time of day only makes Morsel *peckish* (an idle animation). Peckish never causes bites.

## Morsel's looks

Morsel's appearance reflects the nutritional balance of today's log, never calories: sprouts on its head for veg and fruit, a glossy coat for fibre, sturdy horns for protein, a belly pattern for variety of food groups. Traits only add; Morsel's body never gets thinner, smaller, or sadder. Full rules in `creature-rules.md`.

## Non-negotiables

- Photos stay on the device (IndexedDB). Only one downscaled JPEG per analysis leaves the device. No accounts, no server storage.
- No shame, guilt, or restriction framing. No red "over" states. No praise for low intake. See `safety.md` and `tone.md`.
- A gentle care note appears when the logged total is under ~1000 kcal on 3 of the last 4 logged days, with links to Beat (UK), NEDA (US), and findahelpline.com.
- No streaks and no streak shame.
- A setting hides all numbers and shows qualitative fullness instead.
- Demo mode works with no camera and no network, using bundled sample meals with cached analyses.

## Screens

- **Today**: Morsel, today's meals, fuel range, gallery of today's photos (with bites if any), capture button.
- **Capture**: camera or file input, or pick a demo sample.
- **Review**: the photo with item boxes, editable item list with group, per-item confidence, and remembered badges, "Feed it" button.
- **History**: past days, totals, meal thumbnails.
- **Settings**: fuel range, hide numbers, demo mode, remembered corrections (view, forget), clear data.

## Who judges it

Hackathon judges on a phone or laptop, often with no camera and a flaky network. The first 30 seconds must work in demo mode and show Morsel eating.
