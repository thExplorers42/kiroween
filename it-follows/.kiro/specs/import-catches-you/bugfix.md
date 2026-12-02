# Bugfix Requirements Document

## Introduction

Importing past walks from GPX puts the user straight into the caught state and adds to the catch count, when the imported walks start before the user's existing first walk (or when there were no walks before). Found by a judge-panel review.

The cause is in the simulation, not in the importer. `simulate()` in `src/lib/follower.ts` starts It at the end of the earliest walk in the trail. Weeks of imported history therefore give It weeks of walking time (about 3.5 km a day at the default pace) over a trail that holds only a few kilometres, so It reaches the end of the trail at once. The product rule is that It follows the user's history from the user's side, and importing history must not be a way to be punished. Caught is dramatic but never punishing, and an action the user takes to add data should not trigger it.

Files involved: `src/lib/follower.ts`, `src/lib/types.ts`, `src/lib/store.ts`, `src/App.tsx`, `src/components/GpxImport.tsx`, `src/components/Tape.tsx`.

## Glossary

- **Origin**: an optional record `{ at: number; dist: number }` on `AppData`. It means: at time `at` (shared clock, ms), It stood at trail distance `dist` (metres along the sorted trail that includes any imported walks).
- **Lead**: `youDist - itDist`, as in the follower engine spec.
- **Pace day**: one day of Its pace, `settings.paceMPerDay` metres.
- **Week walked**: the sum of `distance` of walks whose `end` is in `(now - 7 days, now]`, imported walks included.
- **Import lead**: `min(total, max(leadBefore, weekWalked, paceDay))`, where `total` is the completed trail distance at `now` after the import and `leadBefore` is the lead just before the import (0 when there were no walks).

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the user imports a GPX walk that starts before the existing first walk THEN the system starts It at the end of that imported walk, so It gets weeks of walking time and catches the user at once.

1.2 WHEN that happens THEN the system increments `catches` (the "Caught" tile in the Walks tab shows 1×) and opens the caught overlay, although the user did nothing but add history.

1.3 WHEN the user imports GPX walks into an app with no walks THEN the system starts It at the end of the earliest imported walk, with the same result as 1.1 and 1.2.

1.4 WHEN the user previews the import THEN the preview shows "lead 0 m → 0 m" and a caught message, because the preview calls `simulate()` on the same trail, so the preview does not tell the user what is about to be done to their chase.

Repro: real mode, one walk recorded today, import a GPX walk from 3 weeks ago. The preview shows lead 0 m → 0 m. After confirm the caught overlay opens and Caught shows 1×.

### Expected Behavior (Correct)

2.1 WHEN the user confirms an import THEN the system SHALL record an origin `{ at: now, dist }` on `AppData`, where `now` is the shared clock time of the confirm, and It SHALL begin following from `origin.at`.

2.2 WHEN an origin is recorded THEN `dist` SHALL be chosen so that the lead after the import equals the Import lead: the larger of the lead before the import, the distance walked in the 7 days up to `now` including imported walks, and one Pace day, capped at the total completed trail.

2.3 WHEN the lead before the import was larger than both other values THEN the system SHALL NOT reduce it, so importing never moves It closer than it was.

2.4 WHEN `simulate()` is given an origin THEN the system SHALL start It at `origin.dist` at `origin.at`, SHALL NOT report caught at `origin.at` when the completed trail at `origin.at` is longer than `origin.dist`, and SHALL count only catches that happen after `origin.at`.

2.5 WHEN the user previews an import THEN the preview SHALL compute lead before and lead after with the same origin helper that App uses on confirm, so the numbers shown are the numbers the user gets.

2.6 WHEN the import is saved THEN the system SHALL NOT open the caught overlay because of the import, SHALL NOT change `catches`, and SHALL NOT delete or alter any walk, stall or setting other than adding the imported walks and the origin.

2.7 WHEN the import is the first data in the app (no walks before) THEN the preview SHALL describe the result as the start of the trail with a lead of the Import lead, not as caught.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN `AppData` has no origin THEN the system SHALL CONTINUE TO simulate exactly as now: It starts at distance 0 at the end of the first walk. Output for every input without an origin is identical to the current output.

3.2 WHEN walks are recorded normally, added by hand, or loaded from demo data THEN the system SHALL CONTINUE TO behave as now, and SHALL NOT create an origin.

3.3 WHEN the user is caught by resting, as in the demo seed (a rest day on which It caught up) THEN the system SHALL CONTINUE TO count the catch, show the overlay, and allow shake-off after a 1 km walk.

3.4 The follower rules SHALL CONTINUE TO hold with or without an origin: It never walks faster than its pace, never passes the user, is deterministic from timestamps, and freezes during stalls. All existing example tests and the ten properties in `follower.property.test.ts` SHALL CONTINUE TO pass unchanged.

3.5 The GPX importer's parsing, classification, duplicate detection, steps, ids and confirm flow SHALL CONTINUE TO behave as in `.kiro/specs/gpx-import`, and nothing new SHALL be sent over the network (see `privacy.md`).

3.6 Demo data and real data SHALL CONTINUE TO be stored separately and never mix. Export, import (JSON) and delete SHALL CONTINUE TO work, and data saved before this fix (no `origin` field) SHALL load without change.

3.7 The calm wording rules SHALL CONTINUE TO apply to any new import copy: no threat, sentence case, no em dashes.

## Bug Condition

```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type { walksBefore: Walk[], imported: Walk[] }
  OUTPUT: boolean
  // The import puts a walk at the front of the trail (or builds it from nothing).
  RETURN X.imported.length > 0
     AND ( X.walksBefore.length = 0
        OR min(start of X.imported) < min(start of X.walksBefore) )
END FUNCTION
```

```pascal
// Property: Fix Checking
FOR ALL X WHERE isBugCondition(X) DO
  data' <- importWalks(X)                       // fixed code, sets data'.origin
  s <- simulate(buildTrail(data'.walks), data'.stalls, pace, now, data'.origin)
  ASSERT s.catches = 0 AND NOT s.caught
  ASSERT s.lead = min(total, max(leadBefore, weekWalked, paceDay))
END FOR

// Property: Preservation Checking
FOR ALL X WHERE NOT isBugCondition(X) OR origin is undefined DO
  ASSERT simulate'(trail, stalls, pace, now, undefined) = simulate(trail, stalls, pace, now)
END FOR
```

## Root Cause

`simulate()` in `src/lib/follower.ts` sets `t0 = trail.walks[0].end`, `f = 0` and `L = trail.cumEnd[0]`. The start of It is a function of the earliest walk in the trail. `buildTrail` sorts by `start`, so a walk imported from 3 weeks ago becomes `walks[0]` and moves `t0` back by 3 weeks. Between `t0` and `now` the loop integrates `v * dt` and clamps to `L`, so It reaches the end of the completed trail early in that span, sets `caught = true` and runs `catches++`. The state is derived purely from walks, so nothing separates "history the user already had" from "history the user walked since It began".

The engine has no concept of when It began. For recorded walks the first walk end is that moment, because walks arrive in time order. Import breaks that assumption. The fix gives the engine an explicit start (the origin) that the import sets, and leaves the first-walk-end start in place when there is no origin.
