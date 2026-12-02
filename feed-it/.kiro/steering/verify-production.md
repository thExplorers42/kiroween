---
inclusion: manual
---

# Verify production

Run with `/verify-production` or `#verify-production`. Uses the Playwright MCP server from `.kiro/settings/mcp.json`.

Target: the production URL of Vercel project `kiroween-feed-it` (ask for it if it is not in the README).

Set the viewport to 390 x 844, then walk:

1. Open the URL with empty site data. Onboarding shows three cards; Morsel renders, no console errors. Choose "Show me with a sample day" (or "Skip to a sample day"). Today shows a hungry Morsel and one plate listed under "It noticed a plate" (the sample day includes one photographed, unlogged plate).
2. Tap "Feed" in the tab bar → pick the multi-item lunch sample → Review shows a circular crop, name, group, per-item confidence and the ×0.5 / As seen / ×1.5 / ×2 chips for each item → "Feed Morsel" → the eat animation plays, today's meal appears, and Morsel gains balance traits (e.g. sprouts for veg).
3. Open another sample, rename an item and change its kcal by about 10%, feed it. Open the same sample again: the edited item shows the "Remembered" badge. Settings lists it under "Remembered corrections".
4. Honesty check: open a sample, pick ×0.5 on an item and remove another, feed it: Morsel does not get hungrier. Open a sample and type a kcal far below the estimate (under 60% of what was seen): the "Use Morsel's estimate" hint appears; log it anyway and confirm the plate shows under "It noticed" as under-logged.
5. Open a sample and leave Review without logging. The photo is unlogged, so after the 45-minute grace period Morsel gets hungry and bites other photos in the Larder. The grace period cannot be skipped in the UI, so use the sample day's unlogged plate for the bite check: Larder shows bitten thumbnails and a "Morsel is chewing" card, with the offending photo tagged "Unfed" and not bitten.
6. Tap the offending photo → Review → "Feed Morsel": bites heal, Morsel spits, the toast "Morsel spat your photos back out." shows.
7. Settings → Hide numbers on → Today, Review, and History contain no "kcal" and no macro values; fullness words show; Morsel's traits still show. Known gap: model portion text such as "~300 g" still appears in Review.
8. Turn on "Calmer motion" (and separately emulate `prefers-reduced-motion: reduce`) and repeat the eat animation: crops fade straight to the mouth instead of arcing.
9. Network: no request to `/api/analyze` during the sample-only flow; no response or request exposes a key. With a real photo, a failure must show editable placeholders, not an error page.
10. Layout: no element wider than the viewport; primary buttons and thumbnails at least 44 px.
11. Care note: Settings → "Preview the check-in", then open the Beat, NEDA and Find a helpline links in a real browser, confirm each loads an eating-disorder support page, and opens in a new tab. Compare with `CARE_LINKS` in `src/lib/care.ts`.
12. Settings → "Erase everything" and confirm the log is empty.

Screenshot each step. Report pass/fail per step and any bugs, with the selector or copy key involved.
