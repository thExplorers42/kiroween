# Bugfix Requirements Document

## Introduction

On the payment step, when the simulated processor declines a card (for example test card 4000 0000 0000 0002), the page focuses the card number field and shows the coded error `card_declined: Your card was declined. (do_not_honor)`. Wisp, the Familiar ghost, rewrites that error into a friendly explanation with the author's fix. Found in an end-to-end pass on 3 Dec 2026: when the customer then taps elsewhere, the card number field loses focus, the blur handler re-validates the number, finds the format valid (a declined card is still a well-formed card), and removes the error element. Wisp's rewrite disappears before the customer has read it, and they are left with no explanation of why the payment did not go through.

A fix is already in `public/pay.js`: a `fromProcessor` map records fields whose error came from the processor, so blur keeps those errors, and typing in the field still clears them. This spec records the defect, the intended behaviour and a regression test that fails on the old behaviour.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the processor declines a card and the customer then moves focus away from the card number field without changing it THEN the system removes the decline error element, because the blur check finds the card number format valid

1.2 WHEN the decline error element is removed on blur THEN the system also removes Wisp's rewritten explanation of the decline, so the customer cannot read why the payment failed

1.3 WHEN the decline error element is removed on blur THEN the system restores `aria-invalid="false"` on the card number field and drops the error id from `aria-describedby`, so a screen reader user loses the explanation too

1.4 WHEN the processor returns any other error for a field (insufficient funds, expired card, incorrect security code, or a processor message no spec covers) and the customer moves focus away from that field THEN the system removes the error in the same way

### Expected Behavior (Correct)

2.1 WHEN the processor declines a card and the customer moves focus away from the card number field without changing it THEN the system SHALL keep the decline error element, with its text, id and `aria-invalid="true"` unchanged

2.2 WHEN the decline error element is kept on blur THEN the system SHALL leave the element untouched, so Wisp's rewritten explanation stays on screen until the customer changes the field

2.3 WHEN a processor error is kept on blur THEN the system SHALL keep the error id in the field's `aria-describedby`

2.4 WHEN the processor returns any other error for a field and the customer moves focus away from that field THEN the system SHALL keep that error until the customer changes the field

2.5 WHEN the customer types a new valid card number into a field that shows a processor error THEN the system SHALL remove the error element, restore `aria-invalid="false"` and remove the error id from `aria-describedby`

2.6 WHEN the customer changes a field that shows a processor error so that its value is invalid and then leaves the field THEN the system SHALL replace the processor error with the validation error for that value, and the field SHALL no longer count as a processor error

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a field shows a validation error (not a processor error) and the customer leaves the field THEN the system SHALL CONTINUE TO re-validate it, showing the error if the value is invalid and removing it if the value is now valid

3.2 WHEN the customer leaves a field that has no error and the value is valid THEN the system SHALL CONTINUE TO show no error

3.3 WHEN the processor declines a card THEN the system SHALL CONTINUE TO focus the card number field, keep every field except the security code, clear the security code, enable the Pay button and stay on step 3

3.4 WHEN the customer taps Pay again after a decline THEN the system SHALL CONTINUE TO validate every field and run the processor as before

3.5 WHEN a payment succeeds THEN the system SHALL CONTINUE TO clear all errors and card secrets and show the confirmation

3.6 WHEN a card requires 3-D Secure THEN the system SHALL CONTINUE TO open the 3-D Secure dialog and handle its outcomes exactly as today

3.7 WHEN any error is shown THEN the system SHALL CONTINUE TO render the coded string from `requirements.md` word for word as plain text, with the same id, class and placement, so `familiar audit` still finds every coded string in `public/*.js` covered by a criterion with a `- Fix:` line

3.8 WHEN the page is used THEN the system SHALL CONTINUE TO meet WCAG 2.2 AA at 390px width and respect `prefers-reduced-motion`
