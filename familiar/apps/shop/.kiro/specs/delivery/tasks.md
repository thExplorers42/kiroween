# Implementation Plan: Delivery

## Overview

Build step 2 of the Tallow & Wick checkout in vanilla JavaScript. The design uses JavaScript, so no language choice is needed. Work in this order:

1. Pure logic in `public/shop.js` first (error table, contact and address validation, postcode normalisation and classification, delivery pricing, the Europe/London cut-off check, `validateDelivery`, method switching, persistence), each piece covered by fast-check property tests in `tests/`.
2. Markup in `public/index.html` and styles in `public/styles.css`.
3. DOM wiring in `public/shop.js` that connects the pure functions to the markup, the Order_Summary delivery line, the Address_Fields hidden state, focus movement and `sessionStorage`.

Dependency on the cart spec: this spec extends the `shop.getOrderSummary()` and `shop.getOrderTotal()` accessors that the cart spec (task 6.6) creates, and implements the `setDeliveryCost(pence)` setter the cart design anticipates. Until this spec lands, `getOrderSummary().delivery` is `null`; afterwards it is always a number once step 2 opens. The cart's `#order-summary` markup, `renderOrderSummary` and `canContinue` must already exist. The payment spec reads the same accessors, so no payment-side change is needed.

Rules for every task:

- `package.json` test tooling (`fast-check`, a `test` script that runs `node --test tests/`) may already exist from the cart or payment spec. Add it only if absent, and do not duplicate or overwrite existing entries.
- Never edit generated Familiar files (`public/familiar.js`, `public/familiar.manifest.json`, `api/_familiar/`).
- Every coded error string in `public/*.js` must match a `requirements.md` criterion word for word, including the `- Fix:` and `- Field:` lines that follow it. The 10 codes are `email_required`, `invalid_email`, `delivery_name_required`, `address_required`, `town_required`, `postcode_required`, `invalid_postcode`, `non_uk_postcode`, `delivery_method_required` and `next_day_cutoff_passed`.
- Run `npm run familiar:check` after any edit to a spec file, and `npm run familiar:audit` after any edit to `public/*.js`.
- All `sessionStorage` access is wrapped in try/catch. Money is integer pence internally and formatted only at render time. No network call is made.
- Keep pure functions free of DOM access, and pass `now` in as a `Date` argument so tests control the clock. Export them through the existing guarded `module.exports`.
- Existing cart and payment code in `public/shop.js` and `public/pay.js` must keep working. Add to them; do not rewrite them.

## Tasks

- [x] 1. Set up test tooling and the delivery section of shop.js
  - [x] 1.1 Add test tooling if absent
    - Check `package.json`; add `fast-check` as a devDependency and a `test` script (`node --test tests/`) only if they are missing
    - Create `tests/` if it does not exist, for `*.test.mjs` files that import pure functions from `public/shop.js`
    - _Requirements: 10.6_

  - [x] 1.2 Add the delivery data tables to `public/shop.js`
    - Define the `DeliveryMethod` values (`tracked48`, `nextday`, `collect`), `DELIVERY_PRICE_PENCE` (395, 650, 0), `CUT_OFF_HOUR = 14`, `UK_POSTCODE_RE`, `NON_UK_POSTCODE_RE` and the fixed field order `#delivery-email`, `#delivery-name`, `#delivery-line1`, `#delivery-town`, `#delivery-postcode`, `#method-tracked48`
    - Add the 10 delivery coded strings to the `ErrorCode` messages table, copied verbatim from `requirements.md` (1.5, 1.6, 1.7, 2.4, 2.5, 3.4, 3.5, 3.6, 4.8, 5.4)
    - Define the default `DeliveryDetails` (empty fields, `method: "tracked48"`)
    - Export through the guarded `module.exports`; keep DOM access out of module scope
    - _Requirements: 1.5, 1.6, 1.7, 2.4, 2.5, 3.4, 3.5, 3.6, 4.2, 4.3, 4.4, 4.5, 4.8, 5.4, 5.6_

- [x] 2. Implement validation, postcode, pricing and cut-off logic
  - [x] 2.1 Implement the contact and address validators
    - `validateEmail` (trim; empty gives `email_required`; not in Email_Format gives `invalid_email`)
    - `validateFullName`, `validateAddressLine1` and `validateTown` (empty or whitespace only gives the matching code)
    - _Requirements: 1.4, 1.5, 1.6, 1.7, 2.4, 2.5_

  - [x]* 2.2 Write property test for email validity
    - **Property 1: Email validity is a three-way partition**
    - **Validates: Requirements 1.4, 1.5, 1.6**

  - [x]* 2.3 Write property test for full name validity
    - **Property 2: Full name validity follows whitespace content**
    - **Validates: Requirements 1.7**

  - [x]* 2.4 Write property test for address line 1 and town validity
    - **Property 3: Address line 1 and town validity follow whitespace content**
    - **Validates: Requirements 2.4, 2.5**

  - [x] 2.5 Implement the postcode functions
    - `normalisePostcode` (trim, remove all spaces, upper case), `classifyPostcode` (`uk`, `non_uk` or `invalid`) and `formatDisplayedPostcode` (one space before the final 3 characters)
    - `validatePostcode`: empty gives `postcode_required`, `invalid` gives `invalid_postcode`, `non_uk` gives `non_uk_postcode`
    - Format check only; no database lookup
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

  - [x]* 2.6 Write property test for postcode normalisation
    - **Property 4: Postcode normalisation is idempotent**
    - **Validates: Requirements 3.1**

  - [x]* 2.7 Write property test for postcode classification
    - **Property 5: Postcode classification is a total three-way partition**
    - **Validates: Requirements 3.1, 3.5, 3.6**

  - [x]* 2.8 Write property test for known UK postcodes
    - **Property 6: Known UK postcode samples are always classified "uk"**
    - **Validates: Requirements 3.2, 3.3**

  - [x]* 2.9 Write property test for the displayed postcode
    - **Property 7: Displayed postcode is a single canonical rendering**
    - **Validates: Requirements 3.2**

  - [x] 2.10 Implement delivery pricing, the cut-off check and the total
    - `deliveryPricePence`, `fieldsForMethod`, `getUkTimeParts` (through `Intl.DateTimeFormat` with `timeZone: "Europe/London"`, no hand-rolled offsets), `isNextDayAvailable` (strictly before 14:00:00), `restoreMethod` and `computeDeliveryTotal`
    - _Requirements: 4.2, 4.3, 4.4, 5.2, 5.3, 5.8, 6.7, 7.3, 7.6, 10.7_

  - [x]* 2.11 Write property test for delivery prices
    - **Property 9: Delivery price is a total function of the method, and determines the delivery line**
    - **Validates: Requirements 4.2, 4.3, 4.4, 6.7, 7.2, 7.4**
    - Test the price mapping here; the `setDeliveryCost` half is covered in task 3.11

  - [x]* 2.12 Write property test for the cut-off boundary
    - **Property 10: Next-day availability is a strict boundary at 14:00:00 Europe/London**
    - **Validates: Requirements 5.2, 5.3, 5.8**
    - Use fixed UTC instants, including the March and October clock-change weekends

  - [x]* 2.13 Write property test for restoring a past-cut-off method
    - **Property 18: Restoring a Next_Day selection past cut-off falls back to Tracked_48**
    - **Validates: Requirements 10.7**

  - [x]* 2.14 Write property test for the delivery total
    - **Property 14: Total always equals subtotal minus discount plus delivery**
    - **Validates: Requirements 7.3**

- [x] 3. Implement whole-step validation, method switching, persistence and accessors
  - [x] 3.1 Implement `validateDelivery` and `selectDeliveryMethod`
    - `validateDelivery(details, now)` checks the fields in the fixed order and skips address, town and postcode when `fieldsForMethod(method).address` is false; a missing method is reported at `#method-tracked48`; Next_Day at or after the cut-off gives `next_day_cutoff_passed` at `#method-nextday`
    - `selectDeliveryMethod(details, method, now)` returns the new details, or the unchanged details and `next_day_cutoff_passed` when Next_Day is chosen at or after the cut-off
    - _Requirements: 3.8, 4.8, 4.9, 5.4, 5.5, 5.6, 5.7, 6.3, 8.5, 8.6, 8.10_

  - [x]* 3.2 Write property test for address checks following the method
    - **Property 8: Required-field validation only applies while a field is displayed and required**
    - **Validates: Requirements 1.8, 2.1, 6.1, 6.2, 6.3, 3.8, 8.10**

  - [x]* 3.3 Write property test for `validateDelivery`
    - **Property 12: `validateDelivery` identifies the first invalid field in fixed DOM order, or allows**
    - **Validates: Requirements 4.8, 4.9, 5.7, 8.5, 8.6**

  - [x]* 3.4 Write property test for the cut-off rejection
    - **Property 11: Choosing or confirming Next_Day past cut-off is always rejected, leaving prior state unchanged**
    - **Validates: Requirements 5.4, 5.5, 5.6**

  - [x] 3.5 Keep typed address values across Click and collect
    - Make method switching leave `line1`, `town` and `postcode` untouched when switching to `collect` and back, and report no address Field_Errors while in the hidden state
    - _Requirements: 6.1, 6.3, 6.5_

  - [x]* 3.6 Write property test for the Click and collect round trip
    - **Property 13: Switching to Click_And_Collect and back restores exactly the prior Address_Fields values**
    - **Validates: Requirements 6.3, 6.5**

  - [x] 3.7 Implement serialization and storage wrappers
    - `serializeDeliveryDetails` and `deserializeDeliveryDetails` (null on parse failure or missing fields)
    - `saveDeliveryDetails` and `loadDeliveryDetails` with every `sessionStorage` call in try/catch, under a key separate from the cart's; an unparsable value gives the default details; a throwing storage keeps the in-memory state; a restored `nextday` goes through `restoreMethod`
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7_

  - [x]* 3.8 Write property test for the save and load round trip
    - **Property 15: Saving then loading Delivery_Details is a round trip**
    - **Validates: Requirements 10.2, 10.3, 10.6**

  - [x]* 3.9 Write property test for corrupt stored values
    - **Property 16: A corrupt stored value falls back to the default Delivery_Details**
    - **Validates: Requirements 10.5**

  - [x]* 3.10 Write property test for storage failures
    - **Property 17: Storage failures never lose in-memory Delivery_Details**
    - **Validates: Requirements 10.4**

  - [x] 3.11 Implement `setDeliveryCost` and extend the order accessors
    - Add `setDeliveryCost(pence)` to the cart's order state; `getOrderSummary()` returns `delivery` as a number once set, and `getOrderTotal()` is subtotal minus discount plus delivery
    - Keep the accessor shape the cart and payment specs already read: `{ subtotal, discount, delivery, total }` in pence
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.7_

  - [x]* 3.12 Write property test for `setDeliveryCost`
    - **Property 9: Delivery price is a total function of the method, and determines the delivery line**
    - **Validates: Requirements 6.7, 7.2, 7.4**
    - Check that `setDeliveryCost(deliveryPricePence(method))` makes `getOrderSummary().delivery` equal that price

- [x] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Build the delivery step markup and styles
  - [x] 5.1 Add `#step-delivery`, the Contact_Fields and the Address_Fields to `public/index.html`
    - `#step-delivery` with a focusable heading and the Step_Indicator "Step 2 of 4" with `aria-current="step"`
    - `#delivery-email` (`type="email"`, `inputmode="email"`, `autocomplete="email"`) and `#delivery-name` (`autocomplete="name"`), each with a visible label
    - `#delivery-address` holding `#delivery-line1` (`address-line1`), `#delivery-town` (`address-level2`) and `#delivery-postcode` (`postal-code`), each with a visible label, and the fixed text "United Kingdom"
    - A `field-error` element with a unique id for each input, referenced by `aria-describedby`; a polite live region for errors and one for "Address fields hidden" and "Address fields shown"
    - Each id appears once in the file
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 6.8, 8.1, 11.1, 11.6_

  - [x] 5.2 Add `#delivery-method`, the summary delivery line and the step buttons to `public/index.html`
    - Radio group `#delivery-method` with the visible group label "Delivery method" and radios `#method-tracked48` (default checked), `#method-nextday` and `#method-collect`, with the text and prices from Requirements 4.2 to 4.4, the Cut_Off_Notice, a slot for the Cut_Off_Flag and the Click and collect message
    - The delivery line and the total line in `#order-summary` for the delivery step, with the total labelled "Total" once step 2 is open, plus the Summary_Bar total and the Test_Mode notice in `#step-delivery`
    - `#delivery-back` labelled "Back to cart" and `#delivery-continue` labelled "Continue to payment", at the bottom of the step
    - Keep the `familiar` anchor comments in `requirements.md` pointing at ids that exist
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 6.4, 7.1, 7.5, 7.8, 7.9, 8.2_

  - [x] 5.3 Style the delivery step in `public/styles.css`
    - Single column at 390px with no horizontal scroll; Continue_Button full width at 390px; Summary_Bar below 900px
    - Inputs at least 17px, tap targets at least 44px (radios, buttons, Summary_Bar), and 24px by 24px clear space between targets
    - Field_Error colours `#a8321e` on `#fbeae4` with text, focus ring 3px `#c2552d` with 2px offset, Cut_Off_Flag styling, WCAG 2.2 AA contrast
    - Hiding and showing the Address_Fields and updating the Order_Summary use no animation under `prefers-reduced-motion`
    - _Requirements: 4.6, 7.8, 11.5, 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_

- [x] 6. Wire the delivery step in shop.js
  - [x] 6.1 Implement `renderFieldError` and `clearFieldError` for the delivery codes
    - Field_Error: unique id, class `field-error`, `aria-describedby` and `aria-invalid="true"` on the input, announce through the live region; clearing removes it and sets `aria-invalid="false"`
    - Show Wick's fix as the main message and the coded string behind an "original" button, reusing the cart's rendering where it exists
    - _Requirements: 2.6, 3.7, 11.1, 11.2, 11.3, 11.4, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

  - [x]* 6.2 Write property test for Field_Error rendering
    - **Property 19: Field_Error rendering is well-formed for every error code**
    - **Validates: Requirements 2.6, 3.7, 11.1, 11.2, 11.4**

  - [x] 6.3 Wire the Contact_Fields and Address_Fields handlers
    - On blur of `#delivery-email`, `#delivery-name`, `#delivery-line1` and `#delivery-town`, run the validator and show or clear the Field_Error; correcting a field clears its error
    - Update the in-memory Delivery_Details on input and call `saveDeliveryDetails`
    - _Requirements: 1.4, 1.5, 1.6, 1.7, 2.4, 2.5, 2.6, 10.1, 10.2, 11.4_

  - [x] 6.4 Wire the postcode field
    - On blur of `#delivery-postcode`, run `validatePostcode`; a `uk` result shows the Displayed_Postcode in the field and clears the error; other results show the matching Field_Error and keep the typed value
    - Skip every postcode check while Click_And_Collect is chosen
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

  - [x] 6.5 Wire the Delivery_Method radios, the cut-off and the Order_Summary
    - On change, call `selectDeliveryMethod` with the current time; on success call `setDeliveryCost(deliveryPricePence(method))` and re-render the Order_Summary and Summary_Bar in the same interaction; on a cut-off failure show `next_day_cutoff_passed` and leave the previous method and cost
    - Clear `delivery_method_required` when a method is chosen, and clear `next_day_cutoff_passed` when Tracked_48 or Click_And_Collect is chosen
    - Read UK_Time when the step opens, when the method changes and when Continue is activated; at or after 14:00 show the Cut_Off_Flag and set `aria-disabled="true"` on `#method-nextday`
    - `toggleAddressFields`: set or remove `hidden` on the Address_Fields, drop their errors, show the Click and collect message, announce "Address fields hidden" or "Address fields shown", and return focus to the activated radio when the fields reappear
    - Set Tracked_48 as the default and write its £3.95 to the Order_Summary when the step opens
    - _Requirements: 4.5, 4.7, 4.9, 5.2, 5.3, 5.4, 5.5, 5.7, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [x] 6.6 Wire Back and Continue navigation and the empty cart guard
    - Moving to step 2 focuses the `#step-delivery` heading; if the Cart_State has no items, move to `#step-cart` and focus its Empty_Cart_State heading instead, including after a reload
    - `#delivery-back` returns to `#step-cart` and keeps the Cart_State and every typed value
    - `#delivery-continue` calls `validateDelivery`; when blocked, stay on step 2, show a Field_Error for each invalid displayed field and focus the first one in page order; when allowed, move to `#step-payment` and focus its heading, with the same total the step ended on
    - Returning to step 2 shows the saved Delivery_Details
    - _Requirements: 7.7, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 9.1, 9.2, 9.3_

  - [x] 6.7 Wire persistence on load
    - Call `loadDeliveryDetails` on load and restore the Contact_Fields, Address_Fields and method; apply `restoreMethod` so a saved Next_Day past the cut-off becomes Tracked_48; an unparsable value shows the default step
    - Run `npm run familiar:audit` and fix any error string that does not match `requirements.md`
    - _Requirements: 9.3, 10.3, 10.4, 10.5, 10.6, 10.7_

  - [x]* 6.8 Write unit tests for examples and copy rules
    - Markup checks: labels, `autocomplete`, `type` and `inputmode`, the radio group label, option text and prices, Cut_Off_Notice, "United Kingdom", Step_Indicator and `aria-current`, the Test_Mode notice
    - Default load selects Tracked_48 and shows a £3.95 delivery line; the total line reads "Total"; the live region text "Address fields hidden" and "Address fields shown"
    - Fake-clock checks at 13:59:59 and 14:00:00 UK time for the Cut_Off_Flag and `aria-disabled`
    - Lint each `- Fix:` line in `requirements.md` for the 10 delivery codes: 2 sentences or fewer, no blame, no money joke or pressure, and not the error code as the main message
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 6.4, 6.8, 7.4, 7.5, 7.9, 8.1, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

- [x] 7. Update structure.md with the new ids
  - Edit `.kiro/steering/structure.md`: add the new input and control ids from the "Element ids used by this spec" section of `requirements.md` (`#delivery-email`, `#delivery-name`, `#delivery-line1`, `#delivery-town`, `#delivery-postcode`, `#method-tracked48`, `#method-nextday`, `#method-collect`, `#delivery-back`, `#delivery-continue`) next to the existing section ids line
  - Run `npm run familiar:check` afterwards
  - _Requirements: 1.1, 2.1, 4.1, 8.2_

- [x] 8. Final checkpoint - Ensure all tests pass
  - Run `npm run familiar:check` and `npm run familiar:audit`, then ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests live in separate files under `tests/`, one file per task, so they can run alongside implementation tasks
- Property tests validate universal correctness properties; unit tests validate examples and copy rules
- Property 9 has two tasks: 2.11 covers the price mapping and 3.12 covers the `setDeliveryCost` link, because the setter arrives later
- This spec depends on the cart spec: `shop.getOrderSummary()`, `shop.getOrderTotal()`, `renderOrderSummary` and `#order-summary` must exist before tasks 3.11 and 6.5
- Visual requirements (layout at 390px, focus ring, contrast, reduced motion, tap targets) are not covered by automated tests; they are handled by the styles in task 5.3

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "5.1", "7"] },
    { "id": 2, "tasks": ["2.1", "5.2"] },
    { "id": 3, "tasks": ["2.2", "2.3", "2.4", "2.5", "5.3"] },
    { "id": 4, "tasks": ["2.6", "2.7", "2.8", "2.9", "2.10"] },
    { "id": 5, "tasks": ["2.11", "2.12", "2.13", "2.14", "3.1"] },
    { "id": 6, "tasks": ["3.2", "3.3", "3.4", "3.5"] },
    { "id": 7, "tasks": ["3.6", "3.7"] },
    { "id": 8, "tasks": ["3.8", "3.9", "3.10", "3.11"] },
    { "id": 9, "tasks": ["3.12", "4"] },
    { "id": 10, "tasks": ["6.1"] },
    { "id": 11, "tasks": ["6.2", "6.3"] },
    { "id": 12, "tasks": ["6.4"] },
    { "id": 13, "tasks": ["6.5"] },
    { "id": 14, "tasks": ["6.6"] },
    { "id": 15, "tasks": ["6.7"] },
    { "id": 16, "tasks": ["6.8"] },
    { "id": 17, "tasks": ["8"] }
  ]
}
```
