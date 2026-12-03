# It Follows

**Something walks every route you've ever walked. Slowly. It never stops. Your steps are your lead.**

Live: **https://kiroween-it-follows.vercel.app** (opens straight on tracking, on your own streets; no sign-up. No GPS on a laptop? "Or see a sample week" plays one.)
Code: https://github.com/thExplorers42/it-follows

<p>
<img src="docs/screens/first.png" width="24%" alt="First run: Stay ahead of it. One Walk button over a dark map of your own area">
<img src="docs/screens/today.png" width="24%" alt="The lead: 636 m ahead of it, the trail ribbon of walks It has covered and the walk It is on">
<img src="docs/screens/near.png" width="24%" alt="Dusk alert: Something was on Dublin Street, 290 m from where you stopped">
<img src="docs/screens/caught.png" width="24%" alt="Caught: It caught you on St Andrew Square. Walk 1 km to escape">
</p>

## What it is

A walking tracker for people who keep quitting step apps. You record your walks. Something starts at the first step of your first walk and walks the same streets, in the same order, at 3.5 km a day, forever, even while the app is closed. Your lead is the part of your own history it has not reached yet:

> **580 m ahead of it.** It is on Rose Street, on your walk from this morning. It reaches you this evening if you rest.

Walk and the gap grows. Rest and it closes in. Streaks fail because missing a day costs nothing; here a rest day has a visible price on a real map, and one walk wins it back.

## Who it is for

Desk workers, students and anyone coming back to walking after injury or burnout, who need a reason to go out for 20 minutes, not a training plan. Horror fans get a step app they want to open. The Calm setting keeps the chase and drops the dread.

## How it works

- **Recording**: the Geolocation API records the route (accuracy and jitter filters, screen wake lock). Steps come from the motion sensor where the browser allows it, with a stride estimate as fallback. Steps can also be logged by hand.
- **The follower**: a pure, deterministic simulation from timestamps (`src/lib/follower.ts`). It never walks faster than its pace, never passes you, and gives the same answer whenever you ask. 10 fast-check properties hold it to that.
- **Caught is not a punishment**: nothing is lost. Walk 1 km in one go and it loses your trail for 12 hours.
- **Rest days you can bank**: a day at 1.5 times your goal banks one (up to 3). Spending one makes it wait 24 hours.
- **The trail ribbon**: under the lead, your walks as rows, oldest first: the walks It has already covered folded into one, the walk It is on with a black blot moving along it, and your latest walk ending in a lime dot (you). The map below shows the same: your routes in white, It as a dark smudge. The street name comes from map tiles already on the device.
- **Dusk alert**: once an evening (worked out from real sunset where you are), if It is close: "Something was on {your street}".
- **Glimpses**: now and then, a camera frame from the street It is on. The street is empty. The camera logged motion seconds ago.
- **Escalation**: as It closes in, the edge of the map goes dark on the side It is coming from. Settings has a Haunt control: Full, Calm (no sound or footage, softer words) or Off (no motion).
- **Weekly tape**: the whole week replayed on your streets, with your lead charted underneath.
- **Private**: no account, no server, no analytics. Walks live in your browser's storage. Export and delete are in Settings. Installable as an app (PWA).

## Design: trail ribbon

Warm near-black, one lime for you, one orange for alarm, and the lead number set huge. The question the app answers is "how far ahead am I", so that number is the hero and everything under it explains it: which of your walks It is on, how far along, and when it reaches you if you rest. Each walk has a small glyph drawn from its real route. The look came from the Round 2 design pass (`design/round2/`, mockups B-*); the glyph and ribbon layout code was written by Kiro (`design/round2/trail.js`, `src/lib/ribbon.ts`).

## Limits, honestly

- It is a web app. Phones pause browser GPS when the screen locks, so a walk records only while the app is open (it keeps the screen awake). GPX import covers walks recorded elsewhere. Native wrappers with background location and HealthKit or Health Connect steps are the next step.
- Step counts come from the motion sensor where the browser allows it, otherwise from distance and your stride.
- It walks 3.5 km a day by default; you can change the pace in Settings. The demo week runs at 4.2 km a day so the chase is visible in a short demo.
- Data lives in this browser's storage. Download a backup in Settings to move it.

## Run locally

```
npm install
npm run dev      # http://localhost:5173
npm test         # vitest: example and property tests for the follower
npm run build
```

Node 20 or newer. No API keys. Map tiles come from [OpenFreeMap](https://openfreemap.org), map data © OpenStreetMap contributors.

## Built with Kiro

The `.kiro/` folder holds what built this: steering (four inclusion modes, including a file-matched design system), six feature specs (two written by Kiro in spec mode), seven agent hooks, a custom agent, eight skills and MCP config. Kiro CLI implemented GPX import, the effects tiers and the follower property tests from their specs. A small Kiro power for adding a follower to any tracker is in `powers/follower/`. The full account, with commands and what Kiro did and did not do, is in [KIRO.md](KIRO.md).

## Repo map

```
src/lib/        follower engine, stats, steps, storage, demo seed (pure, tested)
src/components/ map, lead and trail ribbon, recording, caught, glimpse, tape, walks, settings, GPX import
docs/           look target (the design frames we built to) and screenshots
.kiro/          steering, specs, hooks, agent, skills, MCP
powers/follower Kiro power: add a follower to another app
kiro-log/       raw Kiro CLI transcripts
```

MIT licensed. The name is a common phrase; the look and everything in it are original.
