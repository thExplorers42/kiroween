# Implementation Plan

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Play actions in briefing report `not_started`
  - **CRITICAL**: This test MUST FAIL on unfixed code. Failure confirms the bug exists.
  - **GOAL**: Show that `gate()` answers `wrong_phase` where `not_started` is expected.
  - In `tests/game.test.js`, add property test `P16b briefing play actions`: build a room with `buildRoom(rng, {seats: int(rng, 2, 8), phase: 'briefing'})`, pick any seat, and for each of `say`, `spoil`, `leave`, `speak`, `lens` with valid payloads assert `error === 'not_started'`, `out.room` deep-equals `advance(room, now)`, and every seat is still `in`.
  - Add example test `spoil during briefing is rejected`: `act(room, 2, 'spoil', {}, startAt - 1)` gives `not_started`, seat 2 stays `in`, no new event.
  - Add example test `say at exactly startAt is accepted`: `say` at `startAt - 1` gives `not_started`; at `startAt` it succeeds and adds one message. The second half may already pass and guards the boundary.
  - Run `node --test tests/` on UNFIXED code. **EXPECTED OUTCOME**: the new tests FAIL.
  - Document counterexamples (e.g. `say` at `startAt - 1` returns `wrong_phase`).
  - _Requirements: 1.1, 1.2, 2.1, 2.2, 2.3_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - All other phase/action behavior is unchanged
  - **IMPORTANT**: Follow observation-first methodology.
  - Observe on UNFIXED code: `answer` in `briefing` gives `wrong_phase`. All six gated actions in `lobby` and `ended` give `wrong_phase`. In `sitting`/`return`, `slow`, `bad_input`, `no_lens`, `bad_target` and `not_in` are unchanged.
  - Confirm existing P16 (lobby, ended, `answer`-in-`sitting` branches) and the other `say`/`lens`/`answer` property tests cover these cases. Add a small `answer in briefing -> wrong_phase` assertion if none exists.
  - Run `node --test tests/` on UNFIXED code. **EXPECTED OUTCOME**: these tests PASS.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 2.4_

- [x] 3. Fix: `wrong_phase` returned for play actions before the clock starts

  - [x] 3.1 Implement the fix
    - Confirm `handleWrite` in `api/room.js` does not filter error codes through a list.
    - In `api/_lib/game.js`, change `gate()`: when the phase is not allowed, return `not_started` if `r.phase === 'briefing' && phases.includes('sitting')`, else `wrong_phase`.
    - In `api/room.js`, add `not_started: 409` to `STATUS` and `not_started: 'The clock has not started yet.'` to `MESSAGES`, next to `wrong_phase`.
    - In `.kiro/steering/room-protocol.md`, change line 8 to `409 (full / wrong phase / not started)` and add the `not_started` bullet after the `ping` line.
    - Do not edit `js/group.js` or any other file.
    - _Bug_Condition: isBugCondition(X) where phaseAt(X.room, X.now) = 'briefing' AND X.action IN {say, spoil, leave, speak, lens}_
    - _Expected_Behavior: error `not_started`, HTTP 409, message "The clock has not started yet.", room unchanged_
    - _Preservation: `answer` in briefing, lobby, ended, sitting, return and all other codes unchanged_
    - _Requirements: 1.3, 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

  - [x] 3.2 Update existing tests and add HTTP tests
    - In `tests/game.test.js`, update P16: in the `['briefing', 'ended']` loop expect `phase === 'briefing' && a !== 'answer' ? 'not_started' : 'wrong_phase'`. Keep the `out.room` equality assertion.
    - In `tests/api.test.js`, update the full flow test (around line 135): `say` during `briefing` expects 409, `not_started` and message "The clock has not started yet."
    - In `tests/api.test.js`, add: `spoil` from seat 3 during `briefing` returns 409 `not_started` and a GET shows seat 3 `status: 'in'`. Then `setT(startAt)` and `say` returns 200 with the message in `state.messages`. Add one `answer` call during `briefing` expecting `wrong_phase`.
    - _Requirements: 2.6_

  - [x] 3.3 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Play actions in briefing report `not_started`
    - **IMPORTANT**: Re-run the SAME tests from task 1. Do not write new ones.
    - **EXPECTED OUTCOME**: tests PASS.
    - _Requirements: 2.1, 2.2, 2.3_

  - [x] 3.4 Verify preservation tests still pass
    - **Property 2: Preservation** - All other phase/action behavior is unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2. Do not write new ones.
    - **EXPECTED OUTCOME**: tests PASS, no regressions.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [x] 4. Checkpoint - Ensure all tests pass
  - Run `node --test tests/` and confirm the full suite passes.
  - Only `api/_lib/game.js`, `api/room.js`, `tests/game.test.js`, `tests/api.test.js` and `.kiro/steering/room-protocol.md` were edited (`git status` cannot show this: the repo has no commits, everything is untracked).
  - Ask the user if questions arise.
