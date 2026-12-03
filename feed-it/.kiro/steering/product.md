---
inclusion: always
---

# Product: Feed It

Feed It is a photo calorie tracker with a spooky stitched-puppet creature named **Morsel** that eats exactly what you log. Kiroween 2026 entry, category **Costume Contest**: a haunting, polished UI where the spooky design serves the function instead of decorating it.

## Core loop

1. Snap or upload a meal photo.
2. `api/analyze.ts` sends a downscaled copy to Azure Foundry `gpt-5-mini` (vision) and returns up to 8 food items with portion, grams, kcal, macros, fibre, food group, a normalized bounding box, and a per-item confidence (shown in the UI as a word and a small bar).
3. The user edits items (rename, change kcal, pick a ×0.5 / ×1.5 / ×2 portion chip, change portion text or group, add, remove) and logs the meal. Edits to model items are remembered on the device and auto-applied next time the model returns the same food, with a "remembered" badge.
4. Morsel eats the actual items: circular crops of the photo, cut by each item's bbox, fly into its mouth with the item names as labels.
5. The Today screen shows the day's total against a soft **daily fuel** target (a guide drawn as a fill bar, never a limit). History shows a 7-day strip and past days.

## Before midnight (the return loop, since 3 December 2026)

Each day ends at local midnight, when Morsel puts it in a jar (`src/lib/feast.ts`, spec `midnight-feast`). Every plate fed seals the jar with wax; a plate left unfed leaves the lid ajar until you feed it, honestly, later. The first open after midnight shows the morning-after reveal once (`settings.lastFeastSeen`), with tonight's craving: a kind of food, never an amount. The Cellar tab (was Days) shows four weeks of jars. An honesty offence turns the lights out on the home screen until the plate is fed.

## The honesty mechanic

Morsel's hunger is driven **only** by honesty signals, never by eating little:

- A photo from the last 36 hours that has not been logged after a 45-minute grace period.
- A logged meal whose typed kcal is below 60% of what the model saw for the items still on the list (each item's `seenKcal`, times the ×0.5 / ×1.5 / ×2 portion the user declared). Removing an item or choosing a smaller portion is honest and never counts. Estimates under 150 kcal are not checked.

Hunger is 0-3. At 1 or more, Morsel nibbles other photos in the Larder (the gallery), never the offending one: thumbnails get bite marks in stages 1-3; stage 3 hides the thumbnail behind crumbs. **Nothing is ever deleted.** Logging the skipped photo or restoring the honest estimate heals the bites, and Morsel spits the bites back out.

Time of day only makes Morsel *peckish* or sleepy (idle animations). Neither causes bites.

## Morsel's looks

Morsel's appearance reflects the nutritional balance of today's log, never calories: sprouts on its head for veg and fruit, a glossy coat for fibre, sturdy horns for protein, a belly pattern for variety of food groups. Traits only add; Morsel's body never gets thinner, smaller, or sadder. Full rules in `creature-rules.md`.

## Non-negotiables

- Photos stay on the device (IndexedDB). Only one downscaled JPEG per analysis leaves the device. No accounts, no server storage.
- No shame, guilt, or restriction framing. No red "over" states. No praise for low intake. See `safety.md` and `tone.md`.
- A gentle care note appears when the logged total is low on 3 of the last 4 finished days (under max(1000, half the Daily fuel) kcal, or nothing logged on or after the earliest log in the last 7 finished days) (today excluded), with links to Beat (UK), NEDA (US), and Find a helpline. Dismissing hides it for 7 days.
- No streaks and no streak shame. The record notes when a plate usually arrives, whether the day had more than one kind of food, and whether the person came back. It is not a score. A small honest day never breaks it and never makes Morsel hungry.
- A setting hides all numbers and shows qualitative fullness instead.
- Demo works with no camera and no network: bundled sample plates with saved analyses, and a "sample day" that fills the log. There is no separate demo mode or demo store.

## Screens

- **Today**: Morsel, mood line, unlogged or under-logged plates it noticed, daily fuel bar, balance meters, today's meals, care note when it applies.
- **Larder**: every photo, by day, with bites if any. The "Feed" button in the tab bar opens a sheet to take a photo, choose one, or pick a sample plate.
- **Review**: the photo, an item list with circular crops, group, per-item confidence and remembered badges, "Feed Morsel" button.
- **Cellar** (`History.tsx`): four shelves of day jars, then past days with meals.
- **Settings**: hide numbers, daily fuel target, calmer motion, care preview, remembered corrections (view only), load a sample day, erase everything.
- **Onboarding**: three intro cards on first run.

## Who judges it

Hackathon judges on a phone or laptop, often with no camera and a flaky network. The first 30 seconds must work with the sample day or a sample plate and show Morsel eating.
