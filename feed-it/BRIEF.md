# Feed It: product brief

## One-sentence pitch
**It eats exactly what you log. Feed it before midnight.**
A photo calorie tracker haunted by Morsel, a stitched felt creature that eats your photos when you skip a plate and jars your day at midnight.

## Revision, 3 December 2026 (evening)
The owner's verdict on the bright build: no Halloween touch, too cute, boring, no reason to come back. Changed: the look (a candlelit cellar), the creature (a stitched puppet with a pumpkin stem and glowing eyes when hungry), the hungry state (lights out on the home screen), and the return loop (every day goes in a jar at midnight; the morning-after reveal shows it once with tonight's craving; the Cellar keeps four weeks of jars). Kept: the camera-first logging flow, review, feeding, the clothesline, all safety rules. References: Gremlins (the midnight rule), Little Shop of Horrors (feed me), hungry-ghost offerings, Tamagotchi (the morning check-in).

## Audience
People who have tried calorie or food tracking (MyFitnessPal, Cronometer, a notes app) and quietly stopped: gym-goers, people managing a health condition with a dietitian, anyone curious what they actually eat. Secondary: people who want to eat more balanced meals without counting obsessively (they can hide numbers entirely).

## Problem
Food tracking rarely fails because the maths is hard. It fails because people stop logging honestly, or stop logging at all. They skip the messy dinner, shave the portion, forget the snack. Every existing app treats the log as a spreadsheet, and a spreadsheet doesn't notice when you lie to it.

## The core loop
1. **Snap** a meal (or pick a sample). One photo.
2. **Review**: the vision model lists each item with a portion, calories, macros and a confidence score. Edit anything; your corrections are remembered next time.
3. **Feed**: Morsel eats the actual items (circles cut from your photo fly into its mouth). Its look reflects the balance of what you've eaten today: sprouts for veg, a glossy coat for fibre, sturdy horns for protein, a patterned belly for variety.
4. **Honesty**: photos you took but didn't log, or portions shaved far below what the model saw, make Morsel hungry. It creeps into your photo gallery and nibbles thumbnails. Log the missing meal honestly and it spits them back out. Nothing is ever deleted.

Morsel never cares how *much* you ate. Eating less never makes it hungry; only hiding food does.

## Safety is a feature
- Hunger depends on honesty, never on intake. No streaks, no "you failed", no red over-target states, no praise for eating very little.
- Hide all numbers: Morsel shows fullness and balance in words instead.
- If logged intake is very low for several days, a gentle check-in with Beat (UK), NEDA (US) and findahelpline.com. Dismissable, never repeated nag.
- Photos stay on the device (IndexedDB). Only one downscaled image leaves it, for the analysis, and isn't stored.

## The 3-minute demo story
- 0:00–0:15. Open the app: Morsel is sulking, two gallery thumbnails already have bite marks. Caption: "It eats exactly what you log. Lie to it, and it gets hungry."
- 0:15–0:50. Snap dinner (sample photo). Items appear with portions, confidence and macros in ~8 s. Edit one portion. Tap **Feed Morsel**: the spaghetti, salad and wine fly into its mouth.
- 0:50–1:30. The honesty moment: last night’s spaghetti dinner, photographed and never logged. Morsel is hungry; open the gallery, thumbnails are chewed, one eaten to crumbs. Log the dinner honestly → Morsel spits the photos back out, bite marks heal.
- 1:30–2:00. Try to shave a portion to 30% of the estimate. Morsel notices, kindly ("It saw more on that plate"). Restore → content.
- 2:00–2:30. Balance: Morsel grows sprouts after the salad; Settings → hide numbers, the whole app switches to words. Show the care check-in and why it exists.
- 2:30–3:00. Kiro: the steering file of creature rules, the honesty spec, the hook that runs honesty-scoring tests on save. Close on Morsel, content.

## What judges remember
A tracker that notices when you lie to it, and a creature that chews your photos until you tell the truth, built so it can never become a diet-shaming tool.
