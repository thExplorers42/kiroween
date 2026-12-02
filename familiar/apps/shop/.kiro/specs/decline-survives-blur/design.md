# Decline Survives Blur Bugfix Design

## Overview

After the simulated processor declines a card, `showProcessorError` in `public/pay.js` renders the coded error and focuses `#card-number`. When the customer taps elsewhere, the field's `blur` listener calls `checkField('#card-number')`. `checkField` validates the format only. A declined card number is well formed, so validation passes and the old code called `clearFieldError`, which removed the error element. Wisp's rewrite is made from that element, so it vanished too.

The fix is already in `public/pay.js`. A `fromProcessor` map (fieldId to `true`) is set by `showProcessorError` after it renders. `checkField` skips clearing when `fromProcessor[fieldId]` is set. `clearFieldError` deletes the flag, so the existing paths that clear the error also reset it. Typing a valid value still clears the error through `onFieldInput`. This spec adds a regression test that fails on the old behaviour and passes on the current code. No source change is planned.

## Glossary

- **Bug_Condition (C)**: A processor error is shown for a field and `checkField` runs for that field (blur) with a value that passes format validation.
- **Property (P)**: The error element stays in the DOM, unchanged, with `aria-invalid="true"` and its id in `aria-describedby`.
- **Preservation**: Validation errors still re-check on blur. Typing a valid value clears any error. Everything else on the payment step is unchanged.
- **Processor error**: An error rendered by `showProcessorError` after `processPayment` returns a decline or a fault.
- **`fromProcessor`**: Map in `public/pay.js` of fieldId to `true` for fields whose current error came from the processor.
- **`checkField(fieldId)`**: Blur handler. Validates one field, renders or clears its error.
- **`onFieldInput(fieldId)`**: Input handler. Clears the error when the field is shown and now valid.
- **Wisp**: The Familiar ghost. It rewrites each `.field-error` element it sees and removes its rewrite when the element goes.

## Bug Details

### Bug Condition

The bug shows when a processor error is on screen and the field blurs without a change that makes the value invalid. On the old code `checkField` treated "valid format" as "no error needed".

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type BlurAfterProcessorError { fieldId: string, value: string }
  OUTPUT: boolean

  RETURN fromProcessorErrorShown(input.fieldId)
         AND validateOne(input.fieldId, input.value).valid
END FUNCTION
```

### Examples

- Test card 4000 0000 0000 0002, Pay, decline shown. Blur the card number field. Old: `#card-number-error` is removed. Expected: it stays with `card_declined: Your card was declined. (do_not_honor)`.
- Test card 4000 0000 0000 9995 (insufficient funds). Same blur. Old: error removed. Expected: kept.
- Same decline, then type `4242 4242 4242 4242`. Expected in both old and new code: the error is cleared.
- Same decline, then change the number to `4242` and blur. Expected: the processor error is replaced by `incomplete_number: Your card number is incomplete.` and the field is no longer a processor error.
- Edge case: expired card (4000 0000 0000 0069) shows the error on `#card-expiry`, but the card number is the focused field. Blur of `#card-expiry` re-validates the expiry, which is valid, and must keep the processor error (`fromProcessor['#card-expiry']`).

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Validation errors (not from the processor) are re-checked on blur exactly as before.
- `onFieldInput` clears an error when the field's value becomes valid.
- A decline keeps all fields except the security code, clears the security code, enables Pay, stays on step 3 and focuses the failing field.
- Success, 3-D Secure, card formatting and the simulated processor are untouched.
- Error text, id, class and placement are unchanged, so Wisp and `familiar audit` behave as today.

**Scope:**
Only the blur path for fields with a processor error is affected. No other input changes.

## Hypothesized Root Cause

Known from reading the code:

1. **Blur validates format only**: `checkField` calls `validateOne`, which cannot know that the processor rejected the value. A valid format leads to `clearFieldError(fieldId)`.
2. **No record of the error's origin**: Nothing distinguished a processor error from a validation error, so both were cleared the same way. The `fromProcessor` map adds that record.

## Correctness Properties

Property 1: Bug Condition - Processor errors survive blur

_For any_ processor error shown on a field (decline, insufficient funds, expired card, incorrect security code, raw processor message), when `checkField` runs for that field with the field's value unchanged, the fixed code SHALL keep the same `.field-error` element in the DOM with unchanged text, `aria-invalid="true"` and its id in `aria-describedby`.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

Property 2: Typing clears the error

_For any_ processor error shown on `#card-number`, typing a new valid card number SHALL remove the error element, set `aria-invalid="false"` and remove the id from `aria-describedby`. Typing a value that is still invalid and then blurring SHALL replace the error with the validation error and reset the processor flag.

**Validates: Requirements 2.5, 2.6**

Property 3: Preservation - Validation errors and the rest of payment unchanged

_For any_ input where the bug condition does NOT hold, the fixed code SHALL behave as the original: validation errors are re-checked on blur, valid fields show no error, and decline handling, success, 3-D Secure and formatting are unchanged.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**

## Fix Implementation

### Changes Required

**File**: `public/pay.js`

The fix is already present. For reference:

1. `var fromProcessor = {};` declared before `checkField`.
2. `showProcessorError(fieldId, render)` sets `fromProcessor[fieldId] = true` after `render()`.
3. `checkField` clears a valid field only when `!fromProcessor[fieldId]`. An invalid value still renders the validation error.
4. `clearFieldError` runs `delete fromProcessor[fieldId]`, and `placeError` calls it first, so a new error of any kind resets the flag.

**Not edited**: `public/familiar.js`, `public/familiar.manifest.json`, `api/_familiar/*` (generated) and every coded string and `- Fix:` line in the `requirements.md` files. No new error string is added.

### New Test

`tests/pay-decline-blur.test.mjs`, using `loadPayPage`, `fillCard` and `type` from `tests/helpers/pay.mjs`. Blur is dispatched with `new window.Event('blur')` on the input, because `pay.js` listens for `blur`.

| Case | Steps | Assertion |
| --- | --- | --- |
| Decline survives blur | Fill 4000 0000 0000 0002, `await pay.submit()`, dispatch `blur` on `#card-number` | `#card-number-error` is the same element, text is the coded `card_declined` string, `aria-invalid` is `true`, `aria-describedby` contains the id |
| Other processor errors survive blur | Same for 4000 0000 0000 9995 (`#card-number`), 4000 0000 0000 0069 (`#card-expiry`) | Error stays after blur of its field |
| Typing a new valid number clears it | After the decline, `type(page, 'card-number', '4242 4242 4242 4242')` | Error element gone, `aria-invalid` is `false`, id not in `aria-describedby` |
| Invalid edit then blur replaces it | After the decline, type `4242`, blur | Element text is the `incomplete_number` coded string |
| Validation error still re-checks on blur | Blur an empty card number | `card_number_required` shown, then typing a valid number and blur clears it |

The first case must fail on the code from before commit `295d876` and pass on the current code.

## Testing Strategy

### Validation Approach

Write the regression test, prove it fails against the old behaviour, prove it passes on the current code, then run the full suite and the Familiar checks.

### Exploratory Bug Condition Checking

**Goal**: Confirm the cause by showing the test fails on the old `pay.js`.

**Test Plan**: Temporarily restore `public/pay.js` from `295d876^` (backing up the current file first), run `node --test tests/pay-decline-blur.test.mjs`, then restore the current file.

**Test Cases**:
1. **Decline then blur**: error element is removed (fails on old code).
2. **Insufficient funds then blur**: error element is removed (fails on old code).
3. **Type valid number**: error is cleared (passes on old and new code, confirming it is outside the bug condition).

**Expected Counterexamples**:
- `document.getElementById('card-number-error')` is `null` after blur. Cause: `checkField` calls `clearFieldError` when the format is valid.

### Fix Checking

**Pseudocode:**
```
FOR ALL x WHERE isBugCondition(x) DO
  before := errorElement(x.fieldId)
  blur(x.fieldId)
  ASSERT errorElement(x.fieldId) IS before
  ASSERT before.textContent == codedString
  ASSERT aria-invalid(x.fieldId) == "true"
END FOR
```

### Preservation Checking

**Pseudocode:**
```
FOR ALL x WHERE NOT isBugCondition(x) DO
  ASSERT original(x) = fixed(x)
END FOR
```

**Testing Approach**: Run the existing suites (`pay-error-render`, `pay-card-number`, `pay-expiry`, `pay-cvc`, `pay-name`, `pay-flow`, `pay-processor`) unchanged, plus the validation-error case in the new test.

### Unit Tests

- Decline, insufficient funds and expired card errors survive blur.
- Typing a valid number clears the error.
- An invalid edit and blur replaces the processor error.

### Integration Tests

- `npm test` passes in full.
- `npm run -s familiar:check` and `npm run -s familiar:audit` pass.
- Manual check in a browser at 390px: decline with 4000 0000 0000 0002, tap outside the field, confirm Wisp's rewrite stays.
