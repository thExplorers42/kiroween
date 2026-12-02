# Implementation Plan

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Processor errors survive blur
  - **CRITICAL**: This test MUST FAIL on the old behaviour. Failure confirms the bug exists.
  - **DO NOT attempt to fix the test or the code when it fails**
  - **GOAL**: Surface the counterexample where blur after a decline removes the error element
  - Create `tests/pay-decline-blur.test.mjs` using `loadPayPage`, `fillCard` and `type` from `tests/helpers/pay.mjs`
  - Fill test card 4000 0000 0000 0002, `await page.pay.submit()`, dispatch a `blur` event on `#card-number`, then assert the same `#card-number-error` element is still present with text `card_declined: Your card was declined. (do_not_honor)`, `aria-invalid="true"` and its id in `aria-describedby`
  - Add the same check for 4000 0000 0000 9995 (`#card-number`) and 4000 0000 0000 0069 (`#card-expiry`)
  - Back up `public/pay.js`, restore the pre-fix version with `git show 295d876^:./public/pay.js`, run `node --test tests/pay-decline-blur.test.mjs`, then put the current `public/pay.js` back
  - **EXPECTED OUTCOME**: The decline and other-processor-error cases FAIL on the old code. Counterexample: `document.getElementById('card-number-error')` is `null` after blur
  - **Result**: 2 of 5 cases failed on the old code (decline survives blur, other processor errors survive blur). The other 3 passed.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4_

- [x] 2. Write preservation tests (observe behaviour that must not change)
  - **Property 3: Preservation** - Typing and validation errors behave as before
  - Typing a new valid card number (`4242 4242 4242 4242`) after a decline removes the error, sets `aria-invalid="false"` and removes the id from `aria-describedby`
  - Typing `4242` after a decline and blurring replaces the error with `incomplete_number: Your card number is incomplete.`, and a later valid number then clears on blur
  - Blurring an empty card number shows `card_number_required: Enter a card number.`, and a valid number clears it on blur
  - Run on the old code: these cases PASS, which confirms they are outside the bug condition
  - _Requirements: 2.5, 2.6, 3.1, 3.2_

- [x] 3. Confirm the fix in `public/pay.js`

  - [x] 3.1 Review the existing fix
    - `fromProcessor` map is declared before `checkField`, set in `showProcessorError` after `render()`, and deleted in `clearFieldError`
    - `checkField` only clears a valid field when `!fromProcessor[fieldId]`
    - Do not edit `public/pay.js`, `public/familiar.js`, `public/familiar.manifest.json` or `api/_familiar/*`. Do not change any coded string or `- Fix:` line
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.7_

  - [x] 3.2 Verify the bug condition test now passes
    - **Property 1: Expected Behavior** - Processor errors survive blur
    - Re-run the SAME test file from task 1 on the current `public/pay.js`: `node --test tests/pay-decline-blur.test.mjs`
    - **EXPECTED OUTCOME**: all 5 cases PASS
    - **Result**: 5 of 5 pass
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

  - [x] 3.3 Verify preservation tests still pass
    - **Property 3: Preservation** - Typing and validation errors behave as before
    - Run `npm test` and confirm the existing `pay-*` suites pass unchanged
    - **Result**: 113 of 113 pass
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] 4. Final verification
  - [x] 4.1 Run `npm test` and confirm every suite passes
    - **Result**: 113 tests, 0 failures
    - _Requirements: 3.3, 3.4, 3.5, 3.6_
  - [x] 4.2 Run `npm run -s familiar:check` and confirm no warnings
    - **Result**: every known error has an author-written fix
    - _Requirements: 3.7_
  - [x] 4.3 Run `npm run -s familiar:audit` and confirm every coded string in `public/*.js` is covered by a criterion with a `- Fix:` line
    - **Result**: 30 error strings matched, 0 unknown
    - _Requirements: 3.7_
  - [x] 4.4 Checkpoint: all tests and checks pass
