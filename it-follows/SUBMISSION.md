# It Follows: Devpost draft

**Tagline:** Something walks every route you've ever walked. Slowly. It never stops. Your steps are your lead.

**Category:** Costume Contest

**Live app:** https://kiroween-it-follows.vercel.app
**Repo:** https://github.com/saurabh4269/it-follows

## Inspiration

Most of us have quit a step app. The streak breaks, the app says "you got this!", and missing a day costs nothing, so we miss another. Loss aversion is stronger than reward: people protect what they already have. We wanted a walking app where a rest day has a visible price, on your own streets, and one walk wins it back.

## What it does

You record your walks. When you finish the first one, something starts walking it too. It follows every route you have walked, in the same order, at 3.5 km a day, forever. It walks while the app is closed. Your lead is the part of your own path history it has not reached yet, and the app says it in your terms:

> It is 1.8 km behind you, on Rose Street, on the walk you took on Tuesday. If you rest, it reaches you Thursday evening.

- **Today**: the lead in km, where it is, when it arrives if you rest, a heartbeat meter that speeds up as it gets closer, and how much walking today buys a safe day.
- **The map is the haunting**: your routes in white, the stretch it has already walked in red, a pulsing marker on the street where it is now.
- **Recording**: GPS route with accuracy and jitter filters, steps from the motion sensor with a stride estimate as fallback, screen wake lock. Steps can be logged by hand, and past walks can be imported from GPX files.
- **Caught**: it stands where you stopped. Nothing is lost, your walks and streak stay. Walk 1 km in one go and it loses your trail for 12 hours.
- **Banked rest days**: a day at 1.5 times your goal banks one. Spend it and it waits 24 hours.
- **Glimpses**: now and then, a found-footage frame from the street it is on. You never see it clearly.
- **Weekly tape**: the week replayed on your streets, your lead charted underneath, the closest call named.
- **Calm mode**: the same chase with plain words, soft colours, no sound and no footage.
- **Private**: no account, no server, no analytics. Walks stay in the browser. Street names come from map tiles already on the device, not a geocoding service.
- **Demo**: the link opens on a real week of walks in Edinburgh, with buttons to skip time and play a simulated walk, so it works on a laptop with no GPS.

## How we built it

React 19, TypeScript and Vite, MapLibre GL on OpenFreeMap vector tiles with a custom night palette, deployed on Vercel as a static PWA. The follower is a pure function of your walks, your stalls, its pace and the clock (`src/lib/follower.ts`): an event simulation over walk ends and stall boundaries, clamped so it can never pass you. Because it is computed from timestamps, it is right after the app has been closed for a week and identical on every device. Ten fast-check properties hold it to its rules: it never passes you, lead is never negative, distance is monotone in time, it never moves faster than its pace, stalls freeze it, and the answer does not depend on when you ask. The demo routes are real foot routes in Edinburgh, routed once with OSRM and committed as data.

## How we used Kiro

Kiro was part of the build, not a badge. Details and transcripts are in KIRO.md and `kiro-log/`.

- **Steering**: product, tech and structure files, plus always-on privacy rules, a file-matched design and tone guide for `.tsx` and `.css`, a file-matched map style guide, and a manual demo-routes reference.
- **Specs**: five feature specs (follower engine, walk recording, demo and haunting, weekly tape, GPX import). Kiro CLI in spec mode wrote the GPX import spec from a one-paragraph brief, phase by phase: 15 EARS requirements, a design with a sequence diagram and 13 correctness properties, and the task list.
- **Task execution**: Kiro CLI implemented the follower property tests, the rest-day stall helper and the whole GPX import feature from the task lists.
- **Hooks**: run the follower property tests when the engine changes, run the suite after every spec task, lint UI copy against the tone guide, block any code that would send location off the device, and keep design and tasks in sync when requirements change.
- **Custom agent**: `it-follows`, with the steering, specs and skills loaded as resources, scoped write paths and shell permissions.
- **Skills**: `chase-qa` walks the live app at phone width like a judge; `new-demo-city` regenerates the demo week for another city.
- **MCP**: Playwright, used for browser QA.
- **Power**: we wrote `follower`, a Kiro power that adds this chase mechanic to any route or step tracker.

## Challenges we ran into

- Making the lead feel personal. A number in km did nothing; "on Rose Street, on the walk you took on Tuesday" did. Getting the street without a geocoding service meant reading names out of the vector tiles the map already downloads.
- Keeping it motivating, not stressful. The caught state had to be dramatic and cost nothing. Calm mode had to keep the mechanic intact.
- Determinism. An early version moved the follower per frame. Rebuilding it as a pure event simulation from timestamps made it testable, and the property tests found the edge cases.
- MapLibre's worker file is not emitted by the bundler by default, which left production maps blank in one build. Pointing `setWorkerUrl` at the emitted asset fixed it.

## Accomplishments that we're proud of

- The map is the horror. Your own streets and your own last week, with something on them.
- The follower is ten lines of rules and holds up under thousands of random histories.
- It works offline, installs as an app, and never sends a location anywhere.

## What we learned

Loss aversion only works if the loss is concrete and recoverable. A place and a time beat a number. Spec-first with property tests made the core logic the most reliable part of the app.

## What's next

- Native wrappers for background GPS and real step counts from HealthKit and Health Connect.
- Optional encrypted sync between your own devices.
- Shared chases: two friends' followers walking each other's routes.
- A gentler "companion" pace for rehab walking, set with a physiotherapist.

## Built with

Kiro, Kiro CLI, React, TypeScript, Vite, MapLibre GL, OpenFreeMap, OpenStreetMap, OSRM, Vitest, fast-check, happy-dom, Playwright, Vercel

## Bonus prize checklist

- [ ] **Best Startup Project**: team to add the startup website and LinkedIn here.
- [ ] **Best Student Project**: only if every team member is a student. Leave unticked otherwise.
- [ ] **Bonus Blog**: draft in `BLOG_DRAFT.md`; the team edits and publishes it, then adds the link here.
- [ ] **Social Blitz**: post starting with #KiroweenHackathon26 (two entries only); add the link here.
- [x] **Best Demo**: automatic; the video is planned in `VIDEO_SCRIPT.md`.
- Not entered: Ghost of Kiroween Past, Kiro Crew.
