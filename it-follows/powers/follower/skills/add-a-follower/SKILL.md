---
name: add-a-follower
description: Add the timestamp-driven follower mechanic to an app that records routes or steps. Use when the user wants a chase, a stalker, a ghost runner or a losable lead in a fitness or walking app.
---

# Add a follower

The follower walks the user's recorded routes, in the order they were recorded, at a constant pace. Its position is a pure function of the activities and the current time, so it is correct after the app has been closed for days and it is the same on every device.

## Step 1: find the activity data

Locate where the app stores activities. You need, per activity: start and end time in ms, an ordered list of `[lon, lat, t]` points (may be empty for step-only entries) and a distance in metres. Write an adapter to the `Walk` type in `follower.ts`. Do not change the app's storage.

## Step 2: copy the engine

Run `sh scripts/copy-engine.sh <target-dir>`. It downloads `follower.ts`, `geo.ts` and `types.ts` from the It Follows repository at a pinned commit. Read `follower.ts` before using it. The public API:

- `buildTrail(walks)` sorts activities and precomputes cumulative distance.
- `simulate(trail, stalls, paceMPerDay, now)` returns `{ itDist, youDist, lead, caught, eta, catches, stalledUntil }`.
- `pointAt(trail, dist)` returns where on the map a distance lies, with `offMap` for step-only stretches.
- `sliceTrail(trail, from, to)` returns line coordinates for drawing the follower's covered path.
- `shakeOffFor(...)` and `restStall(...)` create stalls: periods where the follower stands still.

## Step 3: choose the pace

Default 3.5 km a day. Pick a pace below the user's typical daily distance, so a normal day extends the lead and a rest day shrinks it. Offer a setting.

## Step 4: show the lead as a place and a time

Say where the follower is in the user's own terms: the street (read from map tiles the app already loads, never a geocoding service), which past activity it is on, and when it would arrive if the user rested. A bare number does not create the feeling.

## Step 5: keep it kind

Being caught must cost nothing that the user built: no lost streak, no deleted data. Offer a short walk to shake the follower off and a calm mode with neutral copy. Location stays on the device.

## Step 6: test

Add property tests with fast-check: the follower never passes the user, lead is never negative, distance is monotone in time, a stall freezes it, and the result does not depend on when you ask. The It Follows repository has a reference suite in `src/lib/__tests__/follower.property.test.ts`.
