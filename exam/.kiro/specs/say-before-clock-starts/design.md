# say-before-clock-starts Bugfix Design

## Overview

During the 40 s `briefing` phase, the group-room server answers `say`, `spoil`, `leave`, `speak` and `lens` with 409 `wrong_phase` ("That cannot be done right now."). That is the same answer it gives in `lobby` and `ended`. A client that sends `say` a little early cannot tell "the clock has not started, retry after `startAt`" from "this can never work now".

The fix adds one error code, `not_started` (HTTP 409, "The clock has not started yet."). `gate()` in `api/_lib/game.js` returns it when the phase is `briefing` and the action is one of the five play actions. `api/room.js` registers the status and message. The steering doc and tests are updated. The action does not change state in either case. Only the error code changes.

`js/group.js` is already fixed (the talk box stays hidden until `sitting`) and is not edited.

## Glossary

- **Bug_Condition (C)**: A play action (`say`, `spoil`, `leave`, `speak`, `lens`) arrives while the derived phase is `briefing`.
- **Property (P)**: The server answers 409 `not_started` with the message "The clock has not started yet." and leaves the room unchanged.
- **Preservation**: Every other phase/action combination, status code, error code and response header stays as it is.
- **gate(r, self, phases)**: Helper in `api/_lib/game.js` that returns an error code or `null`. It checks the phase first, then `self.status`.
- **PLAYING**: `['sitting', 'return']`, the phase list used by the five play actions.
- **STATUS / MESSAGES**: The code-to-HTTP-status and code-to-text maps in `api/room.js`. `fail()` turns an error code into a response and answers 500 `internal` for a code missing from `STATUS`.
- **briefing**: Phase from `start` until `startAt` (40 s, `BRIEFING_MS`). `phaseAt` returns `briefing` while `now < startAt` and `sitting` from `now === startAt`.

## Bug Details

### Bug Condition

`gate()` tests only `phases.includes(r.phase)` and returns `wrong_phase` on a miss. `briefing` is not in `PLAYING`, so it falls into the same bucket as `lobby` and `ended`. `api/room.js` has no entry that could carry a different meaning.

**Formal Specification:**
```
FUNCTION isBugCondition(X)
  INPUT: X of type RoomAction {room, seat, action, now}
  OUTPUT: boolean

  RETURN phaseAt(X.room, X.now) = 'briefing'
         AND X.action IN {'say', 'spoil', 'leave', 'speak', 'lens'}
END FUNCTION
```

### Examples

- `say {text:"hi"}` at `startAt - 1`. Actual: 409 `wrong_phase`. Expected: 409 `not_started`.
- `spoil` at `startAt - 1`. Actual: 409 `wrong_phase`, seat stays `in`. Expected: 409 `not_started`, seat stays `in`.
- `say` at exactly `startAt`. Phase is `sitting`. Expected and actual: accepted.
- `say` in `lobby`. Expected and actual: 409 `wrong_phase` (unchanged).
- `answer` in `briefing`. Expected and actual: 409 `wrong_phase` (unchanged, `answer` is not in the bug set).

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- `answer` outside `return`, including in `briefing`, answers `wrong_phase`.
- `lobby` and `ended` answer `wrong_phase` for all six gated actions.
- In `sitting` and `return`, a seat that is `in` gets the existing behavior: `slow` (429), `bad_input` (400), `no_lens`, `bad_target`. A seat that is not `in` gets `not_in` (403).
- `bad_action`, `bad_token`, `no_room` and the other existing codes and statuses.
- `start`, `join`, `ping`, `create`, GET reads, phase derivation and the 40 s briefing length.
- `Cache-Control: no-store`, the `{error, message}` shape, and no tokens or other seats' fragments in responses.

**Scope:**
Only the error code for the five play actions in `briefing` changes. No state is read or written differently. The `applyAction` error path already returns the original `room` object, so there is no state change.

## Hypothesized Root Cause

1. **Single catch-all phase error (confirmed by reading the code)**: `gate()` maps every phase miss to `wrong_phase`.
2. **No error entry in `api/room.js`**: `STATUS` and `MESSAGES` have no code for "not started", so no handler could return one.
3. **Phase check shares the `PLAYING` list**: `briefing` is only ever "not in the list". The distinction between "too early" and "not allowed in this phase" is not modelled.

No other cause is expected. The 409 status was right. Only the code was too coarse.

## Correctness Properties

Property 1: Bug Condition - Play actions before the clock starts report `not_started`

_For any_ room in phase `briefing` and any seat, when the action is `say`, `spoil`, `leave`, `speak` or `lens` (with any payload), the fixed `applyAction` SHALL return error `not_started` and the unchanged room, and `api/room.js` SHALL answer HTTP 409 `{error:"not_started", message:"The clock has not started yet."}`. No message is added, no seat status, lens holder or event log changes, and a seat that sends `spoil` stays `in`.

**Validates: Requirements 2.1, 2.2, 2.3**

Property 2: Preservation - All other phase/action behavior is unchanged

_For any_ input where the bug condition does NOT hold, the fixed code SHALL produce the same result as the original code. This covers `answer` in every phase other than `return` (`wrong_phase`), the five play actions in `lobby` and `ended` (`wrong_phase`), their `sitting`/`return` behavior (`slow`, `bad_input`, `no_lens`, `bad_target`, `not_in`), unknown actions, bad tokens, unknown rooms, and `start`/`join`/`ping`/`create`/GET.

**Validates: Requirements 2.4, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**

Property 3: Documentation and tests describe the new code

_For any_ reader of `.kiro/steering/room-protocol.md`, the list of 409 errors SHALL include `not_started` for the five actions before `startAt`. The test suite SHALL contain regression tests for the cases in Requirement 2.6 and pass.

**Validates: Requirements 2.5, 2.6**

## Fix Implementation

### Changes Required

**File**: `api/_lib/game.js`

**Function**: `gate`

1. **Distinguish the briefing phase.** Change `gate` to:
   ```js
   function gate(r, self, phases) {
     if (!phases.includes(r.phase)) {
       // Play actions sent before startAt: the clock has not started, not "wrong phase".
       if (r.phase === 'briefing' && phases.includes('sitting')) return 'not_started';
       return 'wrong_phase';
     }
     if (self.status !== 'in') return 'not_in';
     return null;
   }
   ```
   - `phases.includes('sitting')` is true for `PLAYING` and false for `['return']`, so `answer` keeps `wrong_phase` in `briefing` (Req 3.1). No call site changes.
   - The phase check still runs before the status check, as it does today (briefing seats are all `in` anyway, since nobody can leave before `startAt`).
   - `lobby` and `ended` are not `briefing`, so they keep `wrong_phase` (Req 2.4, 3.2).
   - `handlers` return `{error}` and `applyAction` returns the original `room` on error, so there is no state change (Req 2.2).
   - Boundary: `phaseAt` returns `sitting` when `now >= startAt`, so a `say` at exactly `startAt` passes `gate` (Req 2.3). No change to `phaseAt`.

**File**: `api/room.js`

2. **Register the status.** In `STATUS`, add `not_started: 409,` next to `wrong_phase`.
3. **Register the message.** In `MESSAGES`, add `not_started: 'The clock has not started yet.',` next to `wrong_phase`.
   - `fail()` needs both entries. Without `STATUS`, it would answer 500 `internal`. `handleWrite` already passes the engine's error code to `fail()`, so no other change is needed there. Before editing, confirm that `handleWrite` (past line 120, not yet read) does not filter codes through a list.

**File**: `.kiro/steering/room-protocol.md`

4. **Error summary line (line 8).** Change `409 (full / wrong phase)` to `409 (full / wrong phase / not started)`.
5. **Add a bullet under the write-actions list**, after the `ping` line:
   ```
   - Before `startAt` (phase `briefing`), `say`, `spoil`, `leave`, `speak` and `lens` answer 409 `not_started`
     ("The clock has not started yet.") and change nothing. Retry at or after `startAt`. `answer` outside `return`
     and every gated action in `lobby` or `ended` still answer 409 `wrong_phase`.
   ```

### Tests

**File**: `tests/game.test.js`

6. **Update P16** (`'P16 gated actions'`). In the `for (const phase of ['briefing', 'ended'])` loop, expect:
   ```js
   const want = phase === 'briefing' && a !== 'answer' ? 'not_started' : 'wrong_phase';
   assert.equal(out.error, want);
   ```
   Keep `assert.equal(out.room, advance(b.room, b.now))`. The `lobby` loop and the final `answer`-in-`sitting` assertion stay `wrong_phase`. `answer` in `briefing` stays `wrong_phase` through the `a !== 'answer'` check.
7. **Add property test `P16b briefing play actions`** with `forAll`: build a room with `buildRoom(rng, {seats: int(rng, 2, 8), phase: 'briefing'})`, pick any seat, and for each of the five actions with valid payloads assert `error === 'not_started'`, `out.room` deep-equals `advance(room, now)` (nothing changed), and every seat status is still `in`.
8. **Add example test `say at exactly startAt is accepted`**: start a room, then `act(room, 2, 'say', {text:'hi'}, room.startAt - 1).error === 'not_started'` and `act(room, 2, 'say', {text:'hi'}, room.startAt)` has no error and one message. Use the `act` helper, which advances the phase.
9. **Add example test `spoil during briefing is rejected`**: after `act(room, 2, 'spoil', {}, startAt - 1)`, assert error `not_started` and that seat 2's status is `in` in the returned room, with no new event.

**File**: `tests/api.test.js`

10. **Update the full flow test** (line 135). Change `'wrong_phase'` to `'not_started'` for the `say` during `briefing`, and add `assert.equal(status, 409)` and `message === 'The clock has not started yet.'` on that response.
11. **Add to the same test or a new one** (using the same `post`/`setT` helpers): after `start`, `spoil` from seat 3 during `briefing` returns 409 `not_started`, and a following GET with that token shows seat 3 `status: 'in'`. Then `setT(started.json.state.startAt)` and `say` is 200 with the message in `state.messages`. The existing `answer` early check (line 169, in `sitting`) stays `wrong_phase`. Add one `answer` call during `briefing` expecting `wrong_phase`. Do not break the status-code set check at the end (409 is already seen).

## Testing Strategy

### Validation Approach

First show the bug on unfixed code with the updated tests, then apply the fix and run the full suite with `node --test tests/`.

### Exploratory Bug Condition Checking

**Goal**: Confirm that `gate()` is the only source of the vague code.

**Test Plan**: Apply the test changes (items 6 to 11) before the code change and run them on the unfixed code.

**Test Cases**:
1. **say in briefing**: expects `not_started`, gets `wrong_phase` (fails on unfixed code).
2. **spoil in briefing**: same (fails on unfixed code).
3. **P16 briefing loop**: five of six actions fail the new expectation (fails on unfixed code).
4. **HTTP flow say in briefing**: fails with the same mismatch (fails on unfixed code).
5. **say at exactly startAt**: should already pass (may pass on unfixed code; guards the boundary).

**Expected Counterexamples**:
- `wrong_phase` where `not_started` is expected. This confirms that the cause is the catch-all in `gate()` plus the missing entries in `api/room.js`.

### Fix Checking

**Goal**: For all inputs where the bug condition holds, the fixed code returns `not_started` and changes nothing.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  result := applyAction_fixed(advance(room, now), seat, action, payload, now)
  ASSERT result.error = 'not_started'
     AND result.room = advance(room, now)
  ASSERT httpStatus('not_started') = 409
     AND message('not_started') = 'The clock has not started yet.'
END FOR
```

### Preservation Checking

**Goal**: For all inputs where the bug condition does not hold, the fixed code matches the original.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT applyAction_original(input) = applyAction_fixed(input)
END FOR
```

**Testing Approach**: The existing property tests (P16 lobby/ended/sitting/return branches, P17 and the others for `say`, `lens` and `answer`) already cover these cases. They stay unchanged except for the `briefing` branch. Run them on the unfixed code first to confirm they pass, then again after the fix.

**Test Cases**:
1. **answer in briefing**: still `wrong_phase`.
2. **lobby and ended**: all six actions still `wrong_phase`.
3. **sitting/return**: `slow`, `bad_input`, `no_lens`, `bad_target`, `not_in` unchanged.
4. **Other endpoints**: `start`, `join`, GET and `ping` unchanged (existing API tests).

### Unit Tests

- `gate()` outcomes through `applyAction` for each phase and each of the six actions.
- `say` at `startAt - 1` and at `startAt`.
- `spoil` in `briefing` leaves the seat `in` and the event log unchanged.

### Property-Based Tests

- P16b: random seat count, random seat, all five actions in `briefing` give `not_started` and no state change.
- P16 (updated): the phase/action matrix of expected codes.

### Integration Tests

- The HTTP flow in `tests/api.test.js`: 409 `not_started` with message and `no-store` header during `briefing`, then a successful `say` at `startAt`.
- A `spoil` over HTTP during `briefing`, then a GET showing the seat still `in`.
- The final `node --test tests/` run passes in full.
