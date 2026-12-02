# Requirements: walk recording

## Introduction

Walk recording turns a real walk into a `Walk` record: a GPS route, a distance and a step count. It also covers the step tracker features that work without It: manual step entry, a daily goal, streaks, the week chart, banked rest days, and export, import and delete. Everything is stored on the device.

## Glossary

- **Fix**: one position from `navigator.geolocation.watchPosition`.
- **Stride**: metres per step (`settings.strideM`, default 0.74).
- **Rest day (banked)**: a token earned by walking well past the goal on one day, which can be spent to pause It for 24 hours.

## Requirement 1: Start and stop a walk

**User story:** As a walker, I want to start recording with one tap and stop with one tap, so that recording never gets in the way of walking.

### Acceptance criteria

1. WHEN the user taps "Start walk" THE SYSTEM SHALL request location access, and on iOS request motion access from the same gesture.
2. THE SYSTEM SHALL NOT request location or motion permission before the user taps "Start walk".
3. WHILE recording THE SYSTEM SHALL hold a screen wake lock where the browser supports it, and release it when recording stops.
4. WHILE recording THE SYSTEM SHALL show live distance, steps, elapsed time, GPS accuracy and the route drawing on the map.
5. WHEN the user stops a walk of at least 50 m with at least 2 accepted fixes THE SYSTEM SHALL save it as a `Walk` with id, name, start, end, points, distance, steps and step source.
6. IF the walk is shorter than 50 m or has fewer than 2 fixes THEN THE SYSTEM SHALL discard it and say so plainly.
7. WHEN the user cancels THE SYSTEM SHALL discard the live walk without saving.

## Requirement 2: GPS filtering

**User story:** As a walker, I want my route and distance to be accurate, so that It walks where I actually walked.

### Acceptance criteria

1. IF a fix reports accuracy worse than 35 m THEN THE SYSTEM SHALL ignore it for the route and distance but still show the accuracy.
2. IF a fix is less than 4 m from the previous accepted fix THEN THE SYSTEM SHALL ignore it (standing still jitter).
3. IF the implied speed from the previous accepted fix is more than 7 m/s THEN THE SYSTEM SHALL ignore the fix as a GPS jump.
4. WHEN a fix is accepted THE SYSTEM SHALL append `[lon, lat, timestamp]` and add the haversine distance from the previous fix.
5. IF location permission is denied THEN THE SYSTEM SHALL stop recording and explain how to allow it, and offer manual step entry.
6. IF the browser has no geolocation THEN THE SYSTEM SHALL say so and offer manual step entry.
7. IF there is no fix yet THEN THE SYSTEM SHALL keep waiting and show "No GPS fix yet" without stopping.

## Requirement 3: Step counting

**User story:** As a walker, I want a step count even when my phone's motion sensor is unavailable, so that my goal still means something.

### Acceptance criteria

1. WHEN motion access is granted THE SYSTEM SHALL count steps by peak detection on the smoothed acceleration magnitude, with an adaptive threshold and a refractory window of 280 ms to 2,500 ms between steps.
2. WHILE the sensor has fewer than 200 samples, or has counted fewer than half the steps implied by distance and stride, THE SYSTEM SHALL use the stride estimate `round(distance / strideM)` and mark the step source as `estimate`.
3. WHEN the sensor count is trusted THE SYSTEM SHALL use it and mark the step source as `motion`.
4. IF motion access is denied or unavailable THEN THE SYSTEM SHALL record with the stride estimate and not show an error.

## Requirement 4: Manual steps

**User story:** As a walker who forgot to record, or walked on a treadmill, I want to log steps by hand, so that they still count.

### Acceptance criteria

1. WHEN the user logs a number of steps by hand THE SYSTEM SHALL save a `Walk` with `points: []`, `stepSource: 'manual'`, `distance = steps * strideM`, and `start = end =` the chosen time.
2. THE SYSTEM SHALL add manual distance to the trail so It walks it "off the map" (see follower-engine Requirement 7.3).
3. IF the entered step count is not a positive whole number below 100,000 THEN THE SYSTEM SHALL reject it with a short message.

## Requirement 5: Goal, streak and history

**User story:** As a walker, I want to see my steps against a daily goal and my streak, so that the app is a useful tracker even if I ignore It.

### Acceptance criteria

1. THE SYSTEM SHALL count a walk's steps and distance on the local day it ends.
2. THE SYSTEM SHALL show the last 7 days as a bar chart with the daily goal as a line.
3. THE SYSTEM SHALL compute the streak as consecutive days meeting the goal, counting today if met, and not breaking the streak because today is unfinished.
4. THE SYSTEM SHALL list walks newest first with name, date, distance, steps and duration.
5. WHEN the user changes goal steps or stride in Settings THE SYSTEM SHALL save them and recompute stats immediately.

## Requirement 6: Banked rest days

**User story:** As a walker, I want extra walking to buy me a day off, so that rest is earned and It does not punish me for it.

### Acceptance criteria

1. WHEN a local day's steps reach 1.5 times the goal THE SYSTEM SHALL bank one rest day.
2. THE SYSTEM SHALL hold at most 3 unspent rest days.
3. THE SYSTEM SHALL compute earned, spent and balance from walks and stalls at any time, with no separate counter to drift.
4. WHEN the user spends a rest day THE SYSTEM SHALL add a 24 hour stall with reason `'rest-day'` starting now, which pauses It (follower-engine Requirement 8).
5. IF the balance is zero THEN THE SYSTEM SHALL disable the spend action and say how to earn one.
6. THE SYSTEM SHALL describe a rest day in kind words; it is never framed as a failure.

## Requirement 7: Shake-off on save

**User story:** As a walker who was caught, I want a long walk to lose It, so that being caught has a way out.

### Acceptance criteria

1. WHEN a walk is saved THE SYSTEM SHALL call `shakeOffFor` with the walks and stalls before it, and append any returned stall.
2. WHEN a shake-off stall is added THE SYSTEM SHALL tell the user It lost the trail and when it starts again.

## Requirement 8: Export, import and delete

**User story:** As a walker, I want to own my data, so that I can keep it, move it, or remove it.

### Acceptance criteria

1. WHEN the user taps Export THE SYSTEM SHALL download the current mode's `AppData` as a JSON file without any network request.
2. WHEN the user imports a JSON file THE SYSTEM SHALL validate `version === 1`, that walks have numeric `start <= end`, numeric distance and steps, and that points are `[number, number, number]`.
3. IF the import is invalid THEN THE SYSTEM SHALL leave current data unchanged and show what was wrong.
4. WHEN the user confirms Delete data THE SYSTEM SHALL remove the current mode's storage key and return to the empty state.
5. THE SYSTEM SHALL keep demo data and real data under separate keys and never import into the other mode.
6. IF localStorage is full or blocked THEN THE SYSTEM SHALL keep working in memory and show that data will not persist.
