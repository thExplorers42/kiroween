# Bugfix Requirements Document

## Introduction

The shop renders its own rewritten error copy. `renderFieldError` in `public/shop.js` and the error builder in `public/pay.js` put the spec's `- Fix:` text in each `.field-error` element as the main message, and add an `original` button that reveals the coded string. This duplicates the Familiar kit, which is the product. Wick, the Familiar ghost, watches every `.field-error` element, reads its text, matches the coded string (for example `quantity_limit: You can order up to 6 of each candle.`) against the specs, and renders the joke, the author's fix and its own `original` toggle.

Because the shop already shows the fix text, Wick sees `Type a number from 1 to 6, or tap the minus button until the box shows 6.` instead of a coded string. It cannot match the spec, falls back to a guessed rewrite, and the customer can end up with two `original` buttons. The `announce()` helpers read `entry.fix` into the live regions, so screen reader users hear the fix twice (once from the live region, once from Wick).

The fix is to make every `.field-error` element hold exactly the coded string from `requirements.md` as plain text, and to remove the in-app fix copy tables. The `- Fix:` lines stay in `requirements.md` because Wick shows them.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a cart error is shown (`quantity_limit`, `out_of_stock`, `invalid_quantity`, `gift_note_too_long`, or a discount code error) THEN the system renders the entry's `fix` text in a `.field-error__fix` span inside the `.field-error` element, so the element's text is not the coded string

1.2 WHEN a delivery error is shown (email, name, address line, town, postcode or delivery method) THEN the system renders the entry's `fix` text in a `.field-error__fix` span inside the `.field-error` element, so the element's text is not the coded string

1.3 WHEN a payment error is shown (card number, expiry, CVC, name on card, or a processor decline such as `card_declined: Your card was declined. (do_not_honor)`) THEN the system renders the entry's `fix` text as the main message in the `.field-error` element, so the element's text is not the coded string

1.4 WHEN any error is shown by `public/shop.js` or `public/pay.js` THEN the system adds an in-app `original` button (`.field-error__original-btn`) and a hidden `.field-error__original` element holding the coded string

1.5 WHEN Wick reads a `.field-error` element that contains fix text and an in-app `original` button THEN the system fails to match the coded string against the specs, falls back to a guessed rewrite, and the customer sees two `original` buttons

1.6 WHEN an error is announced in a live region (`cart-live`, `delivery-live`, `pay-live`) THEN the system reads `entry.fix` instead of the coded string, so a screen reader user hears the fix again when Wick renders its own text

1.7 WHEN a developer reads `public/shop.js` and `public/pay.js` THEN the system carries `fix` copy tables that duplicate the `- Fix:` lines in `requirements.md`, so the same copy exists in two places

### Expected Behavior (Correct)

2.1 WHEN a cart error is shown THEN the system SHALL set the `.field-error` element's content to exactly the coded string from `.kiro/specs/cart/requirements.md` as plain text, with no child elements, for example `quantity_limit: You can order up to 6 of each candle.`

2.2 WHEN a delivery error is shown THEN the system SHALL set the `.field-error` element's content to exactly the coded string from `.kiro/specs/delivery/requirements.md` as plain text, with no child elements

2.3 WHEN a payment error is shown THEN the system SHALL set the `.field-error` element's content to exactly the coded string from `.kiro/specs/payment/requirements.md` as plain text, with no child elements, for example `card_declined: Your card was declined. (do_not_honor)`

2.4 WHEN any error is shown by `public/shop.js` or `public/pay.js` THEN the system SHALL NOT render fix text, an `original` button, or a `.field-error__original` element, so the only `original` toggle on screen is the one Wick adds

2.5 WHEN Wick reads a `.field-error` element THEN the system SHALL present the coded string verbatim so Wick matches it against the specs and renders the joke, the author's fix and its own `original` toggle, and the customer sees exactly one `original` button

2.6 WHEN an error is announced in a live region THEN the system SHALL set the live region's text to the coded string, and Wick's rewrite SHALL then replace the `.field-error` element's text

2.7 WHEN the code is built THEN the system SHALL NOT contain `fix` copy tables in `public/shop.js` or `public/pay.js`, and the `- Fix:` lines in `requirements.md` SHALL remain unchanged so Wick can show them

2.8 WHEN the test suite runs THEN the system SHALL have every test that asserted in-app fix text (`.field-error__fix`, `.field-error__original`, `entry.fix`, `ERRORS[code].fix`) updated to assert the raw coded string, and the copy lint tests SHALL check the `- Fix:` lines read from `requirements.md` instead of an in-app table

### Unchanged Behavior (Regression Prevention)

3.1 WHEN an error is shown THEN the system SHALL CONTINUE TO give the `.field-error` element the same unique id, the `field-error` class, and the same placement next to its input

3.2 WHEN an error is shown THEN the system SHALL CONTINUE TO add the error id to the input's `aria-describedby` and set `aria-invalid="true"` (the delivery method group and button targets excepted as today), and CONTINUE TO restore `aria-invalid="false"` and remove the element when the error is cleared

3.3 WHEN validation fails THEN the system SHALL CONTINUE TO move focus to the first invalid field in the same order as today, including `DELIVERY_FIELD_ORDER` and the payment field order

3.4 WHEN an error summary is shown today THEN the system SHALL CONTINUE TO show it, with the same behavior

3.5 WHEN any error is shown THEN the system SHALL CONTINUE TO use the same coded strings, word for word, as in `requirements.md`, so `familiar audit` still finds every coded string in `public/*.js` covered by a criterion with a `- Fix:` line

3.6 WHEN the page reloads or the customer moves between steps THEN the system SHALL CONTINUE TO save and restore cart and delivery state through `sessionStorage` (wrapped in try/catch) exactly as today

3.7 WHEN a card requires 3-D Secure THEN the system SHALL CONTINUE TO open the 3-D Secure dialog and handle its outcomes exactly as today

3.8 WHEN no error is involved (cart totals, quantities, discount codes, gift notes, delivery pricing and cut-off, card formatting, the simulated processor, order confirmation) THEN the system SHALL CONTINUE TO behave exactly as today

3.9 WHEN the page is used THEN the system SHALL CONTINUE TO meet WCAG 2.2 AA at 390px width and respect `prefers-reduced-motion`
