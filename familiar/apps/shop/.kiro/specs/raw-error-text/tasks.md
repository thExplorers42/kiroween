# Implementation Plan

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Error elements hold exactly the coded string
  - **CRITICAL**: This test MUST FAIL on unfixed code. Failure confirms the bug exists.
  - **DO NOT attempt to fix the test or the code when it fails**
  - **GOAL**: Surface counterexamples showing `.field-error` holds fix text, an `original` button and a hidden code element
  - **Scoped PBT Approach**: Use `fast-check` over every code in the `ERRORS` tables of `public/shop.js` (cart, discount, delivery) and `public/pay.js` (payment)
  - Create `tests/raw-error-text.test.mjs` using the loaders in `tests/helpers/load.mjs` and `tests/helpers/pay.mjs`
  - Assert for each code: `el.textContent === ERRORS[code].message`, `el.children.length === 0`, and the live region (`cart-live`, `delivery-live` or `pay-live`) text equals the message
  - Include a case for `renderRawError` that asserts the processor text is rendered as is (expected to PASS on unfixed code, since it is outside the bug condition)
  - Run `node --test tests/raw-error-text.test.mjs` on UNFIXED code
  - **EXPECTED OUTCOME**: Test FAILS (this proves the bug exists)
  - Document counterexamples, for example `quantity_limit` text is `Type a number from 1 to 6, ... original` with `span`, `button` and `code` children
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 2.1, 2.2, 2.3, 2.4, 2.6_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 3: Preservation** - Error plumbing and non-error behaviour unchanged
  - **IMPORTANT**: Follow observation-first methodology
  - Observe on UNFIXED code: element id is `<fieldId>-error`, class includes `field-error`, `aria-describedby` contains the id, `aria-invalid="true"` is set (not for `BUTTON` targets), clearing removes the element and restores `aria-invalid="false"`
  - Observe on UNFIXED code: at most one `.field-error` per field after repeated render and clear calls, focus goes to the first invalid field in `DELIVERY_FIELD_ORDER` and the payment field order
  - Add these as `fast-check` properties in `tests/raw-error-text-preservation.test.mjs`, asserting nothing about the element's text content
  - Run `npm test` and the new file on UNFIXED code
  - **EXPECTED OUTCOME**: Tests PASS (this confirms baseline behaviour to preserve)
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

- [x] 3. Fix for in-app fix copy rendered in `.field-error` elements

  - [x] 3.1 Add `tests/helpers/fixes.mjs`
    - Export `readFixes(spec)` that parses `.kiro/specs/{cart,delivery,payment}/requirements.md` and returns `[{ message, fix }]`, pairing each quoted coded string with the `- Fix:` line under it
    - _Requirements: 2.7, 2.8_

  - [x] 3.2 Fix `public/shop.js`
    - In `renderFieldError` (around lines 622-672) replace the `.field-error__fix` span, `original` button and hidden code element with `el.textContent = entry.message;`
    - Keep `className`, `id`, `data-code`, slot placement, `aria-describedby`, `aria-invalid` and `errors[fieldId] = code`
    - Call `announce(entry.message, entry.live)`
    - Delete the `fix` field from every cart, discount and delivery entry in `ERRORS` and update the comment above it to say fix copy lives in `requirements.md`
    - Do not change any coded `message` string
    - _Bug_Condition: isBugCondition(input) where el.textContent != entry.message OR el.children.length > 0 OR live region text != entry.message_
    - _Expected_Behavior: el.textContent == entry.message, no children, live region equals entry.message_
    - _Preservation: id, class, placement, aria attributes, clearing, focus order, summary, storage_
    - _Requirements: 2.1, 2.2, 2.4, 2.6, 2.7, 3.1, 3.2, 3.3, 3.5_

  - [x] 3.3 Fix `public/pay.js`
    - Simplify `buildError(fieldId, text)` to create `<p class="field-error" id=...>` with `textContent = text`, and remove the toggle, code element and `field-error--raw` branches
    - `renderFieldError` calls `buildError(fieldId, entry.message)` and `announce(entry.message)`
    - `renderRawError` calls `buildError(fieldId, raw)` and keeps `announce(raw)` and the `'raw'` tag
    - Delete the `fix` field from every `ERRORS` entry (lines 12-100) and update the comment
    - _Bug_Condition: isBugCondition(input) for source 'payment'_
    - _Expected_Behavior: el.textContent == entry.message, no children, pay-live equals entry.message_
    - _Preservation: processor, 3-D Secure, card formatting, focus order unchanged_
    - _Requirements: 2.3, 2.4, 2.6, 2.7, 3.1, 3.2, 3.3, 3.5, 3.7_

  - [x] 3.4 Remove dead CSS from `public/styles.css`
    - Delete `.field-error::before { content: "Fix: " }`, `.field-error__original-btn`, `.field-error__original`, `.field-error__original[hidden]` and `.field-error--raw::before` (around lines 147-157 and 301)
    - Keep the base `.field-error` colour, size and spacing so AA contrast is unchanged
    - _Requirements: 2.4, 3.9_

  - [x] 3.5 Migrate existing tests to the coded string
    - `tests/dom.test.mjs` lines 20-22: assert `textContent === message`, no children, `cart-live` equals message
    - `tests/dom.test.mjs` lines 185-190: check each message is in `requirements.md` followed by a `- Fix:` line via `readFixes`, run the sentence-count and banned-word lint on that fix text, drop the `e.fix` equality check
    - `tests/delivery-errors.test.mjs` lines 24-27: assert `textContent === message`, no children, `delivery-live` equals message
    - `tests/delivery-copy.test.mjs` lines 10-23: use `readFixes('delivery')` for every code in `CODES`, assert a non-empty fix exists, keep the lint
    - `tests/pay-error-render.test.mjs` lines 18-19: assert `textContent === message`, no children, `pay-live` equals message, keep the id-uniqueness property
    - `tests/pay-examples.test.mjs` line 8: make `errText` read the element's `textContent`; lines 129-137: reuse `readFixes('payment')` and keep the count of 12
    - Run `grep -rn "field-error__fix\|field-error__original\|original-btn\|\.fix" tests public/*.js` and migrate any other hit
    - Add assertions that no `ERRORS` entry has a `fix` key and that `public/shop.js` and `public/pay.js` contain none of `field-error__fix`, `field-error__original`, `original-btn`
    - _Requirements: 2.7, 2.8_

  - [x] 3.6 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Error elements hold exactly the coded string
    - **IMPORTANT**: Re-run the SAME test from task 1. Do NOT write a new test.
    - Run `node --test tests/raw-error-text.test.mjs`
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.6_

  - [x] 3.7 Verify preservation tests still pass
    - **Property 3: Preservation** - Error plumbing and non-error behaviour unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2. Do NOT write new tests.
    - Run `node --test tests/raw-error-text-preservation.test.mjs`
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

- [x] 4. Final verification
  - [x] 4.1 Run `npm test` and confirm every suite passes
    - _Requirements: 2.8, 3.8_
  - [x] 4.2 Run `npm run -s familiar` and confirm it completes with no errors and no unexpected diffs in generated files
    - _Requirements: 2.5, 2.7, 3.5_
  - [x] 4.3 Run `npm run -s familiar:audit` and confirm every coded string in `public/*.js` is covered by a criterion with a `- Fix:` line
    - _Requirements: 3.5_
  - [x] 4.4 Run `node ../../kit/bin/ui-check.mjs public` and confirm it reports no issues
    - _Requirements: 3.9_
  - [x] 4.5 Checkpoint: ensure all tests and checks pass, ask the user if questions arise
