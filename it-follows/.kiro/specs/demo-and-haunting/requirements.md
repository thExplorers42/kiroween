# Requirements: demo and haunting

## Introduction

This feature covers the parts that make It felt: the demo week that judges see first, the demo time controls, the lead card that speaks personally, the heartbeat proximity meter, found-footage glimpses, the caught overlay, and calm mode. None of it changes the simulation rules in follower-engine; it presents them.

## Requirement 1: Demo seed

**User story:** As a judge opening the app for the first time, I want a believable week of walks already in place, so that I can see It working without walking for a week.

### Acceptance criteria

1. WHEN the app opens with no stored mode THE SYSTEM SHALL start in demo mode with a seeded week.
2. THE SYSTEM SHALL seed 7 walks on 8 real Edinburgh routes from `src/data/edinburgh-routes.json`, placed relative to the current time: days -6, -5, -4 (two walks), -2, -1, and one walk ending about 3.2 hours before now.
3. THE SYSTEM SHALL leave day -3 without walks, so It catches up on that rest day.
4. THE SYSTEM SHALL generate GPS-like traces at about 1.35 m/s with small deterministic jitter, so every judge sees the same week.
5. THE SYSTEM SHALL set Its pace to 4,200 m per day in the demo, apply shake-off rules while seeding, and end with the user not caught.
6. THE SYSTEM SHALL store demo data under `itfollows:v1:demo`, separate from real data.
7. WHEN the user switches to real mode THE SYSTEM SHALL show real data (or an empty state) and never copy demo walks into it.

## Requirement 2: Demo time controls

**User story:** As a judge, I want to skip time forward and play a walk, so that I can see It close in and fall back within a minute.

### Acceptance criteria

1. WHILE in demo mode THE SYSTEM SHALL show demo controls; WHILE in real mode THE SYSTEM SHALL hide them.
2. WHEN the user taps a skip control (for example +6 h or +1 day) THE SYSTEM SHALL add to `clockOffset` and save it, so all derived state uses `Date.now() + clockOffset`.
3. WHEN the user taps "Simulate a walk" THE SYSTEM SHALL play back the `blackford` route at 90 times real speed, advancing the demo clock with it, and save the walk on stop like a real one.
4. WHEN the user resets the demo THE SYSTEM SHALL re-seed relative to the real current time and set `clockOffset` to 0.

## Requirement 3: Personal lead card

**User story:** As a walker, I want to read my lead as a place and a time, so that It feels close and real.

### Acceptance criteria

1. WHEN It is on a GPS walk THE SYSTEM SHALL say how far behind It is, the street It is on if the loaded tiles name one within 45 m, and which walk it is ("on the walk you took last Tuesday").
2. WHEN It is on a manual walk THE SYSTEM SHALL say It is somewhere off the map, on steps logged by hand.
3. WHILE not caught and not stalled THE SYSTEM SHALL say when It reaches the user if they rest, as a weekday and part of day ("Thursday evening") or "in N hours" when close.
4. WHILE stalled THE SYSTEM SHALL say It lost the trail and when it starts again.
5. WHILE caught THE SYSTEM SHALL say how to get ahead again (walk 1 km in one go).
6. WHEN there are no walks THE SYSTEM SHALL say nothing is following yet.
7. THE SYSTEM SHALL look up street names only from vector tiles already loaded on the device.

## Requirement 4: Heartbeat proximity meter

**User story:** As a walker, I want a heartbeat that quickens as It nears, so that I feel the distance without reading numbers.

### Acceptance criteria

1. THE SYSTEM SHALL compute proximity from ETA on a log scale: 0 at 48 hours or more, 1 when caught.
2. THE SYSTEM SHALL set BPM to `58 + 92 * proximity` normally, and `58 + 8 * proximity` in calm mode.
3. WHILE `settings.sound` is on and calm mode is off THE SYSTEM SHALL play a soft synthesized double thump at the BPM using Web Audio, started only after a user gesture.
4. WHILE `prefers-reduced-motion: reduce` is set THE SYSTEM SHALL show the BPM and a static trace instead of an animated one.

## Requirement 5: Glimpses

**User story:** As a walker, I want occasional found-footage glimpses of where It is, so that It feels present between walks.

### Acceptance criteria

1. WHEN the user opens the app or taps the glimpse control, and glimpses are on, calm mode is off, It is not caught and It is on a GPS walk, THE SYSTEM SHALL be able to show a glimpse.
2. THE SYSTEM SHALL show at most one automatic glimpse per 6 hours, tracked in `lastGlimpseAt`.
3. THE SYSTEM SHALL render the glimpse as a pitched, close, label-free map view centred on Its position, facing back along Its direction of travel, with VHS noise, scanlines, a date and time stamp and a REC indicator.
4. WHEN the user taps or presses Escape THE SYSTEM SHALL close the glimpse.
5. WHILE `prefers-reduced-motion: reduce` is set THE SYSTEM SHALL show a still frame with no camera drift or animated noise.
6. THE SYSTEM SHALL never flash more than 3 times per second.

## Requirement 6: Caught overlay

**User story:** As a walker who has been caught, I want a dramatic moment that does not punish me, so that I want to walk again rather than quit.

### Acceptance criteria

1. WHEN It catches the user (a new value of `catches` since last seen) THE SYSTEM SHALL show the caught overlay once.
2. THE SYSTEM SHALL say nothing is lost and offer "Start walk" as the primary action and a way to close.
3. THE SYSTEM SHALL move focus into the overlay, trap it there as a modal, and close on Escape.
4. THE SYSTEM SHALL NOT delete data, reset streaks or block any feature because of a catch.

## Requirement 7: Calm mode

**User story:** As a walker who finds the horror too much, I want a calm mode, so that I can keep the tracker without the dread.

### Acceptance criteria

1. WHILE calm mode is on THE SYSTEM SHALL hide glimpses, mute sound, use neutral copy, and replace arterial red with desaturated violet-grey.
2. WHILE calm mode is on THE SYSTEM SHALL keep the simulation, lead, ETA and caught state exactly as in normal mode.
3. WHEN calm mode is toggled THE SYSTEM SHALL apply it immediately and save it.

## Requirement 8: Banked rest day display

**User story:** As a walker, I want to see my banked rest days near the lead, so that I know I can take a day off.

### Acceptance criteria

1. WHILE the rest bank balance is above zero THE SYSTEM SHALL show the balance near the lead card with a "Rest today" action.
2. WHEN a rest day is active THE SYSTEM SHALL say It is waiting and when it moves again, in calm words.
