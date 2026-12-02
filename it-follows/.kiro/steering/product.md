---
inclusion: always
---

# Product: It Follows

A walking and step tracker for phones, built for Kiroween 2026 (Costume Contest category). It is a mobile-first web app (installable as a PWA) with no backend.

## Pitch

Something walks every route you've ever walked. Slowly. It never stops. Your steps are your lead.

## The idea in one paragraph

Something, called "It", walks the exact routes you recorded, in the order you walked them, at a slow constant pace (3.5 km per day by default). It never stops, including while the app is closed, because Its position is computed from timestamps rather than ticked forward by a running process. Your **lead** is the number of metres of your own path history It has not covered yet. Walking extends the lead. Rest days let It close in. It can never pass you. If It reaches your last recorded step you are **caught**.

## Say the lead personally

The lead is never just a number. Wherever there is room, say it in place and in time, using the walk It is on:

- In place: "It is 1.8 km behind you, on Park Road, on the walk you took last Tuesday."
- In time: "It reaches you Thursday evening if you rest."

Place comes from the walk It is currently on (its name and the day you walked it; a street name when the loaded map tiles have one, read from tile features and never from a geocoding service). Time comes from the ETA turned into a weekday and part of day. When It is off the map (a manual entry), say so: "It is somewhere off the map, on the steps you logged Friday."

## Rules the product must keep

- It walks your trail in chronological order of walk start. Between the end of one walk and the start of the next It does not need a road; it simply continues at the next walk's first point.
- It starts moving at the end of your first walk.
- It moves at `settings.paceMPerDay` and never faster. It is clamped to the distance you have completed.
- Caught is dramatic but never punishing. Nothing is deleted, no streak is reset, no score is lost.
- Shake-off: walking 1 km or more in a single walk that started while you were caught makes It lose your trail. It stands still for 12 hours from the end of that walk.
- Steps logged without GPS (manual entries) count as distance on the trail. While It walks those metres it is "off the map" and the map shows it standing at the last known GPS point.
- Rest tokens: walking beyond the daily goal banks rest tokens. Spending one on a rest day pauses It for 24 hours. Rest is earned, never punished.
- Steps, daily goal, streaks and the week chart work the same whether or not It exists. A user who ignores the horror layer still has a useful step tracker.

## Screens

- **Map** (home): dark map. Your routes in bone white, the stretch It has covered in red, Its current position pulsing. A lead card shows lead distance and ETA (time until It reaches your last step if you stop walking now). A heartbeat proximity meter whose BPM rises as ETA shrinks. A record button.
- **Recording**: live distance, steps, duration, the route drawing as you go.
- **History**: week bar chart of steps, daily goal line, current streak, list of walks.
- **Settings**: goal steps, stride length, Its pace, calm mode, sound, glimpses, export and import JSON, delete data, switch between demo and real data.
- **Weekly tape**: a found-footage recap of the week. It replays on the map walking your routes, with a per-day lead chart, the closest call, and the distance banked.
- **Overlays**: occasional found-footage "glimpse" (a pitched CCTV-style map view at Its location with VHS noise, timestamp and REC), and the caught overlay.

## Calm mode

For people who want the step tracker without the dread. No glimpses, no sound, softer neutral copy, desaturated violet-grey in place of arterial red. The rules of the simulation do not change.

## Demo mode

Judges and first-time visitors land on a seeded week of seven real Edinburgh walks, placed relative to the current time, including one rest day on which It caught up. Demo controls skip time forward and play back a simulated walk. Demo data and real data are stored under separate keys and never mix.

## Originality

The concept nods to a genre, not to a film. Never reuse the 2014 film's title art, typography, characters, stills, music or imagery. All visuals are original.

## Deployment

Vercel project `kiroween-it-follows`. Static build output from Vite.
