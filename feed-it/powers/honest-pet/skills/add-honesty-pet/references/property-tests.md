# Property tests every implementation needs

Adapted from Feed It's `hunger.test.ts`, `balance.test.ts` and `care.test.ts`. Use fast-check (or the stack's property library). Fix `NOW` so tests are deterministic. Build inputs from a generated list of specs: kind in `unlogged | honest | shaved | noEstimate | tiny`, age in minutes, estimate, extra above the 60% line, `released`.

Helper: `build(specs, lowered)` makes captures and logs. In the lowered variant, honest logs have their quantity reduced (never below the 60% line), and no-estimate and tiny-estimate logs are lowered to any value.

## Hunger

| ID | Property |
|---|---|
| H0 | **Zero quantity, no captures:** a log of quantity 0 and no captures gives level 0. |
| H1 | **Doing less never raises hunger:** `computeHunger(build(specs, false))` and `computeHunger(build(specs, true))` give an identical state (so level never rises). |
| H1b | **No captures means no hunger:** any list of logs with any quantities, empty captures: level 0, no bites, no offences. |
| H2 | **Healing:** log every `unlogged` capture and restore every `underlogged` log to its estimate. Result: level 0, no bites, no offences. |
| H3 | **Bites are safe:** the offending capture is never itself bitten, every stage is 1-3, bites only land on real, unreleased captures, level is 0-3, and level 0 means no bites. |
| H4 | **Monotone in time:** while offences stay inside the window, advancing `now` never lowers the level. |
| H5 | **Window:** captures older than `WINDOW_MS` have no effect on level or offences. |
| H6 | **Mood honesty:** hungry or ravenous moods appear if and only if there are offences. Peckish never produces bites. |
| H7 | **Boundaries:** at 44 minutes unlogged is fine, at 46 it is an offence. A log at exactly 60% of the estimate is honest, one unit under is an offence. An estimate under `MIN_ESTIMATE` is never judged. |
| H8 | **Release:** a released capture never produces an offence and is never bitten. |
| H9 | **Level formula:** one offence stood under 3 hours gives 1, over 3 hours gives 2, three or more gives 3. |
| H10 | **Nothing deleted:** `computeHunger` does not mutate its inputs (deep-freeze the inputs in the test). |

## Appearance (balance)

| ID | Property |
|---|---|
| B1 | **Quantity-blind:** scaling every entry's quantity (or setting it to anything) leaves traits unchanged. |
| B2 | **Monotone:** adding any entry (including neutral categories) never lowers any trait, and the set of counted groups only grows. |
| B3 | **Range:** every trait is finite and within 0..1. |
| B4 | **Order-free:** shuffling the entries gives the same traits. |
| B5 | **Malformed numbers:** an extra entry with negative, NaN or Infinity values gives finite, in-range traits that never drop. |
| B6 | **Neutral categories:** neutral categories (fats, treats, drinks in Feed It) do not change variety and never subtract. |
| B7 | **Empty day:** all traits 0, and the base pet is still the complete pet (assert in the render test that no trait level produces a different body shape). |

## Care check-in

| ID | Property |
|---|---|
| C1 | **Window:** shows exactly when at least the trigger count of the latest N completed logged days are under the threshold. |
| C2 | **Old days:** days older than the N most recent logged days have no effect. |
| C3 | **Empty days:** days with no logs between logged days change nothing, and are never counted as low. |
| C4 | **Today excluded:** logs from today never count. |
| C5 | **Splitting:** splitting a day into several logs equals one log of the same total. |
| C6 | **Dismissal:** a dismissal covering today always hides the note, and expires after 7 days. |
| C7 | **Boundary:** one unit under the threshold is low, exactly the threshold is not. |

## Hide numbers and copy

| ID | Property |
|---|---|
| N1 | With hide-numbers on, `formatQuantity` returns `null` for every input, and no rendered screen contains a digit sourced from a quantity (render each screen with a sentinel value such as 123456 and search the output). |
| N2 | The qualitative word scale is monotone in quantity but never labels less as better. |
| N3 | Copy lint: no string in the copy file matches shame, restriction or compensation patterns (`streak`, `lost your`, `make up for`, `burn off`, `over budget`, `good job for eating less`, adapted to the domain), and the care links constant contains only the intended URLs. |
