---
inclusion: auto
name: follower-math
description: Rules of the follower simulation. Use when changing how It moves, when a walk, import, pause or rest day changes the chase, or when adding properties to the follower tests.
---

# Follower math

The follower is a pure function: `simulate(trail, stalls, paceMPerDay, now)` in `src/lib/follower.ts`. No clocks, timers or randomness inside it.

1. It starts at the end of your first walk (or at a stored origin, after an import) and walks your trail in time order at a constant pace.
2. It never passes you: its distance is clamped to the distance you had completed at that moment.
3. Reaching you is a catch. It stays caught until a walk ends and the trail grows.
4. A stall freezes it: a shake-off (a walk of 1 km or more that starts while caught, 12 h) or a spent rest day (24 h, chained after any stall in force).
5. Walks without GPS points add distance; It walks them standing at the last known point (`offMap`).
6. The same inputs give the same answer, whenever and however often you ask. Order of the walks array does not matter.

Every rule above has a fast-check property in `src/lib/__tests__/follower.property.test.ts`. Change a rule only together with its property, and say which requirement in `.kiro/specs/follower-engine/requirements.md` changed.
