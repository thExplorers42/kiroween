# Implementation Plan: Cart

## Overview

Build step 1 of the Tallow & Wick checkout in vanilla JavaScript. The design uses JavaScript, so no language choice is needed. Work in this order:

1. Pure logic in `public/shop.js` first (catalogue, quantity, gift note, discount, pricing in integer pence, cart state, persistence), each piece covered by fast-check property tests in `tests/`.
2. Markup in `public/index.html` and styles in `public/styles.css`.
3. DOM wiring in `public/shop.js` that connects the pure functions to the markup, the Summary_Bar, focus movement and `sessionStorage`.

Rules for every task:

- `package.json` test tooling (`fast-check`, a `test` script that runs `node --test tests/`) may already exist from the payment spec. Add it only if absent, and do not duplicate or overwrite existing entries.
- Never edit generated Familiar files (`public/familiar.js`, `public/familiar.manifest.json`, `api/_familiar/`).
- Every coded error string in `public/*.js` must match a `requirements.md` criterion word for word, including the `- Fix:` and `- Field:` lines that follow it. The 8 codes are `quantity_limit`, `out_of_stock`, `invalid_quantity`, `gift_note_too_long`, `code_required`, `invalid_code`, `code_expired` and `empty_cart`.
- Run `npm run familiar:check` after any edit to a spec file, and `npm run familiar:audit` after any edit to `public/*.js`.
- All `sessionStorage` access is wrapped in try/catch. Money is integer pence internally and formatted only at render time. No network call is made.
- Keep pure functions free of DOM access so Node tests can import them through a guarded `module.exports`.

## Tasks

- [ ] 1. Set up test tooling and the shop.js skeleton
  - [ ] 1.1 Add test tooling if absent
    - Check `package.json`; add `fast-check` as a devDependency and a `test` script (`node --test tests/`) only if they are missing
    - Create `tests/` if it does not exist, for `*.test.mjs` files that import pure functions from `public/shop.js`
    - _Requirements: 8.6_

  - [ ] 1.2 Create the `public/shop.js` skeleton with data tables
    - Define `CATALOGUE` for Fig_And_Cedar, Pepper_And_Amber and Winter_Pear (ids, names, scent notes, burn hours 40/55/35, pence 1800/2200/1650, stock 10/6/4, quantity input ids)
    - Define the `ErrorCode` messages table with the 8 coded strings copied verbatim from `requirements.md` (2.8, 2.9, 2.10, 3.8, 4.5, 5.7, 5.8, 5.9)
    - Define `DISCOUNT_RATE`, `KNOWN_CODES` (`haunt10` active, `waxoff15` expired) and `MAX_QUANTITY = 6`
    - Export pure functions through a guarded `module.exports`; keep DOM access out of module scope
    - _Requirements: 1.1, 1.2, 2.8, 2.9, 2.10, 3.8, 4.5, 5.7, 5.8, 5.9_

- [ ] 2. Implement catalogue, quantity, gift note, discount and pricing logic
  - [ ] 2.1 Implement formatters and the catalogue accessor
    - `getCatalogue`, `formatBurnTime` (for example "40 hours"), `formatMoney` (GBP, two decimals), and a line total helper (`pricePence * quantity`)
    - _Requirements: 1.2, 1.5, 1.8, 6.11_

  - [ ]* 2.2 Write property test for catalogue rendering fields
    - **Property 1: Catalogue rendering shows every required field**
    - **Validates: Requirements 1.2, 1.8**

  - [ ]* 2.3 Write property test for line totals
    - **Property 2: Line total is price times quantity**
    - **Validates: Requirements 1.5**

  - [ ]* 2.4 Write property test for money formatting
    - **Property 15: Money is always formatted with exactly two decimal places**
    - **Validates: Requirements 6.11**

  - [ ] 2.5 Implement `parseQuantityInput` and `clampQuantity`
    - Empty, zero, negative or non-whole input gives `invalid_quantity`
    - Above 6 gives `quantity_limit` and 6; above stock when stock is below 6 gives `out_of_stock` and the stock value
    - Use the same clamp for live edits and for values restored from storage
    - _Requirements: 2.1, 2.5, 2.6, 2.8, 2.9, 2.10, 8.7_

  - [ ]* 2.6 Write property test for quantity clamping
    - **Property 3: Quantity is clamped to between 1 and the lesser of Max_Quantity and Stock**
    - **Validates: Requirements 2.1, 2.5, 2.6, 2.8, 2.9, 8.7**

  - [ ]* 2.7 Write property test for raw quantity input
    - **Property 4: Raw quantity input is valid if and only if it is a positive whole number**
    - **Validates: Requirements 2.10**

  - [ ] 2.8 Implement `validateGiftNote` and `giftNoteCounterText`
    - Valid for 0 to 150 characters; over 150 gives `gift_note_too_long`
    - Counter text in the form "12 / 150", counting characters of the input
    - _Requirements: 4.2, 4.3, 4.5_

  - [ ]* 2.9 Write property test for the gift note counter
    - **Property 9: Gift note counter reflects exact character count**
    - **Validates: Requirements 4.3**

  - [ ]* 2.10 Write property test for gift note validity
    - **Property 10: Gift note validity follows the 150-character boundary**
    - **Validates: Requirements 4.2, 4.5**

  - [ ] 2.11 Implement discount matching and pricing functions
    - `normalizeCode` (trim, lower-case) and `matchDiscountCode` returning `code_required`, `invalid_code`, `code_expired` or `applied`
    - `computeSubtotal`, `computeDiscountAmount` (`Math.floor(subtotal * 0.10 + 0.5)`, 0 when not applied) and `computeTotal` (subtotal minus discount), all in integer pence
    - _Requirements: 5.2, 5.3, 5.7, 5.8, 5.9, 6.12_

  - [ ]* 2.12 Write property test for discount code matching
    - **Property 11: Discount code matching is case- and whitespace-insensitive and total**
    - **Validates: Requirements 5.2, 5.7, 5.8, 5.9**

  - [ ]* 2.13 Write property test for the discount amount
    - **Property 12: Discount amount is always 10% of the current subtotal, rounded half up, and never negative**
    - **Validates: Requirements 5.3, 5.5, 5.6**

  - [ ]* 2.14 Write property test for the total
    - **Property 13: Total equals subtotal minus discount amount**
    - **Validates: Requirements 6.12**

- [ ] 3. Implement cart state, navigation guard and persistence
  - [ ] 3.1 Implement cart state operations
    - Pure helpers for setting a quantity (an invalid edit leaves the stored quantity unchanged), removing an item, restoring the 3 default items, applying a discount (a failed attempt leaves `discountCode` unchanged) and removing the discount
    - Helpers for minus button disabled (quantity is 1) and Continue_Button disabled (no items)
    - _Requirements: 2.6, 2.7, 2.11, 3.2, 3.5, 3.6, 3.7, 3.9, 5.5, 5.6, 5.10_

  - [ ]* 3.2 Write property test for invalid quantity edits
    - **Property 5: An invalid quantity edit never changes the stored quantity**
    - **Validates: Requirements 2.11**

  - [ ]* 3.3 Write property test for the minus button state
    - **Property 6: The minus button is disabled exactly at quantity 1**
    - **Validates: Requirements 2.7**

  - [ ]* 3.4 Write property test for removing an item
    - **Property 7: Removing a Cart_Item removes exactly that item and recalculates the summary**
    - **Validates: Requirements 3.2**

  - [ ]* 3.5 Write property test for the Continue_Button state
    - **Property 8: Continue_Button is disabled exactly when the cart is empty**
    - **Validates: Requirements 3.7, 3.9**

  - [ ]* 3.6 Write property test for failed discount attempts
    - **Property 14: An invalid discount attempt never changes a previously applied discount**
    - **Validates: Requirements 5.10**

  - [ ] 3.7 Implement `canContinue`
    - Allowed only when items exist and no field is invalid
    - When blocked, name the first invalid field in the order quantity, gift note, discount, then `#cart-continue` for an empty cart
    - _Requirements: 3.8, 7.2, 7.4, 9.4_

  - [ ]* 3.8 Write property test for the navigation guard
    - **Property 16: Continuing is allowed if and only if the cart is non-empty and no field is invalid**
    - **Validates: Requirements 7.2, 7.4, 9.4**

  - [ ] 3.9 Implement serialization and storage wrappers
    - `serializeCartState` and `deserializeCartState` (null on parse failure or missing fields), restoring with the same clamp as live edits
    - `saveCartState` and `loadCartState` with every `sessionStorage` call in try/catch; an unparsable value gives the default cart; a throwing storage keeps in-memory state
    - _Requirements: 4.7, 5.12, 7.5, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [ ]* 3.10 Write property test for the save and load round trip
    - **Property 17: Saving then loading a Cart_State is a round trip**
    - **Validates: Requirements 8.3, 8.6, 4.7, 5.12, 7.5**

  - [ ]* 3.11 Write property test for corrupt stored values
    - **Property 18: A corrupt stored value falls back to the default cart**
    - **Validates: Requirements 8.5**

  - [ ]* 3.12 Write property test for storage failures
    - **Property 19: Storage failures never lose in-memory state**
    - **Validates: Requirements 8.2, 8.4**

- [ ] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Build the cart step markup and styles
  - [ ] 5.1 Add `#step-cart`, `#cart-items`, `#cart-empty`, `#gift-note` and `#discount` to `public/index.html`
    - Three Cart_Items with a CSS-only Candle_Jar (`aria-hidden="true"`, no image), name, scent notes, burn time, price and line total
    - Quantity_Stepper with minus and plus buttons and inputs `#qty-fig-cedar`, `#qty-pepper-amber`, `#qty-winter-pear`, with the accessible labels from Requirements 2.3, 2.4 and 3.1
    - Remove_Button per item; Empty_Cart_State with heading "Your cart is empty" and an "Add the candles back" button
    - `#gift-note-input` with the visible label "Gift note (optional)" and `#gift-note-count`; `#discount-code` with the visible label "Discount code", `#discount-apply` and `#discount-remove`
    - A `field-error` element with a unique id for each input, referenced by `aria-describedby`; live regions for errors, the counter and "Discount applied"
    - Each id appears once in the file
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.2, 2.3, 2.4, 3.1, 3.4, 4.1, 4.3, 5.1, 9.1, 11.6_

  - [ ] 5.2 Add `#order-summary`, the test mode notice and `#cart-continue` to `public/index.html`
    - Summary rows for subtotal, discount, delivery (placeholder "Calculated in step 2") and a total labelled "Total before delivery"
    - Summary_Bar as a button with `aria-expanded`, showing the total while collapsed
    - A notice that the checkout is in test mode and no real card is charged
    - `#cart-continue` labelled "Continue to delivery", full width at the bottom of the step
    - Keep the `familiar` anchor comments in `requirements.md` pointing at ids that exist
    - _Requirements: 6.1, 6.2, 6.3, 6.5, 6.6, 6.9, 6.13, 7.1_

  - [ ] 5.3 Style the cart step in `public/styles.css`
    - Single column at 390px with no horizontal scroll; sticky Order_Summary column at 900px and wider; Summary_Bar below 900px
    - Inputs at least 17px, tap targets at least 44px (stepper buttons, Apply_Button, Summary_Bar, Continue_Button)
    - Field_Error colours `#a8321e` on `#fbeae4` with text, focus ring 3px `#c2552d` with 2px offset, CSS Candle_Jar, WCAG 2.2 AA contrast
    - No animation for the Summary_Bar or totals under `prefers-reduced-motion`
    - _Requirements: 1.3, 1.7, 2.2, 4.8, 5.13, 6.4, 6.5, 6.9, 7.1, 9.6, 11.1, 11.2, 11.3, 11.4, 11.5_

- [ ] 6. Wire the cart step in shop.js
  - [ ] 6.1 Implement `renderFieldError`, `clearFieldError` and `renderOrderSummary`
    - Field_Error: unique id, class `field-error`, `aria-describedby` and `aria-invalid="true"` on the input, announce through the live region; clearing removes it and sets `aria-invalid="false"`
    - Show Wick's fix as the main message and the coded string behind an "original" button
    - `renderOrderSummary` shows subtotal, negative discount, delivery line, total and the Summary_Bar total, updating in the same interaction as each cart change
    - _Requirements: 1.6, 6.1, 6.2, 6.3, 6.10, 6.11, 9.1, 9.2, 9.3, 9.5, 10.1_

  - [ ]* 6.2 Write property test for Field_Error rendering
    - **Property 20: Field_Error rendering is well-formed for every error code**
    - **Validates: Requirements 9.1, 9.2, 9.5, 2.12, 4.6, 5.11**

  - [ ] 6.3 Wire the Quantity_Stepper, Remove_Button and empty cart
    - Plus and minus buttons, typed input, `aria-disabled` on minus at quantity 1, line total updates, last valid quantity kept on error and error cleared on correction
    - Remove moves focus to the next Cart_Item or the Empty_Cart_State heading; "Add the candles back" restores 3 items and clears the `empty_cart` error; Continue_Button `aria-disabled` follows the cart
    - _Requirements: 1.6, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9_

  - [ ] 6.4 Wire the Gift_Note
    - Update the Character_Counter on input; announce the count through a polite live region at most once per second
    - Show or clear `gift_note_too_long` as the length crosses 150; keep the note in Cart_State
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

  - [ ] 6.5 Wire the Discount_Section
    - Apply_Button uses `matchDiscountCode`; applying HAUNT10 shows the code, the Remove_Discount_Button and announces "Discount applied"
    - Errors leave an existing discount unchanged; correcting the input clears the error; changing quantities recalculates the discount
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 5.12_

  - [ ] 6.6 Wire the Summary_Bar and expose accessors
    - Toggle `aria-expanded` on activation; collapsed state shows the total
    - Expose `getOrderTotal()` and `getOrderSummary()` (pence, `delivery` null until step 2 sets it) for the delivery and payment steps, matching the accessors the payment spec reads
    - _Requirements: 6.5, 6.6, 6.7, 6.8, 6.12_

  - [ ] 6.7 Wire Continue_Button navigation and persistence
    - Continue calls `canContinue`: when allowed, move to `#step-delivery` and focus its heading; when blocked, stay on step 1 and focus the first invalid field, or show `empty_cart` for an empty cart
    - Call `saveCartState` on every Cart_State change and `loadCartState` on load; returning from a later step shows the saved state
    - Run `npm run familiar:audit` and fix any error string that does not match `requirements.md`
    - _Requirements: 3.8, 7.2, 7.3, 7.4, 7.5, 8.2, 8.3, 8.4, 8.5, 9.4_

  - [ ]* 6.8 Write unit tests for examples and copy rules
    - Default load shows 3 items at quantity 1; Candle_Jar has `aria-hidden="true"` and no image; accessible labels per candle name
    - Empty cart shows £0.00 for subtotal and total; Delivery_Placeholder and "Total before delivery" appear before step 2; the test mode notice is present
    - Gift note announcement throttled to once per second with a fake timer; "Discount applied" announced
    - Lint each `- Fix:` line in `requirements.md`: 2 sentences or fewer, no blame, no money joke or pressure, and not the error code as the main message
    - _Requirements: 1.1, 1.3, 1.4, 2.3, 2.4, 3.1, 3.4, 3.6, 4.4, 5.4, 6.2, 6.3, 6.13, 10.2, 10.3, 10.4, 10.5, 10.6_

- [ ] 7. Update structure.md with the new section ids
  - Edit `.kiro/steering/structure.md`: add `#cart-empty` and `#gift-note` to the "Section ids used as ghost anchors" line, as listed in the "Element ids used by this spec" section of `requirements.md`
  - Run `npm run familiar:check` afterwards
  - _Requirements: 3.4, 4.1_

- [ ] 8. Final checkpoint - Ensure all tests pass
  - Run `npm run familiar:check` and `npm run familiar:audit`, then ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests live in separate files under `tests/`, one file per task, so they can run alongside implementation tasks
- Property tests validate universal correctness properties; unit tests validate examples and copy rules
- Visual requirements (layout at 390px, focus ring, contrast, reduced motion, tap targets) are not covered by automated tests; they are handled by the styles in task 5.3

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "5.1", "7"] },
    { "id": 2, "tasks": ["2.1", "5.2"] },
    { "id": 3, "tasks": ["2.2", "2.3", "2.4", "2.5", "5.3"] },
    { "id": 4, "tasks": ["2.6", "2.7", "2.8"] },
    { "id": 5, "tasks": ["2.9", "2.10", "2.11"] },
    { "id": 6, "tasks": ["2.12", "2.13", "2.14", "3.1"] },
    { "id": 7, "tasks": ["3.2", "3.3", "3.4", "3.5", "3.6", "3.7"] },
    { "id": 8, "tasks": ["3.8", "3.9"] },
    { "id": 9, "tasks": ["3.10", "3.11", "3.12"] },
    { "id": 10, "tasks": ["4"] },
    { "id": 11, "tasks": ["6.1"] },
    { "id": 12, "tasks": ["6.2", "6.3"] },
    { "id": 13, "tasks": ["6.4"] },
    { "id": 14, "tasks": ["6.5"] },
    { "id": 15, "tasks": ["6.6"] },
    { "id": 16, "tasks": ["6.7"] },
    { "id": 17, "tasks": ["6.8"] },
    { "id": 18, "tasks": ["8"] }
  ]
}
```
