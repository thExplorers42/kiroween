---
name: chase-qa
description: Walk the It Follows core flow in a real browser at phone width and desktop, and report what is broken. Use before a deploy, after UI changes, or when asked to QA, smoke test or verify the live app.
---

# Chase QA

Walk the app the way a judge does in their first two minutes. Use the Playwright MCP server from `.kiro/settings/mcp.json`. Target `$ARGUMENTS` if given, else `https://kiroween-it-follows.vercel.app`.

## Steps

1. Open the URL at 390 x 844. The intro must say "Something walks every route you've ever walked." Click "See a week in Edinburgh".
2. Wait 4 s for tiles. Check the lead card:
   - a distance in km over "Your lead",
   - a sentence naming a street and a day ("on Leith Walk, on the walk you took yesterday evening"); a missing street is a bug in `src/lib/streets.ts`,
   - "If you rest, it reaches you ..." with a weekday or "tomorrow",
   - the heartbeat canvas is drawing (take two screenshots 1 s apart; they must differ unless reduced motion is on).
3. Map: white routes, a red stretch that It has walked, a white stretch that is your lead, a pulsing red marker and an amber marker. A blank map is a bug (check `.map` has a non-zero height).
4. Click "Skip a day" until the caught dialog opens (at most 4 times). It must say "It is standing where you stopped." and offer "Walk 1 km now". Press Escape: it closes. Reopen with one more skip if needed, then click "Walk 1 km now".
5. The simulated walk must show "SIMULATED WALK · BLACKFORD HILL", a running clock, distance and steps rising, and a "Lose it" bar. After 15 s click "Finish walk". A toast must say "You lost it" or "Saved".
6. Open "Watch this week's tape". It must play for about 22 s and end with four stats. Close it.
7. Walks tab: week chart with a hatched rest day, the trail list, "Log steps by hand" adds an entry.
8. Settings: turn on Calm mode. Red turns violet-grey, "It is here" copy becomes neutral, glimpses stop. Turn it off.
9. Repeat steps 1 to 3 at 1440 x 900: panel on the left, map fills the rest.
10. Collect console errors. Ignore the MapLibre "wood-pattern" image warning from the base style.

## Report

A short list: step, what you saw, pass or fail, screenshot name. For each failure name the file most likely at fault. Do not fix anything unless asked.
