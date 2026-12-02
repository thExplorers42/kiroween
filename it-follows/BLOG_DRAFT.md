# Draft: building a step tracker that walks behind you, with Kiro

*Draft for the Kiroween 2026 Bonus Blog prize. The team will rewrite it in their own voice before publishing. Written as part of the Kiroween 2026 hackathon.*

---

## Title options

- Something walks every route I've ever walked
- I built a step tracker with a follower in it, and Kiro wrote half the specs
- Loss aversion, sodium lamps and EARS requirements

## The problem

I have quit every step app I have installed. The pattern is always the same: I miss a day, the streak resets, the app sends a cheerful notification, and nothing has actually been lost, so I miss another day.

Loss aversion is stronger than reward. People protect what they already have. So for Kiroween 2026 we built It Follows: a walking tracker where something starts at the first step of your first walk and walks every route you have recorded, in the same order, at 3.5 km a day. It keeps walking while the app is closed. Your lead is the part of your own path history it has not reached yet, and the app tells you in your own terms: "1.8 km behind you. It is on Rose Street, on the walk you took on Tuesday. If you rest, It reaches you Thursday evening."

Live: https://kiroween-it-follows.vercel.app (opens on a sample week in Edinburgh)
Code: https://github.com/thExplorers42/it-follows

**Screenshot 1:** the Today screen (`docs/screens/today.png`).

## The core is ten rules and a lot of tests

The follower had to be a pure function of your walks and the clock. If it were simulated frame by frame, it would be wrong after the app had been closed for a week, and different on every device. So it is an event simulation: between walk ends and pause boundaries it moves at a constant pace, it is clamped so it can never pass you, and a pause freezes it.

We wrote the rules as a Kiro spec first (`.kiro/specs/follower-engine/`). The design phase turned the EARS requirements into correctness properties, and Kiro CLI turned those into fast-check property tests:

> P1. It never passes you: `itDist <= completed distance` for any history and any time.
> P3. Its distance never decreases as time moves forward.
> P5. The same walks, in any order, queried at any time, give the same answer.
> P6. A pause never moves It.

The command was one line: `kiro-cli chat --no-interactive --trust-all-tools --agent it-follows "Execute tasks 8, 9.2 and 10 of .kiro/specs/follower-engine/tasks.md ..."`. It wrote ten properties, ran them 200 times each and reported that none failed. That is why we trust the part of the app everything else depends on.

**Screenshot 2:** `follower.property.test.ts` and the green vitest run.

## Spec mode wrote a feature we would have skipped

GPX import (bring your past walks from Strava or Garmin) was a "nice to have". We gave Kiro's spec mode one paragraph: on device only, walks not runs, dedupe against existing walks, show what the import does to your lead before you confirm.

It came back with 15 requirements and a list of decisions it had made, so we could approve them before any code existed: timestamps without a time zone are read as UTC, tracks that end in the future are skipped, imports never create a pause. The design added a mermaid sequence diagram and 13 correctness properties, including a GPX writer so it could round-trip test its own parser. Then it implemented every task in about eight minutes and checked the flow at phone width through the Playwright MCP server. In that check, the import put It on the user's last step and the caught screen opened. That is the correct behaviour, and we had not thought of it.

**Screenshot 3:** the GPX preview with "lead before and after".

## Hooks that caught things

We wrote seven hooks in the current v1 format. Three did visible work:

- **Privacy guard** (`PostFileSave` on `src/**`): the app promises that your location never leaves the device. This hook scans every saved file for fetches, beacons or analytics that could break that promise, whichever agent made the edit.
- **Copy tone** (`PostFileSave` on `.tsx`): after Kiro built the GPX screen, this hook made it reword its own summary line to match our tone rules.
- **UI check** (`PostFileSave` on components and CSS): a script that checks contrast for every text colour in all three effect tiers, 16 px body text, 44 px touch targets, reduced motion, and two rules from our art direction: no colour outside the medium and no rounded corners.

## Steering changed the output mid-build

Halfway through, our art direction changed from generic dark mode to "sodium brutalism". A low-pressure sodium lamp emits one wavelength, so under it there is no colour, only amber and black. Your walks became lit streets, and the follower became the one cold, colourless thing, with the lamps going out where it has been.

Kiro had just written a spec for the effect tiers against the old design: lavender for calm mode, a red vignette when It is close. We changed one file, `.kiro/steering/design-system.md` (file-matched to the UI paths, with a live `#[[file:...]]` link to our look target). In the next run Kiro rewrote its own spec to match: no lavender, "lamps out" darkness instead of red, the second heartbeat drawn in the one cold colour. Then it implemented it.

**Screenshot 4:** the near state, a cold second heartbeat trailing yours. **Screenshot 5:** the caught screen.

## What we learned

- A spec is a place for the agent to stop and ask. The decision lists from spec mode were the most useful thing it produced.
- Property tests are the right shape for "rules of a world": a few invariants, checked against thousands of random histories.
- Steering beats re-prompting. One file change moved a whole feature to a new art direction.
- Being honest about the split helps. This project was built by Kiro and Claude Code together; `KIRO.md` says which did what, and the raw Kiro transcripts are in the repo.

## What's next

Native wrappers for background GPS and real step counts, and shared chases where two friends' followers walk each other's routes. We also packaged the mechanic as a Kiro power (`powers/follower`) so any tracker can add a follower.

*#KiroweenHackathon26*
