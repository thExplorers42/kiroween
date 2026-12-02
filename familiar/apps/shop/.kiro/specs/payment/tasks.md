# Implementation Plan: Payment

## Overview

Build step 3 of the Tallow & Wick checkout in vanilla JavaScript. Pure logic (formatting, validation, processor lookup) goes into `public/pay.js` first and is covered by fast-check property tests. Markup and styles follow, then `shop.js` hooks, then the DOM wiring that connects everything. `processing_error` (card 4000 0000 0000 0119) is deliberately not handled: do not add a branch, copy or test for it. Do not edit generated Familiar files (`public/familiar.js`, `public/familiar.manifest.json`, `api/_familiar/`).

Every coded error string in `public/pay.js` must match a `requirements.md` criterion word for word (`npm run familiar:audit` checks this).

## Tasks

- [x] 1. Set up test tooling and the pay.js skeleton
  - [x] 1.1 Add test tooling
    - Add `fast-check` as a devDependency and a `test` script (`node --test tests/`) to `package.json`
    - Create `tests/` for `*.test.mjs` files that import the pure functions from `public/pay.js`
    - _Requirements: 4.1, 9.5_

  - [x] 1.2 Create `public/pay.js` skeleton with data tables
    - Define the `ErrorCode` messages table with the coded strings copied verbatim from `requirements.md` (4.3 to 4.5, 5.3, 5.4, 6.4, 7.1, 10.8, 11.1, 12.1, 13.1, 14.1)
    - Define `TEST_CARD_TABLE` for the six test cards in 3.2 to 3.7; leave 4000 0000 0000 0119 out
    - Export pure functions for Node tests through a guarded `module.exports`, keeping DOM access out of module scope
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 9.5, 11.1, 12.1, 13.1, 14.1_

- [x] 2. Implement formatting and validation
  - [x] 2.1 Implement input formatters
    - `formatCardNumber`: digits only, groups of 4 separated by spaces
    - `formatExpiry`: digits only, "/" after the second digit, max 4 digits
    - `digitsOnly` helper for the security code
    - _Requirements: 1.4, 1.5, 6.3_

  - [x]* 2.2 Write property tests for formatters
    - **Property 1: Card number formatting preserves digits and groups in fours**
    - **Property 2: Expiry formatting inserts the separator after two digits and is reversible**
    - **Validates: Requirements 1.4, 1.5**

  - [x] 2.3 Implement `validateCardNumber`
    - Empty gives `card_number_required`; under 13 or over 19 digits gives `incomplete_number`; Luhn failure gives `invalid_number`
    - Return `{ valid:false, code, field:"#card-number" }`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [x]* 2.4 Write property tests for card number validation
    - **Property 3: Card number length determines completeness**
    - **Property 4: Luhn check determines validity for complete-length numbers**
    - **Validates: Requirements 4.1, 4.2, 4.4, 4.5**

  - [x] 2.5 Implement `validateExpiry(raw, now)`
    - Empty or not MM/YY with month 01 to 12 gives `invalid_expiry`
    - Last day of the expiry month before `now` gives `expired_date`
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [x]* 2.6 Write property tests for expiry validation
    - **Property 5: Expiry format and month range determine validity**
    - **Property 6: Expiry date comparison determines expiration**
    - **Validates: Requirements 5.1, 5.2, 5.3, 5.4**

  - [x] 2.7 Implement `cvcLength` and `validateCvc`
    - 4 digits when the card number starts with 34 or 37, otherwise 3
    - Wrong length or non-digits gives `invalid_cvc`
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x]* 2.8 Write property tests for security code rules
    - **Property 7: CVC length requirement follows the card prefix, and mismatches are rejected**
    - **Property 8: Security code input keeps only digits**
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4**

  - [x] 2.9 Implement `validateName` and `validateCardFields`
    - Empty or whitespace-only name gives `name_required`
    - `validateCardFields` returns results in field order: number, expiry, CVC, name
    - _Requirements: 7.1, 8.4_

  - [x]* 2.10 Write property test for name validation
    - **Property 9: Name validity follows whitespace content**
    - **Validates: Requirements 7.1**

- [x] 3. Implement the Test_Processor
  - [x] 3.1 Implement `lookupProcessorResult` and `processPayment`
    - Table hit returns the listed outcome; any other number returns success
    - `processPayment` returns a Promise with a short simulated delay and makes no network call
    - _Requirements: 9.1, 9.5, 9.6_

  - [x]* 3.2 Write property test for processor lookup
    - **Property 11: Processor result lookup is a total, table-first function**
    - **Validates: Requirements 9.5, 9.6**

- [x] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Build the payment step markup and styles
  - [x] 5.1 Add `#step-payment` and `#card-fields` to `public/index.html`
    - Inputs `#card-number`, `#card-expiry`, `#card-cvc`, `#card-name` with visible labels
    - `autocomplete` values `cc-number`, `cc-exp`, `cc-csc`, `cc-name`; `inputmode="numeric"` where it applies
    - One full-width Pay_Button at the bottom of the step, labelled with the total
    - A `field-error` element with a unique id per input, plus a live region
    - _Requirements: 1.1, 1.2, 1.3, 1.7, 8.1, 8.3, 16.2_

  - [x] 5.2 Add `#order-summary`, test mode notice and `#test-cards` to `public/index.html`
    - Summary rows: subtotal, delivery, discount, total, in a collapsible bar at the top of the step
    - Notice that the checkout is in test mode and no real card is charged
    - Test_Card_List with the six cards, their outcomes, and the note that any future expiry and any 3 digits work; each card is a button
    - _Requirements: 2.1, 2.3, 2.4, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9_

  - [x] 5.3 Add the Bank_Check_Dialog markup to `public/index.html`
    - A `dialog` or `role="dialog"` element with explanation text, "Complete check" and "Cancel" buttons
    - _Requirements: 10.2, 10.3_

  - [x] 5.4 Style the payment step in `public/styles.css`
    - Input font size of at least 17px, tap targets of at least 44px, no horizontal scroll at 390px
    - Field_Error colours `#a8321e` on `#fbeae4` with text, focus ring 3px `#c2552d` with 2px offset
    - Dialog fits 390px; no animation under `prefers-reduced-motion`
    - _Requirements: 1.6, 8.6, 10.9, 17.1, 17.2, 17.3, 17.4_

- [x] 6. Add payment hooks to shop.js
  - [x] 6.1 Expose total accessors and step 4 navigation in `public/shop.js`
    - `getOrderTotal()`, `getOrderSummary()`, `advanceToConfirmation(orderNumber)`
    - Step 3 shows the same total as the end of step 2
    - _Requirements: 2.1, 2.2, 9.3_

- [x] 7. Wire the payment step in pay.js
  - [x] 7.1 Wire field events and test card activation
    - Format on input, validate on blur, filter the security code to digits
    - Activating a test card copies its number into `#card-number`
    - Re-validate the security code when the card number change alters the required CVC length
    - _Requirements: 1.4, 1.5, 3.8, 4.1, 5.1, 6.3, 6.5_

  - [x] 7.2 Implement `renderFieldError` and `clearFieldError`
    - Set `aria-describedby` and `aria-invalid="true"`, announce through the live region, clear and set `aria-invalid="false"` on correction
    - Show Wick's fix as the main message and the coded string behind an "original" button
    - _Requirements: 8.1, 8.2, 8.3, 8.5, 15.1_

  - [x]* 7.3 Write property test for error rendering
    - **Property 10: Field_Error rendering is well-formed for every error code**
    - **Validates: Requirements 8.1, 8.2**

  - [x] 7.4 Implement the Pay_Button flow
    - Validate all fields and focus the first invalid one
    - Disable the button and show a processing status; ignore repeat activations while processing
    - On success clear card number, expiry and CVC from memory and `sessionStorage`, then advance to step 4 with an order number
    - Keep card data out of `sessionStorage`; wrap storage access in try/catch
    - _Requirements: 8.4, 9.1, 9.2, 9.3, 9.4, 9.7, 16.1, 16.3_

  - [x] 7.5 Handle processor error results
    - Show the Field_Error for `card_declined`, `expired_card` and `incorrect_cvc`
    - Keep all fields except the CVC, re-enable the Pay_Button, stay on step 3, focus the named field
    - Clear the CVC field for `incorrect_cvc`
    - Add no handling for `unknown_error`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 12.1, 13.1, 14.1, 14.2, 15.6_

  - [x] 7.6 Implement the Bank_Check_Dialog behaviour
    - Open for card 4000 0027 6000 3184; trap focus, mark the rest inert, Escape means Cancel
    - "Complete check" resolves success and advances to step 4; Cancel shows `authentication_failed`
    - Return focus to the Pay_Button on close
    - _Requirements: 10.1, 10.4, 10.5, 10.6, 10.7, 10.8_

  - [x]* 7.7 Write property tests for card data handling
    - **Property 12: Successful payment clears card secrets from memory and storage**
    - **Property 13: Card secrets are never persisted to storage**
    - **Validates: Requirements 9.4, 16.1**

  - [x]* 7.8 Write property test for processor error state
    - **Property 14: A processor error preserves non-secret fields, clears the CVC, and re-enables payment**
    - **Validates: Requirements 11.2, 11.3, 14.2**

  - [x]* 7.9 Write unit tests for examples and copy rules
    - One example per `TEST_CARD_TABLE` row with the exact message
    - Double activation starts one `processPayment` call; `sessionStorage` that throws does not break payment
    - Lint each `- Fix:` line in `requirements.md`: 2 sentences or fewer, no blame or fraud wording, processor errors say nothing was charged
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 9.7, 11.1, 12.1, 13.1, 14.1, 15.2, 15.3, 15.4, 15.5, 15.6, 16.3_

- [x] 8. Final checkpoint - Ensure all tests pass
  - Run `npm run familiar:audit`, then ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Property tests live in separate files under `tests/`, one file per task, so they can run in parallel with implementation tasks
- `processing_error` is intentionally unspecified: Familiar's rewrite endpoint covers it

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "5.1"] },
    { "id": 2, "tasks": ["2.1", "5.2", "6.1"] },
    { "id": 3, "tasks": ["2.3", "5.3", "2.2"] },
    { "id": 4, "tasks": ["2.5", "5.4", "2.4"] },
    { "id": 5, "tasks": ["2.7", "2.6"] },
    { "id": 6, "tasks": ["2.9", "2.8"] },
    { "id": 7, "tasks": ["3.1", "2.10"] },
    { "id": 8, "tasks": ["3.2"] },
    { "id": 9, "tasks": ["4"] },
    { "id": 10, "tasks": ["7.1"] },
    { "id": 11, "tasks": ["7.2"] },
    { "id": 12, "tasks": ["7.3", "7.4"] },
    { "id": 13, "tasks": ["7.5"] },
    { "id": 14, "tasks": ["7.6"] },
    { "id": 15, "tasks": ["7.7", "7.8", "7.9"] },
    { "id": 16, "tasks": ["8"] }
  ]
}
```
