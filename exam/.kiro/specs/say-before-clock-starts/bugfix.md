# Bugfix Requirements Document

## Introduction

In the group room, a candidate's client can finish the invigilator's rules locally before the server leaves the `briefing` phase, which lasts 40 s after `start`. A three-browser Playwright run showed the result. The client showed the table-talk box early and POSTed the first message as action `say`. The server answered 409 `wrong_phase` with "That cannot be done right now." The client treats 409 as silent and put the text back in the box, so the message appeared not to send.

The browser client is already fixed: it keeps the talk box hidden until the phase is `sitting`. It is out of scope and must not be edited (`js/group.js`). The server still gives a vague answer. This fix is limited to `api/_lib/game.js` and `api/room.js`, plus tests and the protocol note.

**Root cause.** In `api/_lib/game.js`, the shared `gate()` helper returns `wrong_phase` for any phase not in the action's allowed list. `say`, `spoil`, `leave`, `speak` and `lens` all gate on `PLAYING` (`sitting`, `return`), so `briefing` is reported with the same code as `lobby` and `ended`. `api/room.js` has no code or message that says the clock has not started. Clients cannot tell "too early, try again at `startAt`" from "not possible in this phase".

**Fix scope.** Add a distinct error `not_started` (HTTP 409, "The clock has not started yet.") for the five actions during `briefing`. Register it in `api/room.js`. Update the error list in `.kiro/steering/room-protocol.md`. Detailed design belongs in design.md.

**Bug condition.**

```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type RoomAction {room, seat, action, now}
  OUTPUT: boolean

  RETURN phaseAt(X.room, X.now) = 'briefing'
     AND X.action IN {'say', 'spoil', 'leave', 'speak', 'lens'}
END FUNCTION
```

```pascal
// Property: Fix Checking
FOR ALL X WHERE isBugCondition(X) DO
  result ← applyAction'(advance(X.room, X.now), X.seat, X.action, X.payload, X.now)
  ASSERT result.error = 'not_started'
     AND httpStatus(result.error) = 409
     AND message(result.error) = 'The clock has not started yet.'
     AND result.room = advance(X.room, X.now)   // no state change
END FOR
```

```pascal
// Property: Preservation Checking
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT F(X) = F'(X)
END FOR
```

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a seated candidate sends `say` while the room phase is `briefing` THEN the system answers 409 `wrong_phase` "That cannot be done right now.", the same answer as for `lobby` and `ended`, so the client cannot tell the clock simply has not started.

1.2 WHEN a seated candidate sends `spoil`, `leave`, `speak` or `lens` while the room phase is `briefing` THEN the system answers 409 `wrong_phase` with the same vague message.

1.3 WHEN the API response for any of these actions needs a code that means "the clock has not started" THEN the system has no such code or message in `api/room.js`, so none can be returned.

### Expected Behavior (Correct)

2.1 WHEN a seated candidate sends `say` while the room phase is `briefing` THEN the system SHALL answer HTTP 409 with error `not_started` and message "The clock has not started yet.", and SHALL NOT add a message to the room.

2.2 WHEN a seated candidate sends `spoil`, `leave`, `speak` or `lens` while the room phase is `briefing` THEN the system SHALL answer HTTP 409 with error `not_started` and message "The clock has not started yet.", and SHALL NOT change any seat's status, the lens holder or the event log. In particular a seat that sends `spoil` during `briefing` SHALL stay `in`.

2.3 WHEN the server clock reaches exactly `startAt` and a seated candidate sends `say` THEN the system SHALL accept the message, because the phase is `sitting` from `startAt` onward.

2.4 WHEN the room phase is `lobby` and a candidate sends `say`, `spoil`, `leave`, `speak` or `lens` THEN the system SHALL CONTINUE TO answer 409 `wrong_phase`, not `not_started`.

2.5 WHEN the docs describe the group-room error codes THEN `.kiro/steering/room-protocol.md` SHALL list `not_started` as a 409 error returned by `say`, `spoil`, `leave`, `speak` and `lens` before `startAt`.

2.6 WHEN the new behavior is verified THEN the test suite SHALL include regression tests in `tests/game.test.js` and `tests/api.test.js` for: `say` during `briefing` returns `not_started`; `say` at exactly `startAt` is accepted; `spoil` during `briefing` returns `not_started` and the seat stays `in`. Existing assertions that expect `wrong_phase` for these five actions during `briefing` SHALL be updated to `not_started`. `node --test tests/` SHALL pass.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the action is `answer` in any phase other than `return` (including `briefing`) THEN the system SHALL CONTINUE TO answer 409 `wrong_phase`.

3.2 WHEN the room phase is `ended` and a candidate sends `say`, `spoil`, `leave`, `speak` or `lens` THEN the system SHALL CONTINUE TO answer 409 `wrong_phase`.

3.3 WHEN the room phase is `sitting` or `return` and a candidate whose status is `in` sends `say`, `spoil`, `leave`, `speak` or `lens` THEN the system SHALL CONTINUE TO apply the action as before, including the 700 ms `say` limit (429 `slow`), the 1..240 character check (400 `bad_input`) and lens holder rules (`no_lens`, `bad_target`).

3.4 WHEN a candidate whose status is not `in` sends a gated action during `sitting` or `return` THEN the system SHALL CONTINUE TO answer 403 `not_in`.

3.5 WHEN a request has an unknown action, a bad token, an unknown room or an expired room THEN the system SHALL CONTINUE TO return the existing `bad_action`, `bad_token`, `no_room` codes and statuses.

3.6 WHEN `start`, `join`, `ping`, `create` or a GET state read is performed THEN the system SHALL CONTINUE TO behave exactly as before, including phase derivation from time and the 40 s briefing length.

3.7 WHEN a response is returned for any request THEN the system SHALL CONTINUE TO send `Cache-Control: no-store`, the JSON error shape `{error, message}`, and never include tokens or other seats' fragments.

3.8 WHEN the fix is applied THEN `js/group.js` and every file other than `api/_lib/game.js`, `api/room.js`, the two test files and `.kiro/steering/room-protocol.md` SHALL CONTINUE TO be unchanged.
