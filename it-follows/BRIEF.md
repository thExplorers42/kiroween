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
2. The lead card says how far behind It is, when it would arrive if you rest, and how much walking today buys a safe day.
3. Go for a walk. Watch the gap grow live.
4. Each week, watch the tape: a found-footage replay of the chase across the week.

## 3-minute demo story
1. 0:00 Open the live link. Demo mode loads a real week of walks in Edinburgh. The map shows seven routes in white and a red line creeping along them. "It is 4.6 km behind you, on ..."
2. 0:20 Skip time forward. The heartbeat meter speeds up, the ETA shrinks, a glimpse cuts in: a CCTV frame of the street It is on.
3. 0:50 Skip until It catches you. The caught screen: "It is standing where you stopped." Start a walk (simulated in demo) and shake it off.
4. 1:30 Walks tab: week chart, streak, a rest day banked and spent.
5. 2:00 Watch the weekly tape.
6. 2:20 Kiro: the follower-engine spec, the property-test hook, the tone steering.
7. 2:45 Calm mode, privacy (location never leaves the device), install as an app.

## What judges remember
The map is the haunting. Your own streets, your own last Tuesday, and something on them.

## Non-goals
Accounts, social feeds, leaderboards, a server that sees your location.
