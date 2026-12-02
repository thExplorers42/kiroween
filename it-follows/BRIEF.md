# It Follows: product brief

## Pitch
Something walks every route you've ever walked. Slowly. It never stops. Your steps are your lead.

## Audience
People who want to walk every day and keep quitting step apps. Desk workers, students, people coming back from injury or burnout who need a reason to go out for 20 minutes, not a fitness program. Secondary: horror fans who will open a step app if it is a game.

## Problem
Step streaks fail because missing a day costs nothing. The streak resets, the app sends a cheerful nudge, and you stop opening it. Loss aversion works better than reward: people protect what they already have. A step count is abstract. A lead over something that is coming for you is not.

## The mechanic is the function
- Every walk you record is added to your path history, in order.
- It starts at the first step of your first walk and walks the same routes, in the same order, at a constant pace (3.5 km a day by default). It walks while the app is closed. Its position is computed from timestamps, so it is the same on every device and after any gap.
- Your lead is the part of your own history It has not walked yet. You see it as a distance, a street, a day: "It is 1.8 km behind you, on Rose Street, on the walk you took last Tuesday. If you rest, it reaches you Thursday evening."
- Walking extends the lead. Resting lets It close in. It can never pass you.
- Caught is not a punishment. It stands where you stopped. Walk 1 km in one go and It loses your trail for 12 hours.
- Walking well above your goal banks rest days. Spend one and It waits for 24 hours.
- Calm mode keeps the mechanic and drops the horror: no sound, no glimpses, plain copy.

## Core loop
1. Open the app. The map shows where It is right now, on your own streets.
2. The readout says how far behind It is, where, when It would arrive if you rest, and how much walking today buys a safe day.
3. Go for a walk. Watch the gap grow live.
4. Each week, watch the tape: a found-footage replay of the chase across the week.

## 3-minute demo story

See `VIDEO_SCRIPT.md`. In short: the demo week in Edinburgh, the readout and the sentence that names the street and the day, +6 h until the second heartbeat appears, a glimpse of an empty street, +1 day until the lamps go out, one simulated walk to win it back, the week chart and GPX import, the weekly tape, the Haunt setting, then the Kiro specs, hooks and steering.

## Art direction: why sodium brutalism

A low-pressure sodium lamp has one wavelength, so the world under it is amber and black. That is the medium of the app: your walks are lit streets, the follower is the only cold, colourless thing, and the lamps go out where it has been. Brutalism (hard grid, huge numerals, no decoration) fits liminal places and a tracker whose one number matters. We kept it over generic dark-mode horror because the medium carries the state: lit means yours, dark means It has been there.

## What judges remember
The map is the haunting. Your own streets, your own last Tuesday, and something on them.

## Non-goals
Accounts, social feeds, leaderboards, a server that sees your location.
