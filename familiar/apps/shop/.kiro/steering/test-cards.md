---
inclusion: auto
name: test-cards
description: Test-mode card numbers and the declines, postcode and 3-D Secure errors they trigger in the Tallow & Wick checkout. Use when building or testing the payment step, writing payment specs, or debugging a decline.
---

# Test-mode cards

The simulated processor in `public/pay.js` behaves like a common card processor in test mode. Any future expiry and any 3 digits work unless stated.

| Card number | Result | Raw processor message |
|---|---|---|
| 4242 4242 4242 4242 | Success | none |
| 4000 0000 0000 0002 | Generic decline | `card_declined: Your card was declined. (do_not_honor)` |
| 4000 0000 0000 9995 | Insufficient funds | `card_declined: insufficient_funds` |
| 4000 0000 0000 0069 | Expired card | `expired_card: The card has expired.` |
| 4000 0000 0000 0127 | Wrong CVC | `incorrect_cvc: The card's security code is incorrect.` |
| 4000 0027 6000 3184 | Needs 3-D Secure, then success | none (shows a bank check dialog) |
| 4000 0000 0000 0119 | Processing error | `processing_error: An error occurred while processing the card. (ref 0x7F3A)` |

`processing_error` is deliberately not in any spec: it demonstrates Familiar's live LLM rewrite.

Client-side validation runs before the processor: Luhn check on the number, expiry in the future, CVC length 3 (4 for Amex, numbers starting 34 or 37).
