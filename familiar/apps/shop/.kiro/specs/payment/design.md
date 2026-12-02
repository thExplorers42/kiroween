# Design Document

## Overview

Step 3 of the Tallow & Wick checkout collects card details and simulates payment entirely on the client. There is no payment backend: `public/pay.js` validates the Card_Fields, maps a card number to a canned outcome the way a real test-mode processor would, and resolves to a coded result that step-navigation code in `public/shop.js` turns into either a move to step 4 (Confirmation) or a Field_Error shown on step 3.

The feature touches three existing files and adds one:

- `public/index.html` — the markup for `#step-payment`, `#card-fields`, `#test-cards`, `#order-summary`, and the Bank_Check_Dialog. No build step; markup is static.
- `public/pay.js` (new) — card formatting, Card_Validator, Test_Processor, and the Bank_Check_Dialog state machine. Pure logic functions are exported for testing; DOM wiring is isolated in thin handler functions.
- `public/shop.js` — existing step-navigation and cart/delivery state. Payment hooks into it to read the order total and to advance to step 4.
- `public/styles.css` — visual treatment for Card_Fields, Field_Error, Bank_Check_Dialog, focus rings; no new architecture.

`api/familiar.js` is unrelated to this feature except that `processing_error` (card 4000 0000 0000 0119) is deliberately left unhandled by `pay.js` so Familiar's rewrite endpoint can demonstrate a live rewrite for an error the spec does not cover. `pay.js` MUST NOT special-case that card; it simply has no matching branch, and the resulting unmapped-result path is treated as an unknown processor error (see Error Handling).

Everything in this feature runs in test mode: no network call is made to any real processor. The "processor" is a pure lookup table keyed by card number, wrapped in a function that returns a Promise to preserve the shape (and the UI states — disabled button, "processing" status) of a real async call.

## Architecture

### Module boundaries

```mermaid
graph TD
    HTML["index.html<br/>#step-payment markup"] --> PayJS["pay.js"]
    ShopJS["shop.js<br/>step nav, cart/delivery state, totals"] --> PayJS
    PayJS --> ShopJS
    PayJS --> Storage["sessionStorage<br/>(wrapped in try/catch)"]
    PayJS -. "never calls" .-> API["api/familiar.js"]

    subgraph "pay.js responsibilities"
        Format["Input formatting<br/>(spacing, MM/YY)"]
        Validate["Card_Validator<br/>(Luhn, expiry, CVC length)"]
        Process["Test_Processor<br/>(card number -> result)"]
        Dialog["Bank_Check_Dialog<br/>state + focus trap"]
        Render["Field_Error rendering<br/>+ aria wiring"]
    end
```

`pay.js` is the only module with payment logic. It does not import from `api/familiar.js` and makes no `fetch` calls — the "processor" never leaves the browser. `shop.js` owns cross-step state (cart contents, delivery choice, computed total) and exposes a read accessor for the total and a method to advance to step 4; `pay.js` calls into these rather than duplicating total calculation.

### Separation of pure logic from DOM

Per the testing strategy, the Card_Validator and Test_Processor are written as pure functions (string/object in, result object out) with no DOM access, so they can be property-tested directly:

- `formatCardNumber(raw) -> string`
- `formatExpiry(raw) -> string`
- `validateCardNumber(digits) -> { valid: boolean, code?: ErrorCode }`
- `validateExpiry(mmYY, now) -> { valid: boolean, code?: ErrorCode }`
- `cvcLength(cardNumber) -> 3 | 4`
- `validateCvc(cvc, cardNumber) -> { valid: boolean, code?: ErrorCode }`
- `validateName(name) -> { valid: boolean, code?: ErrorCode }`
- `lookupProcessorResult(cardNumber) -> ProcessorResult`

A thin DOM layer (event listeners on the Card_Fields and Pay_Button) calls these functions, renders Field_Errors, manages `aria-describedby`/`aria-invalid`, drives the Bank_Check_Dialog's focus trap, and clears in-memory/`sessionStorage` card data on success. This boundary is what makes the correctness properties below testable without a DOM.

### Request flow

```mermaid
sequenceDiagram
    actor Customer
    participant UI as Payment_Step (DOM)
    participant Validator as Card_Validator
    participant Processor as Test_Processor
    participant Dialog as Bank_Check_Dialog
    participant Shop as shop.js (step nav)

    Customer->>UI: fills Card_Fields
    UI->>Validator: validate on blur (per field)
    Validator-->>UI: valid | {code, field}
    UI->>UI: render/clear Field_Error, aria-invalid

    Customer->>UI: activates Pay_Button
    UI->>Validator: validate all Card_Fields
    alt any field invalid
        Validator-->>UI: {code, field} for first invalid field
        UI->>UI: show Field_Error, focus first invalid field
    else all fields valid
        UI->>UI: disable Pay_Button, show processing status
        UI->>Processor: process(cardNumber, total)
        alt card is 4000 0027 6000 3184
            Processor-->>UI: needs_3ds
            UI->>Dialog: open, trap focus
            Dialog-->>Customer: explain bank check
            alt Customer completes check
                Customer->>Dialog: "Complete check"
                Dialog->>Processor: resolve as success
                Processor-->>UI: success
            else Customer cancels or presses Escape
                Customer->>Dialog: "Cancel" / Escape
                Dialog->>UI: closed, treated as Cancel
                UI->>UI: show authentication_failed error
                UI->>UI: return focus to Pay_Button
            end
        else card matches a known decline
            Processor-->>UI: {declined, code}
            UI->>UI: show Field_Error for that code
            UI->>UI: clear CVC, re-enable Pay_Button, keep other fields
        else card matches success or unmapped
            Processor-->>UI: success | unknown_error
        end
        opt success
            UI->>UI: clear card number/expiry/CVC from memory + sessionStorage
            UI->>Shop: advance to step 4, pass order number
            Shop-->>Customer: step 4 with order number
        end
    end
```

## Components and Interfaces

### `pay.js` public surface

```js
// Formatting (pure, called on input events)
formatCardNumber(raw: string): string          // groups digits in blocks of 4
formatExpiry(raw: string): string              // inserts "/" after 2nd digit

// Validation (pure, called on blur and on submit)
validateCardNumber(raw: string): ValidationResult
validateExpiry(raw: string, now: Date): ValidationResult
cvcLength(cardNumberDigits: string): 3 | 4
validateCvc(raw: string, cardNumberDigits: string): ValidationResult
validateName(raw: string): ValidationResult
validateCardFields(fields: CardFields, now: Date): ValidationResult[] // ordered: number, expiry, cvc, name

// Processing (returns a Promise to mirror a real async call; the lookup itself is pure)
lookupProcessorResult(cardNumberDigits: string): ProcessorResult
processPayment(fields: CardFields, totalCents: number): Promise<ProcessorResult>

// DOM wiring (not unit-testable as pure functions; covered by example/integration tests)
initPaymentStep(shop: ShopApi): void
openBankCheckDialog(onComplete: () => void, onCancel: () => void): void
renderFieldError(fieldId: string, code: ErrorCode): void
clearFieldError(fieldId: string): void
```

`ValidationResult = { valid: true } | { valid: false, code: ErrorCode, field: string }`.

### Integration with `shop.js`

`shop.js` already owns the cart/delivery state and the step-navigation logic (per `structure.md`). This feature adds to its public surface only what payment needs:

- `shop.getOrderTotal(): number` — cents, inclusive of delivery and discount; already computed for the step 2 summary, reused on step 3 per Requirement 2.2.
- `shop.advanceToConfirmation(orderNumber: string): void` — moves the Checkout to step 4.
- `shop.getOrderSummary(): { subtotal, delivery, discount, total }` — rendered in `#order-summary` on step 3, matching the same shape used on step 2.

No other `shop.js` responsibilities change.

## Data Models

```ts
type CardFields = {
  cardNumber: string;   // digits only, internal representation; display value has spaces
  expiry: string;        // "MM/YY"
  cvc: string;            // digits only
  name: string;
};

type ErrorCode =
  | "card_number_required"
  | "incomplete_number"
  | "invalid_number"
  | "invalid_expiry"
  | "expired_date"
  | "invalid_cvc"
  | "name_required"
  | "authentication_failed"
  | "card_declined"       // generic decline and insufficient_funds both use this code, distinguished by message
  | "expired_card"
  | "incorrect_cvc";

type ValidationResult =
  | { valid: true }
  | { valid: false; code: ErrorCode; field: "#card-number" | "#card-expiry" | "#card-cvc" | "#card-name" };

type ProcessorOutcome =
  | { kind: "success" }
  | { kind: "needs_3ds" }
  | { kind: "declined"; code: "card_declined"; message: string } // do_not_honor | insufficient_funds
  | { kind: "declined"; code: "expired_card"; message: string }
  | { kind: "declined"; code: "incorrect_cvc"; message: string }
  | { kind: "unknown_error" }; // e.g. 4000 0000 0000 0119 (processing_error) — out of spec scope

type ProcessorResult = ProcessorOutcome;

// Static lookup table, keyed by digits-only card number.
// This is the entire "simulated card processor."
const TEST_CARD_TABLE: Record<string, ProcessorOutcome> = {
  "4242424242424242": { kind: "success" },
  "4000000000000002": { kind: "declined", code: "card_declined", message: "Your card was declined. (do_not_honor)" },
  "4000000000009995": { kind: "declined", code: "card_declined", message: "insufficient_funds" },
  "4000000000000069": { kind: "declined", code: "expired_card", message: "The card has expired." },
  "4000000000000127": { kind: "declined", code: "incorrect_cvc", message: "The card's security code is incorrect." },
  "4000002760003184": { kind: "needs_3ds" },
  // 4000000000000119 intentionally absent -> falls through to "unknown_error" (processing_error, out of scope)
};
// Any card number not in the table, that passes Card_Validator, is treated as success
// (Requirement 9.6: any other valid card number matches the success outcome).
```

Session state (`sessionStorage`, wrapped in try/catch per `tech.md`) stores only non-sensitive checkout progress (current step, cart, delivery choice). Card number, expiry and CVC are never written to `sessionStorage`; they live in component/module memory only (Requirement 16.1) and are cleared from memory on a successful payment (Requirement 9.4).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The prework analysis above classified each acceptance criterion. Several criteria describe the same underlying pure function from different angles (a positive case and its negative/boundary case, or a fixed-table case and its fallback case); those are consolidated below into one property each, per the reflection step, so every property provides unique validation value.

### Property 1: Card number formatting preserves digits and groups in fours

*For any* string typed into the card number field, `formatCardNumber` SHALL produce a string whose digits, read in order with spaces removed, equal the digits of the input in order, and in which every group of characters between spaces (except possibly the last) has exactly 4 digits.

**Validates: Requirements 1.4**

### Property 2: Expiry formatting inserts the separator after two digits and is reversible

*For any* string typed into the expiry field, once at least 2 digits have been entered, `formatExpiry` SHALL place a `/` immediately after the 2nd digit, and stripping all non-digit characters from the formatted output SHALL equal the digits of the input (truncated to 4 digits).

**Validates: Requirements 1.5**

### Property 3: Card number length determines completeness

*For any* string of digits, `validateCardNumber` SHALL report `incomplete_number` if and only if the digit count is less than 13 or greater than 19; for digit counts in [13, 19] it SHALL proceed to the Luhn_Check rather than reporting `incomplete_number`.

**Validates: Requirements 4.1, 4.4**

### Property 4: Luhn check determines validity for complete-length numbers

*For any* digit string of length 13 to 19, `validateCardNumber` SHALL accept the number if and only if it satisfies the Luhn_Check; when it does not satisfy the Luhn_Check, the result SHALL be `invalid_number`.

**Validates: Requirements 4.2, 4.5**

### Property 5: Expiry format and month range determine validity

*For any* string, `validateExpiry` SHALL report `invalid_expiry` if and only if the string does not match `MM/YY` with `MM` in `01`–`12`; a string matching that format SHALL proceed to the date comparison rather than reporting `invalid_expiry`.

**Validates: Requirements 5.1, 5.3**

### Property 6: Expiry date comparison determines expiration

*For any* `MM/YY` value and any current date `now`, `validateExpiry` SHALL report `expired_date` if and only if the last day of the expiry month is earlier than `now`.

**Validates: Requirements 5.2, 5.4**

### Property 7: CVC length requirement follows the card prefix, and mismatches are rejected

*For any* card number digit string, `cvcLength` SHALL return 4 if and only if the digits start with `34` or `37`, and 3 otherwise; and for any CVC string and any card number, `validateCvc` SHALL accept if and only if the CVC consists only of digits and its length equals `cvcLength(cardNumber)`, otherwise reporting `invalid_cvc`.

**Validates: Requirements 6.1, 6.2, 6.4**

### Property 8: Security code input keeps only digits

*For any* string entered into the security code field, filtering it to the security-code value SHALL retain only the characters that are digits, in their original order, and SHALL be idempotent (filtering the result again produces the same value).

**Validates: Requirements 6.3**

### Property 9: Name validity follows whitespace content

*For any* string, `validateName` SHALL report `name_required` if and only if the string is empty or consists entirely of whitespace characters; any string containing at least one non-whitespace character SHALL be accepted.

**Validates: Requirements 7.1**

### Property 10: Field_Error rendering is well-formed for every error code

*For any* `ErrorCode`, rendering a Field_Error for it SHALL produce an element with class `field-error` and a unique `id`, and SHALL set `aria-describedby` on the related input to that `id` and `aria-invalid="true"` on that input.

**Validates: Requirements 8.1, 8.2**

### Property 11: Processor result lookup is a total, table-first function

*For any* digit string that represents a card number, `lookupProcessorResult` SHALL return the exact outcome listed in `TEST_CARD_TABLE` when the digits match one of its keys, and SHALL return `{ kind: "success" }` for any digit string that is not a key in `TEST_CARD_TABLE`.

**Validates: Requirements 9.5, 9.6**

### Property 12: Successful payment clears card secrets from memory and storage

*For any* `CardFields` that pass validation and resolve to a `success` outcome (directly, or via completing the Bank_Check_Dialog), after processing completes, the in-memory card state and `sessionStorage` SHALL no longer contain the card number, expiry, or CVC.

**Validates: Requirements 9.4**

### Property 13: Card secrets are never persisted to storage

*For any* sequence of edits to the Card_Fields and any processing attempts (successful, declined, or cancelled), `sessionStorage` SHALL NOT contain the card number, expiry, or CVC at any point during the flow.

**Validates: Requirements 16.1**

### Property 14: A processor error preserves non-secret fields, clears the CVC, and re-enables payment

*For any* `CardFields` and any processor outcome classified as declined (`card_declined`, `expired_card`, `incorrect_cvc`) or as a cancelled Bank_Check_Dialog (`authentication_failed`), after the resulting Field_Error is shown: the card number, expiry, and name SHALL be unchanged from their values at submission; the CVC SHALL be cleared; and the Pay_Button SHALL be enabled with the Checkout remaining on step 3.

**Validates: Requirements 11.2, 11.3, 14.2**

## Error Handling

Every error the Checkout can raise during payment is one of the two kinds described in `tech.md` and `error-copy.md`: a client-side validation error (never reaches the "processor") or a processor-result error (the simulated Test_Processor's outcome for a specific test card). Both render identically as a Field_Error: Wick's fix text as the main message, the literal `CODE: message` string behind an "original" button (Requirement 15.1).

The coded strings below are copied verbatim from `requirements.md` so that `familiar audit` can match them word for word against `pay.js`:

| Code | Message | Trigger | Field |
|---|---|---|---|
| `card_number_required` | `Enter a card number.` | card number field empty | `#card-number` |
| `incomplete_number` | `Your card number is incomplete.` | digit count outside 13–19 | `#card-number` |
| `invalid_number` | `Your card number is invalid.` | fails Luhn_Check | `#card-number` |
| `invalid_expiry` | `Your card's expiry date is invalid.` | empty or not `MM/YY` with month 01–12 | `#card-expiry` |
| `expired_date` | `Your card's expiry date is in the past.` | month/year resolve to a date before now | `#card-expiry` |
| `invalid_cvc` | `Your card's security code is incomplete.` | CVC length does not match card type | `#card-cvc` |
| `name_required` | `Enter the name on your card.` | name field empty or only spaces | `#card-name` |
| `authentication_failed` | `We are unable to authenticate your payment method.` | Bank_Check_Dialog cancelled or Escape pressed | `#card-number` |
| `card_declined` | `Your card was declined. (do_not_honor)` | Test_Processor result for 4000 0000 0000 0002 | `#card-number` |
| `card_declined` | `insufficient_funds` | Test_Processor result for 4000 0000 0000 9995 | `#card-number` |
| `expired_card` | `The card has expired.` | Test_Processor result for 4000 0000 0000 0069 | `#card-expiry` |
| `incorrect_cvc` | `The card's security code is incorrect.` | Test_Processor result for 4000 0000 0000 0127 | `#card-cvc` |

Validation errors are checked in a fixed order per field (per Requirement 4–7): required/empty check first, then format check, then value check. On submit, `validateCardFields` runs in field order (number, expiry, CVC, name) and the UI focuses the first invalid field (Requirement 8.4), so only the earliest blocking error is surfaced even if several fields are invalid at once.

`processing_error` (card 4000 0000 0000 0119) has no entry in `TEST_CARD_TABLE` and no corresponding EARS criterion anywhere in `requirements.md`, by design. `lookupProcessorResult` returns `{ kind: "unknown_error" }` for it (and for any other card the table doesn't recognize but that isn't a plain success — in practice, every Luhn-valid card not in the table maps to success per Property 11, so `unknown_error` is reachable only through the one reserved test card). The DOM layer's handling of `unknown_error` is intentionally unspecified here: that gap is what `api/familiar.js` fills live, and no requirement or test in this spec should assert specific copy for it.

Network or storage failures are handled defensively rather than as user-facing errors: if `sessionStorage` throws (quota, privacy mode), every read/write is wrapped in try/catch and the Checkout continues on in-memory state alone (Requirement 16.3), with no Field_Error shown for this condition.

## Testing Strategy

### Unit tests (examples and edge cases)

Cover the fixed, finite cases identified in the prework that don't vary meaningfully with generated input:

- Markup/presence checks for Requirement 1, 2, 3, 10.2–10.3, 10.9, 16.2, 17: Card_Fields, labels, Pay_Button, Order_Summary contents, Test_Card_List rows, Bank_Check_Dialog copy and buttons, autocomplete attributes, layout at 390px.
- One example per `TEST_CARD_TABLE` row (Requirements 3.2–3.7, 9.5, 11.1, 12.1, 13.1, 14.1): submitting that exact card number produces the exact documented outcome and message.
- Test_Card_List activation copies the card number into `#card-number` (Requirement 3.8), for each listed card.
- `9.3`: the canonical success card (4242 4242 4242 4242) moves the Checkout to step 4 with an order number.
- `9.7`: while `processPayment` is in flight, additional Pay_Button activations do not start a second `processPayment` call.
- Bank_Check_Dialog flow (Requirements 10.1, 10.4–10.8): opens for the 3-D Secure card, traps focus, Escape and Cancel both produce `authentication_failed`, Complete check resolves to success and advances to step 4, and focus returns to the Pay_Button on close.
- CVC re-validation on card-type change (Requirement 6.5): changing the card number from a non-Amex to an Amex prefix (or vice versa) while a CVC is entered re-runs `validateCvc`.
- `sessionStorage` unavailable (Requirement 16.3): with `sessionStorage.setItem` mocked to throw, the payment flow completes unaffected.
- Focus movement to the field named in a processor error (Requirement 11.4), one example per error code.
- Static content checks for Wick's copy (Requirement 15): each `- Fix:` string in `requirements.md` is ≤2 sentences, contains no blame/fraud language, does not use the processor code as its first sentence, and (for processor errors) states nothing was charged. These are lint-style assertions over the fixed strings, run once, not generated.

### Property-based tests

Use a property-based testing library appropriate to the runtime (e.g. **fast-check** for this vanilla-JS codebase, run via Node). Each property below is implemented as a single property-based test configured for a minimum of 100 iterations, tagged with a comment referencing its design property.

Tag format: **Feature: payment, Property {number}: {property text}**

| # | Property | Generators |
|---|---|---|
| 1 | Card number formatting preserves digits and groups in fours | arbitrary strings mixing digits, spaces, and other characters |
| 2 | Expiry formatting inserts separator after two digits and is reversible | arbitrary digit-and-symbol strings |
| 3 | Card number length determines completeness | digit strings of length 0–25 |
| 4 | Luhn check determines validity for complete-length numbers | digit strings of length 13–19, generated both as Luhn-valid (compute the correct check digit) and Luhn-invalid (mutate one digit) |
| 5 | Expiry format and month range determine validity | arbitrary strings, plus generated `MM/YY` strings with month in and out of 01–12 |
| 6 | Expiry date comparison determines expiration | generated `(month, year, now)` triples spanning past, present, and future, including year rollover and leap-year Februaries |
| 7 | CVC length requirement follows card prefix, mismatches rejected | card-number prefixes (34, 37, and others) paired with CVC strings of varying length and character content |
| 8 | Security code input keeps only digits | arbitrary strings including unicode and symbols |
| 9 | Name validity follows whitespace content | strings composed of whitespace only vs. strings with at least one non-whitespace character |
| 10 | Field_Error rendering is well-formed for every error code | all values of `ErrorCode` |
| 11 | Processor result lookup is a total, table-first function | digit strings including the 6 table keys and Luhn-valid digit strings outside the table |
| 12 | Successful payment clears card secrets from memory and storage | valid `CardFields` combinations resolving to success, with a mock `sessionStorage` |
| 13 | Card secrets are never persisted to storage | sequences of field edits and processing attempts (success, decline, cancel), with a mock `sessionStorage` asserted after every step |
| 14 | A processor error preserves non-secret fields, clears CVC, re-enables payment | `CardFields` combinations paired with each declined/cancelled outcome |

Pure logic functions (`formatCardNumber`, `formatExpiry`, `validateCardNumber`, `validateExpiry`, `cvcLength`, `validateCvc`, `validateName`, `lookupProcessorResult`) are property-tested directly with no DOM and no mocks. Properties 12–14, which touch `sessionStorage` and processing state, test the same pure functions plus a thin wrapper, with `sessionStorage` mocked in-memory so the test stays fast and deterministic — no real browser storage or network is involved, consistent with this feature having no backend.

### Out of scope for this spec's tests

`processing_error` (card 4000 0000 0000 0119) and any future rewrite behavior from `api/familiar.js` are explicitly not covered by unit or property tests here, since no requirement specifies their behavior.
