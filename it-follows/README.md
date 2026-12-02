# It Follows

**Something walks every route you've ever walked. Slowly. It never stops. Your steps are your lead.**

Live: **https://kiroween-it-follows.vercel.app** (opens on a sample week in Edinburgh, no sign-up, works on a laptop)

![It Follows on a phone](docs/screens/today.png)

## What it is

A walking tracker for people who keep quitting step apps. You record your walks. Something starts at the first step of your first walk and walks the same streets, in the same order, at 3.5 km a day, forever, even while the app is closed. Your lead is the part of your own history it has not reached yet:

> It is 1.8 km behind you, on Rose Street, on the walk you took on Tuesday. If you rest, it reaches you Thursday evening.

Walk and the gap grows. Rest and it closes in. Streaks fail because missing a day costs nothing; here a rest day has a visible price on a real map, and one walk wins it back.

## Who it is for

Desk workers, students and anyone coming back to walking after injury or burnout, who need a reason to go out for 20 minutes, not a training plan. Horror fans get a step app they want to open. Calm mode keeps the chase and drops the horror for people who want the motivation without the dread.

## How it works

- **Recording**: the Geolocation API records the route (accuracy and jitter filters, screen wake lock). Steps come from the motion sensor where the browser allows it, with a stride estimate as fallback. Steps can also be logged by hand.
- **The follower**: a pure, deterministic simulation from timestamps (`src/lib/follower.ts`). It never walks faster than its pace, never passes you, and gives the same answer whenever you ask. 10 fast-check properties hold it to that.
- **Caught is not a punishment**: nothing is lost. Walk 1 km in one go and it loses your trail for 12 hours.
- **Rest days you can bank**: a day at 1.5 times your goal banks one (up to 3). Spending one makes it wait 24 hours.
- **The map is the haunting**: your routes in white, the stretch it has walked in red, a pulsing marker where it is now. The street name comes from map tiles already on the device.
- **Glimpses**: now and then, a found-footage frame from the street it is on.
- **Weekly tape**: the whole week replayed on your streets, with your lead charted underneath.
- **Private**: no account, no server, no analytics. Walks live in your browser's storage. Export and delete are in Settings. Installable as an app (PWA).

## Run locally

```
npm install
npm run dev      # http://localhost:5173
npm test         # vitest: example and property tests for the follower
npm run build
```

Node 20 or newer. No API keys. Map tiles come from [OpenFreeMap](https://openfreemap.org), map data © OpenStreetMap contributors.

## Built with Kiro

The `.kiro/` folder holds the steering, four feature specs plus later ones, agent hooks, a custom agent, skills and MCP config used to build this. A small Kiro power for adding a follower to any tracker is in `powers/follower/`. The full account, with commands and what Kiro did and did not do, is in [KIRO.md](KIRO.md).

## Repo map

```
src/lib/        follower engine, stats, steps, storage, demo seed (pure, tested)
src/components/ map, lead card, heartbeat, recording, caught, glimpse, tape, walks, settings
.kiro/          steering, specs, hooks, agent, skills, MCP
powers/follower Kiro power: add a follower to another app
kiro-log/       raw Kiro CLI transcripts
```

MIT licensed. The name is a common phrase; the look and everything in it are original.
