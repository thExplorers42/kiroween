---
inclusion: manual
---

# Verify production

Run with `/verify-production` or `#verify-production`. Uses the Playwright MCP server from `.kiro/settings/mcp.json`.

Target: the production URL of Vercel project `kiroween-feed-it` (ask for it if it is not in the README).

Set the viewport to 390 x 844, then walk:

1. Open `<url>/?demo=1`. The Demo badge shows, Morsel renders, no console errors.
2. Capture → pick the multi-item lunch sample → Review shows labelled bbox overlays, item groups, per-item confidence, editable items → "Feed it" → eat animation plays, live region says Morsel ate N items, today's total updates, Morsel gains balance traits (e.g. sprouts for veg).
3. Capture another sample, rename an item and nudge its kcal by about 10%, feed it. Capture the same sample again: the edited item shows the "remembered" badge.
4. Capture a third sample and leave Review without logging. Tap "Skip ahead 1 hour": that thumbnail has a bite and Morsel looks hungry (wistful, not angry).
5. Tap the bitten thumbnail → "Log it" → feed it → bite heals with the spit-back.
6. Settings → Hide numbers on → Today, Review, and History contain no "kcal" and no gram values; fullness label shows; Morsel's traits still show.
7. Emulate `prefers-reduced-motion: reduce` and repeat step 2: no flying crops, labels fade instead.
8. Network: no request to `/api/analyze` during the sample-only flow; no response or request exposes a key.
9. Layout: no element wider than the viewport; primary buttons and thumbnails at least 44 px.
10. Care note: open the care note preview if present (or seed via devtools) and open the Beat, NEDA, and findahelpline.com links in the browser, confirm each loads an eating-disorder support page, and opens in a new tab.
11. Reset demo.

Screenshot each step. Report pass/fail per step and any bugs, with the selector or copy key involved.
