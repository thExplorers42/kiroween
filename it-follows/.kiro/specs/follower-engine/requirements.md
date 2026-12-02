# Requirements: follower engine

## Introduction

The follower engine decides where It is at any moment. It walks the user's recorded routes in the order they were walked, at a constant pace, and never passes the user. Its state is derived only from walks, stalls, pace and the current time, so it is correct after the app has been closed for any length of time. The engine lives in `src/lib/follower.ts` and is pure TypeScript with no DOM or React.

## Glossary

- **Trail**: all walks sorted by start time, laid end to end as one path. Distance along the trail is measured in metres.
- **itDist**: metres along the trail It has covered.
- **youDist**: metres along the trail the user has walked by time `t`.
- **Lead**: `youDist - itDist`, never negative.
- **Caught**: It has reached the end of the user's completed trail.
- **Stall**: a period during which It stands still.
- **Off-map stretch**: trail distance from a walk with no GPS points (manual entry).

## Requirement 1: Trail construction

**User story:** As a walker, I want every walk I record to become part of one continuous trail, so that It follows the whole history of where I have been.

### Acceptance criteria

1. WHEN the trail is built THE SYSTEM SHALL order walks by `start` ascending, regardless of the order they are stored in.
2. WHEN a walk has GPS points THE SYSTEM SHALL compute cumulative distance at each point, offset by the total distance of all earlier walks.
3. IF the haversine length of a walk's points differs from its stored `distance` by more than 1 m THEN THE SYSTEM SHALL scale that walk's cumulative distances so the walk spans exactly its stored `distance`.
4. WHEN a walk has no GPS points THE SYSTEM SHALL still add its stored `distance` to the trail.
5. THE SYSTEM SHALL treat the gap between the end of one walk and the start of the next as zero distance.

## Requirement 2: Constant pace simulation

**User story:** As a walker, I want It to move at a slow, steady pace that I can understand, so that I can plan how much to walk.

### Acceptance criteria

1. WHEN there are no completed walks at time `now` THE SYSTEM SHALL report `itDist = 0` and the full user distance as lead.
2. WHEN the first walk has ended THE SYSTEM SHALL start It at trail distance 0 at the end time of the first walk.
3. WHILE It is not stalled and not caught THE SYSTEM SHALL advance It at `paceMPerDay / 86,400,000` metres per millisecond.
4. THE SYSTEM SHALL extend the distance available to It only when a walk completes (at that walk's `end`).
5. THE SYSTEM SHALL compute state for any `now` from timestamps alone, with no stored position, so the result is the same whether the app was open or closed.
6. WHEN the same inputs are given THE SYSTEM SHALL return the same state (determinism).

## Requirement 3: Never passing the user

**User story:** As a walker, I want It to stop at my last step rather than overtake me, so that being caught is a state I can leave.

### Acceptance criteria

1. THE SYSTEM SHALL keep `itDist` less than or equal to the completed trail distance at every event time.
2. THE SYSTEM SHALL report `lead = max(0, youDist - itDist)`.
3. WHILE a walk is in progress THE SYSTEM SHALL count the live distance walked so far (point by point by timestamp) in `youDist` and therefore in the lead.
4. THE SYSTEM SHALL never decrease `itDist` as `now` increases with the same walks and stalls.

## Requirement 4: Caught state

**User story:** As a walker, I want to know when It has caught up and when, so that the app can show a dramatic moment without punishing me.

### Acceptance criteria

1. WHEN It reaches the end of the completed trail THE SYSTEM SHALL set `caught = true`, record `caughtSince` as the exact interpolated time of arrival, and increment `catches`.
2. WHILE caught THE SYSTEM SHALL keep It at the end of the completed trail and report `eta = 0`.
3. WHEN a new walk completes and extends the trail by more than 0.5 m while caught THE SYSTEM SHALL clear `caught` and `caughtSince` and let It resume.
4. THE SYSTEM SHALL count every separate catch in `catches`.
5. THE SYSTEM SHALL NOT delete walks, reset streaks, or change any stored data because of a catch.

## Requirement 5: ETA

**User story:** As a walker, I want to know how long until It reaches me if I stop walking now, so that I can decide when to walk.

### Acceptance criteria

1. WHILE not caught THE SYSTEM SHALL report `eta = lead / speed`.
2. WHILE It is stalled THE SYSTEM SHALL add the remaining stall time to `eta`.
3. IF pace is zero THEN THE SYSTEM SHALL report `eta` as `Infinity`.

## Requirement 6: Shake-off

**User story:** As a walker who has been caught, I want a clear way to lose It, so that the caught state feels escapable.

### Acceptance criteria

1. WHEN a walk of at least 1,000 m finishes AND It was caught at the walk's start time THE SYSTEM SHALL create a stall `{ at: walk.end, duration: 12 h, reason: 'shook-off' }`.
2. IF the walk is shorter than 1,000 m THEN THE SYSTEM SHALL NOT create a stall.
3. IF It was not caught when the walk started THEN THE SYSTEM SHALL NOT create a stall.
4. WHILE `now` is inside a stall THE SYSTEM SHALL keep `itDist` unchanged and report `stalledUntil` as the stall's end.

## Requirement 7: Position on the map

**User story:** As a walker, I want to see exactly where It is on my old routes, so that the threat feels real and placed.

### Acceptance criteria

1. WHEN asked for the point at a trail distance THE SYSTEM SHALL find the walk containing that distance and linearly interpolate between the two surrounding points.
2. IF the distance is before the first point or after the last point of a walk THEN THE SYSTEM SHALL clamp to that end point.
3. WHEN the distance falls inside a walk with no GPS points THE SYSTEM SHALL return the last point of the nearest earlier walk with GPS, marked `offMap: true`.
4. IF no earlier walk has GPS points THEN THE SYSTEM SHALL return the first point of the nearest later walk with GPS, marked `offMap: true`.
5. WHEN asked for the covered stretch between two distances THE SYSTEM SHALL return one line per walk with GPS that overlaps the range, with interpolated start and end points.

## Requirement 8: Rest token pause

**User story:** As a walker who banked extra steps, I want to spend a rest token to pause It for a day, so that rest is something I earned.

### Acceptance criteria

1. WHEN the user spends a rest token THE SYSTEM SHALL record a stall `{ at: spentAt, duration: 24 h, reason: 'rest-day' }`.
2. THE SYSTEM SHALL treat rest-day stalls exactly like shake-off stalls in the simulation (It stands still).
3. IF a rest-day stall overlaps an existing stall THEN THE SYSTEM SHALL start the new stall when the existing one ends, so pauses add up rather than overlap.
