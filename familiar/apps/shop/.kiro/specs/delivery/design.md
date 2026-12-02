# Design Document

## Overview

Step 2 of the Tallow & Wick checkout is the Delivery_Step: Contact_Fields, Address_Fields (shown or hidden by Delivery_Method), a Delivery_Method radio group with a Next_Day cut-off, and an Order_Summary that now includes a delivery line. There is no backend: `public/shop.js` owns the Delivery_Details state, email/postcode validation, cut-off calculation, delivery pricing and `sessionStorage` persistence (wrapped in try/catch per `tech.md`), building on the same module boundary the cart spec establishes and the accessors the payment design already reads from.

The feature touches three existing files and adds none:

- `public/index.html` — markup for `#step-delivery`, `#delivery-address`, `#delivery-method`, and the delivery line inside `#order-summary`. No build step; markup is static.
- `public/shop.js` — extended with the Delivery_Details state, Contact/Address validation, Postcode_Normalisation and classification, the Cut_Off_Time check, Delivery_Method pricing, the Address_Fields_Hidden_State toggle, `validateDelivery`, and the `sessionStorage` persistence for Delivery_Details. Pure logic functions are exported for testing; DOM wiring is isolated in thin handler functions, mirroring the boundary used in the cart and payment designs.
- `public/styles.css` — visual treatment for the Address_Fields show/hide transition, Cut_Off_Flag, Field_Error, Summary_Bar delivery line, focus rings; no new architecture.

Everything here runs in Test_Mode: no network call is made and the Cut_Off_Time check reads only the customer's device clock, converted to Europe/London via `Intl.DateTimeFormat`. All money continues to be represented internally as integer pence (per the cart design) and only formatted to `£X.XX` strings at render time; the delivery cost joins the same pence-based arithmetic `shop.js` already uses for the subtotal and discount.

## Architecture

### Module boundaries

```mermaid
graph TD
    HTML["index.html<br/>#step-delivery markup"] --> ShopJS["shop.js"]
    ShopJS --> Storage["sessionStorage<br/>(wrapped in try/catch)"]
    ShopJS --> Cart["#step-cart<br/>(reads Cart_State, canContinue)"]
    ShopJS --> Payment["#step-payment<br/>(reads shop.getOrderTotal(), shop.getOrderSummary())"]
    ShopJS --> Clock["Intl.DateTimeFormat<br/>Europe/London"]

    subgraph "shop.js delivery responsibilities"
        Contact["Contact validation<br/>(Email_Format, name required)"]
        Address["Address validation<br/>(line1, town required)"]
        Postcode["Postcode logic<br/>(normalise, classify uk/non_uk/invalid, display)"]
        Method["Delivery_Method pricing<br/>(£3.95 / £6.50 / £0.00)"]
        Cutoff["Cut_Off_Time check<br/>(UK_Time via Intl, 14:00:00 Europe/London)"]
        Visibility["Address_Fields visibility<br/>(shown/hidden by method, value preservation)"]
        Validate["validateDelivery<br/>(first invalid field in DOM order)"]
        Persist["Delivery_Details persistence<br/>(save/load/restore, cutoff re-check on restore)"]
        Render["Field_Error rendering<br/>+ aria wiring + Order_Summary delivery line"]
    end
```

`shop.js` remains the only module with cart, delivery and pricing logic. It makes no `fetch` calls. Step 3 reads the order total and summary through the same accessors the payment design already specifies (`shop.getOrderTotal()`, `shop.getOrderSummary()`); this spec is what makes those accessors return a real `delivery` value instead of `null`.

### Separation of pure logic from DOM

Per the testing strategy, the Contact/Address/Postcode validation, the cut-off check, the pricing function and `validateDelivery` are pure (plain data in, plain data/result out, no DOM access), so they are property-testable directly — the same boundary the cart and payment designs use:

- `validateEmail(raw) -> { valid: boolean, code?: ErrorCode }`
- `validateFullName(raw) -> { valid: boolean, code?: ErrorCode }`
- `validateAddressLine1(raw) -> { valid: boolean, code?: ErrorCode }`
- `validateTown(raw) -> { valid: boolean, code?: ErrorCode }`
- `normalisePostcode(raw) -> string`
- `classifyPostcode(raw) -> "uk" | "non_uk" | "invalid"`
- `formatDisplayedPostcode(raw) -> string` (only meaningful when `classifyPostcode(raw) === "uk"`)
- `isNextDayAvailable(now) -> boolean`
- `getUkTimeParts(now) -> { hour: number, minute: number, second: number }` (via `Intl.DateTimeFormat` with `timeZone: "Europe/London"`)
- `deliveryPricePence(method) -> number`
- `fieldsForMethod(method) -> { contact: true, address: boolean }`
- `validateDelivery(details, now) -> { allowed: boolean, firstInvalidFieldId?: string, code?: ErrorCode }`
- `computeDeliveryTotal(subtotalPence, discountPence, deliveryPence) -> number`
- `serializeDeliveryDetails(details) -> string`
- `deserializeDeliveryDetails(raw) -> DeliveryDetails | null`
- `restoreMethod(savedMethod, now) -> DeliveryMethod` (applies the Next_Day/cut-off fallback from Requirement 10.7)

A thin DOM layer (blur handlers on Contact/Address/postcode inputs, change handlers on the Delivery_Method radios, the Continue_Button handler) calls these functions, renders Field_Errors, manages `aria-describedby`/`aria-invalid`/`aria-disabled`, shows/hides the Address_Fields with the live-region announcement, drives the Summary_Bar, moves focus, and persists to `sessionStorage` on every Delivery_Details change. This boundary is what makes the correctness properties below testable without a DOM.

### Request flow

```mermaid
sequenceDiagram
    actor Customer
    participant UI as Delivery_Step (DOM)
    participant Val as Validation (email/name/address/postcode)
    participant Cut as Cut_Off check
    participant Price as Pricing
    participant Shop as shop.js (order summary)
    participant Store as sessionStorage

    Customer->>UI: leaves #delivery-postcode
    UI->>Val: normalisePostcode + classifyPostcode(raw)
    alt invalid or non_uk
        Val-->>UI: {code}
        UI->>UI: show Field_Error, keep raw value
    else uk
        Val-->>UI: "uk"
        UI->>UI: show Displayed_Postcode, clear Field_Error
    end
    UI->>Store: save Delivery_Details (try/catch)

    Customer->>UI: chooses a Delivery_Method radio
    UI->>Cut: isNextDayAvailable(now) (if Next_Day chosen)
    alt Next_Day blocked by cutoff
        Cut-->>UI: false
        UI->>UI: show next_day_cutoff_passed, keep previous method + cost
    else allowed
        UI->>UI: fieldsForMethod(method) -> show/hide Address_Fields, announce live region
        UI->>Price: deliveryPricePence(method)
        Price-->>UI: pence
        UI->>Shop: setDeliveryCost(pence)
        Shop-->>UI: getOrderSummary() with updated delivery + total
        UI->>UI: re-render Order_Summary
        UI->>Store: save Delivery_Details
    end

    Customer->>UI: activates Continue_Button
    UI->>Val: validateDelivery(details, now)
    alt allowed: false
        Val-->>UI: {firstInvalidFieldId, code}
        UI->>UI: stay on step 2, show Field_Error, focus first invalid field
    else allowed: true
        Val-->>UI: {allowed: true}
        UI->>UI: move to #step-payment, focus its heading
    end
```

## Components and Interfaces

### `shop.js` public surface (delivery additions)

```js
// Contact / address validation (pure)
validateEmail(raw: string): ValidationResult
validateFullName(raw: string): ValidationResult
validateAddressLine1(raw: string): ValidationResult
validateTown(raw: string): ValidationResult

// Postcode (pure)
normalisePostcode(raw: string): string                    // trim, remove inner spaces, uppercase
classifyPostcode(raw: string): "uk" | "non_uk" | "invalid"
formatDisplayedPostcode(raw: string): string               // "SW1A 1AA" style; only valid when classifyPostcode(raw) === "uk"
validatePostcode(raw: string): ValidationResult            // required -> classify -> code

// Delivery method (pure)
deliveryPricePence(method: DeliveryMethod): number          // 395 | 650 | 0
fieldsForMethod(method: DeliveryMethod): { contact: true, address: boolean }
getUkTimeParts(now: Date): { hour: number, minute: number, second: number }
isNextDayAvailable(now: Date): boolean                      // true iff UK time < 14:00:00
restoreMethod(savedMethod: DeliveryMethod, now: Date): DeliveryMethod // Next_Day + cutoff passed -> Tracked_48

// Whole-step validation (pure)
validateDelivery(details: DeliveryDetails, now: Date): DeliveryValidationResult

// Pricing total (pure; mirrors cart's computeTotal shape)
computeDeliveryTotal(subtotalPence: number, discountPence: number, deliveryPence: number): number

// Persistence (pure serialize/deserialize; storage I/O wrapped separately)
serializeDeliveryDetails(details: DeliveryDetails): string
deserializeDeliveryDetails(raw: string): DeliveryDetails | null  // null on parse failure

// Accessors shared with step 1 / step 3 (per cart design's "Integration" section)
setDeliveryCost(pence: number): void                        // called when a Delivery_Method is chosen
getOrderTotal(): number                                      // pence, now inclusive of delivery
getOrderSummary(): { subtotal: number, discount: number, delivery: number | null, total: number }

// DOM wiring (not unit-testable as pure functions; covered by example/integration tests)
initDeliveryStep(): void
renderFieldError(fieldId: string, code: ErrorCode): void
clearFieldError(fieldId: string): void
toggleAddressFields(show: boolean): void                     // sets hidden attr, tab order, announces live region
renderOrderSummary(): void
saveDeliveryDetails(): void                                   // try/catch around sessionStorage.setItem
loadDeliveryDetails(): void                                    // try/catch around sessionStorage.getItem + deserializeDeliveryDetails
```

`ValidationResult = { valid: true } | { valid: false, code: ErrorCode }`.
`DeliveryValidationResult = { allowed: true } | { allowed: false, firstInvalidFieldId: string, code: ErrorCode }`.

### DOM field order used by `validateDelivery`

Fixed order, matching page order: `#delivery-email`, `#delivery-name`, `#delivery-line1`, `#delivery-town`, `#delivery-postcode`, `#method-tracked48` (the Delivery_Method group, reported at this id per Requirement 4.8's Field anchor). When `fieldsForMethod(method).address` is `false` (Click_And_Collect), the three address/town/postcode entries are skipped entirely — `validateDelivery` never evaluates `validateAddressLine1`, `validateTown` or `validatePostcode` in that case, settling Requirement 3.8/6.3/8.10 as one behavior: Click_And_Collect makes those three checks unreachable, not merely non-blocking.

The `delivery_method_required` error (Requirement 4.8) is anchored at `#method-tracked48`, the first radio in the group and the one named in that requirement's `- Fix:` text ("Tap one of the three options, like Tracked 48"), so `firstInvalidFieldId` for a missing method is always `#method-tracked48` regardless of which radio last had focus.

### Integration with step 1 / step 3

Per `structure.md` and the cart design's "Integration with step 2 / step 3" section:

- `shop.setDeliveryCost(pence)` is the setter the cart design anticipated; this spec implements it. Calling it with `395`, `650` or `0` makes `getOrderSummary().delivery` and `getOrderTotal()` reflect the chosen method immediately (Requirement 7.2, 7.3).
- `shop.getOrderSummary()` keeps the same shape the cart and payment designs already use: `{ subtotal, discount, delivery, total }` in pence. Before a method is chosen it returned `delivery: null` (cart design); after the Delivery_Step sets a default of Tracked_48 on open, `delivery` is always a number from that point on.
- Step 3 (payment) reads `shop.getOrderTotal()` unchanged — no new payment-side work, confirming Requirement 7.7.

## Data Models

```ts
type DeliveryMethod = "tracked48" | "nextday" | "collect";

type DeliveryDetails = {
  email: string;
  fullName: string;
  line1: string;
  town: string;
  postcode: string;         // raw, as typed; display formatting applied at render time
  method: DeliveryMethod;    // default "tracked48"
};

type ErrorCode =
  | "email_required"
  | "invalid_email"
  | "delivery_name_required"
  | "address_required"
  | "town_required"
  | "postcode_required"
  | "invalid_postcode"
  | "non_uk_postcode"
  | "delivery_method_required"
  | "next_day_cutoff_passed";

// Pricing, in integer pence, keyed by method.
const DELIVERY_PRICE_PENCE: Record<DeliveryMethod, number> = {
  tracked48: 395,
  nextday: 650,
  collect: 0,
};

// Cut-off: 14:00:00 Europe/London. UK observes GMT (UTC+0) in winter and
// BST (UTC+1) in summer; the transition dates themselves are handled by the
// JS engine's IANA tz database via Intl.DateTimeFormat({ timeZone: "Europe/London" }),
// not by hand-rolled date arithmetic, so DST start/end (last Sunday of March / October)
// is correct without a hard-coded table. getUkTimeParts(now) reads hour/minute/second
// from that formatter output; isNextDayAvailable is true iff
// (hour, minute, second) < (14, 0, 0).

// UK postcode shape (per UK_Postcode_Format in requirements.md), applied after
// Postcode_Normalisation (trim, remove inner spaces, uppercase):
// outward: 1-2 letters, 1 digit, optional letter-or-digit
// inward: 1 digit, 2 letters
const UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/;

// Non-UK well-formed postal codes recognized for the non_uk_postcode branch
// (checked only when UK_POSTCODE_RE does not match):
// 4 digits | 5 digits | 5 digits-4 digits | Canadian letter-digit-letter digit-letter-digit
const NON_UK_POSTCODE_RE = /^(\d{4}|\d{5}|\d{5}-\d{4}|[A-Z]\d[A-Z]\d[A-Z]\d)$/;
```

`sessionStorage` (wrapped in try/catch per `tech.md`) stores the full `DeliveryDetails` — Contact_Fields, Address_Fields and the chosen `method` — under a single key, alongside (but independent of) the cart's own key. On load, `restoreMethod` re-applies the cut-off rule (Requirement 10.7) so a restored `nextday` selection past the Cut_Off_Time becomes `tracked48`; an unparsable stored value falls back to the default: empty Contact/Address fields and `method: "tracked48"` (Requirement 10.5).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The prework analysis above classified each acceptance criterion. Several criteria describe the same underlying pure function from different angles (a required-field case and its accepted case, a visibility rule stated once per method, or a cutoff rule stated once at selection-time and once at submit-time); those are consolidated below into one property each, so every property provides unique validation value.

### Property 1: Email validity is a three-way partition

*For any* string, `validateEmail` SHALL report `email_required` if and only if, after trimming, the string is empty; otherwise it SHALL report `invalid_email` if and only if the trimmed string does not match the Email_Format definition (one or more characters, then a single `@`, then a domain with at least one `.` with characters on both sides, no space anywhere); and SHALL accept it in every remaining case.

**Validates: Requirements 1.4, 1.5, 1.6**

### Property 2: Full name validity follows whitespace content

*For any* string, `validateFullName` SHALL report `delivery_name_required` if and only if the string is empty or consists entirely of whitespace characters; any string containing at least one non-whitespace character SHALL be accepted.

**Validates: Requirements 1.7**

### Property 3: Address line 1 and town validity follow whitespace content

*For any* string, `validateAddressLine1` SHALL report `address_required`, and `validateTown` SHALL report `town_required`, if and only if the string is empty or consists entirely of whitespace characters; any string containing at least one non-whitespace character SHALL be accepted by each.

**Validates: Requirements 2.4, 2.5**

### Property 4: Postcode normalisation is idempotent

*For any* string, applying `normalisePostcode` twice SHALL produce the same result as applying it once, and the result SHALL contain no space characters other than none at all (all inner and outer spaces removed) with every letter upper-cased.

**Validates: Requirements 3.1**

### Property 5: Postcode classification is a total three-way partition

*For any* string, `classifyPostcode` SHALL return exactly one of `"uk"`, `"non_uk"`, `"invalid"`: `"uk"` if and only if the normalised value matches the UK_Postcode_Format; otherwise `"non_uk"` if and only if the normalised value matches the Non_UK_Postcode_Format; and `"invalid"` for every remaining value, including the empty string.

**Validates: Requirements 3.1, 3.5, 3.6**

### Property 6: Known UK postcode samples are always classified "uk"

*For any* of the postcodes SW1A 1AA, M1 1AE, CR2 6XH, DN55 1PT, W1A 0AX, and any variant of these with inner spaces removed, added, or moved, or letters in any mix of upper and lower case, `classifyPostcode` SHALL return `"uk"`.

**Validates: Requirements 3.2, 3.3**

### Property 7: Displayed postcode is a single canonical rendering

*For any* string classified as `"uk"`, `formatDisplayedPostcode` SHALL return the normalised value with exactly one space inserted immediately before its final 3 characters, entirely upper-case, regardless of the spacing or case of the original input.

**Validates: Requirements 3.2**

### Property 8: Required-field validation only applies while a field is displayed and required

*For any* `DeliveryDetails` and any `method`, the postcode/address/town required-and-format checks SHALL be evaluated by `validateDelivery` if and only if `fieldsForMethod(method).address` is `true`; the Contact_Fields checks (email, full name) SHALL be evaluated regardless of `method`.

**Validates: Requirements 1.8, 2.1, 6.1, 6.2, 6.3, 3.8, 8.10**

### Property 9: Delivery price is a total function of the method, and determines the delivery line

*For any* `DeliveryMethod`, `deliveryPricePence` SHALL return `395` for `"tracked48"`, `650` for `"nextday"`, and `0` for `"collect"`, and no other value; calling `setDeliveryCost(deliveryPricePence(method))` SHALL make `getOrderSummary().delivery` equal that same value.

**Validates: Requirements 4.2, 4.3, 4.4, 6.7, 7.2, 7.4**

### Property 10: Next-day availability is a strict boundary at 14:00:00 Europe/London

*For any* instant `now`, `isNextDayAvailable(now)` SHALL be `true` if and only if the Europe/London wall-clock time derived from `now` via `getUkTimeParts` is strictly before 14:00:00, for every day of the year including the BST-to-GMT transition (last Sunday of October) and the GMT-to-BST transition (last Sunday of March), where the UTC offset used to derive that wall-clock time changes but the 14:00:00 Europe/London boundary itself does not shift.

**Validates: Requirements 5.2, 5.3, 5.8**

### Property 11: Choosing or confirming Next_Day past cut-off is always rejected, leaving prior state unchanged

*For any* `DeliveryDetails` with a previously chosen method and delivery cost, and any `now` at or after the Cut_Off_Time, both selecting `"nextday"` and activating Continue_Button while `"nextday"` is already selected SHALL report the `next_day_cutoff_passed` error and SHALL leave `details.method` and the stored delivery cost exactly as they were immediately before that action.

**Validates: Requirements 5.4, 5.5, 5.6**

### Property 12: `validateDelivery` identifies the first invalid field in fixed DOM order, or allows

*For any* `DeliveryDetails` and any `now`, `validateDelivery` SHALL report `allowed: true` if and only if every field required by `fieldsForMethod(details.method)` is valid, a `DeliveryMethod` is chosen, and (when `"nextday"` is chosen) `isNextDayAvailable(now)` is `true`; otherwise it SHALL report `allowed: false` with `firstInvalidFieldId` equal to the first of `#delivery-email`, `#delivery-name`, `#delivery-line1`, `#delivery-town`, `#delivery-postcode`, `#method-tracked48` (in that fixed order, skipping any field `fieldsForMethod` excludes) that is invalid.

**Validates: Requirements 4.8, 4.9, 5.7, 8.5, 8.6**

### Property 13: Switching to Click_And_Collect and back restores exactly the prior Address_Fields values

*For any* typed `line1`, `town` and `postcode` values, switching `method` to `"collect"` and then to `"tracked48"` or `"nextday"` SHALL restore `line1`, `town` and `postcode` to exactly the values they held immediately before switching to `"collect"`, with no Field_Error present for any of them immediately after the switch to `"collect"`.

**Validates: Requirements 6.3, 6.5**

### Property 14: Total always equals subtotal minus discount plus delivery

*For any* non-negative `subtotalPence`, any `discountPence` no greater than `subtotalPence`, and any `deliveryPence` returned by `deliveryPricePence`, `computeDeliveryTotal(subtotalPence, discountPence, deliveryPence)` SHALL equal `subtotalPence - discountPence + deliveryPence`, and SHALL be at least `deliveryPence`.

**Validates: Requirements 7.3**

### Property 15: Saving then loading Delivery_Details is a round trip

*For any* valid `DeliveryDetails` (non-empty-after-trim email/name when required by `fieldsForMethod`, any address/town/postcode strings, and any `DeliveryMethod`), `deserializeDeliveryDetails(serializeDeliveryDetails(details))` SHALL equal `details`.

**Validates: Requirements 10.2, 10.3, 10.6**

### Property 16: A corrupt stored value falls back to the default Delivery_Details

*For any* string that is not a valid serialized `DeliveryDetails` (malformed JSON, or JSON missing required fields), loading it SHALL produce the default: empty Contact_Fields and Address_Fields, and `method: "tracked48"`.

**Validates: Requirements 10.5**

### Property 17: Storage failures never lose in-memory Delivery_Details

*For any* `DeliveryDetails` mutation, if the underlying `sessionStorage.setItem` or `getItem` throws, the in-memory `DeliveryDetails` SHALL be unchanged by the failed storage operation and no exception SHALL propagate out of `saveDeliveryDetails`/`loadDeliveryDetails`.

**Validates: Requirements 10.4**

### Property 18: Restoring a Next_Day selection past cut-off falls back to Tracked_48

*For any* stored `method` of `"nextday"` and any `now` at or after the Cut_Off_Time, `restoreMethod("nextday", now)` SHALL return `"tracked48"`; for any `now` before the Cut_Off_Time, or any stored method other than `"nextday"`, `restoreMethod` SHALL return the stored method unchanged.

**Validates: Requirements 10.7**

### Property 19: Field_Error rendering is well-formed for every error code

*For any* `ErrorCode`, rendering a Field_Error for it SHALL produce an element with class `field-error` and a unique `id`, and SHALL set `aria-describedby` on the related input to that `id` and `aria-invalid="true"` on that input; clearing that error SHALL remove the element and set `aria-invalid="false"`.

**Validates: Requirements 2.6, 3.7, 11.1, 11.2, 11.4**

## Error Handling

Every error the Delivery_Step can raise is a client-side validation error; none involve a backend or network call. All render identically to the pattern in `tech.md`/`error-copy.md`: Wick's fix text as the main message, the literal `CODE: message` string behind an "original" button.

The coded strings below are copied verbatim from `requirements.md` so that `familiar audit` can match them word for word against `shop.js`:

| Code | Message | Trigger | Field |
|---|---|---|---|
| `email_required` | `Enter your email address.` | `#delivery-email` empty or whitespace only on blur | `#delivery-email` |
| `invalid_email` | `Your email address is not valid.` | `#delivery-email` value not in Email_Format on blur | `#delivery-email` |
| `delivery_name_required` | `Enter your full name.` | `#delivery-name` empty or whitespace only on blur | `#delivery-name` |
| `address_required` | `Enter the first line of your address.` | `#delivery-line1` empty or whitespace only while Address_Fields shown | `#delivery-line1` |
| `town_required` | `Enter your town or city.` | `#delivery-town` empty or whitespace only while Address_Fields shown | `#delivery-town` |
| `postcode_required` | `Enter your postcode.` | `#delivery-postcode` empty or whitespace only while Address_Fields shown | `#delivery-postcode` |
| `invalid_postcode` | `This postcode is not valid.` | `classifyPostcode` returns `"invalid"` while Address_Fields shown | `#delivery-postcode` |
| `non_uk_postcode` | `We only deliver in the UK.` | `classifyPostcode` returns `"non_uk"` while Address_Fields shown | `#delivery-postcode` |
| `delivery_method_required` | `Choose a delivery method.` | no Delivery_Method selected when Continue_Button activated | `#method-tracked48` |
| `next_day_cutoff_passed` | `Next-day delivery is closed for today.` | `"nextday"` chosen, or confirmed via Continue_Button, while `isNextDayAvailable(now)` is `false` | `#method-nextday` |

Validation is checked per field in the fixed DOM order given in Property 12 (`#delivery-email`, `#delivery-name`, `#delivery-line1`, `#delivery-town`, `#delivery-postcode`, `#method-tracked48`), with the three address/town/postcode checks skipped entirely while Click_And_Collect is chosen (Requirement 3.8, 6.3, 8.10), so only the earliest blocking error receives focus even if several fields are invalid at once (Requirement 8.6). The `delivery_method_required` error is always anchored at `#method-tracked48` — the first and default radio — independent of which option the customer last touched, so the Fix text ("Tap one of the three options, like Tracked 48") always points at a real, focusable control.

`next_day_cutoff_passed` is unusual in being raised at two points: when the customer selects `"nextday"` directly (Requirement 5.4), and again if that selection is still in place when Continue_Button is activated after time has passed the cut-off since selection (Requirement 5.6). Both paths share `isNextDayAvailable` and both leave the previously chosen method and delivery cost untouched (Property 11), so the customer's Order_Summary never flickers to a Next_Day price they didn't confirm.

Storage failures (`sessionStorage` throwing on quota or in privacy mode) are handled defensively, not as user-facing errors: every read/write is wrapped in try/catch and the Delivery_Step continues on in-memory state alone (Requirement 10.4), with no Field_Error shown for this condition.

## Testing Strategy

### Unit tests (examples and edge cases)

Cover the fixed, finite cases identified in the prework that don't vary meaningfully with generated input:

- Contact_Fields markup: visible labels, `autocomplete`/`type`/`inputmode` attributes (Requirements 1.1–1.3).
- Address_Fields markup: visible labels, `autocomplete` attributes, fixed "United Kingdom" text (Requirements 2.1–2.3).
- Delivery_Method markup: radio group label, the three options' fixed text/price strings, 44px tap target, single-selection semantics, Tracked_48 default when nothing is saved (Requirements 4.1–4.7).
- Cut_Off_Notice static text inside the Next_Day option (Requirement 5.1).
- Click_And_Collect static copy ("Collect from the workshop...") and the live-region announcement text "Address fields hidden"/"Address fields shown" (Requirements 6.4, 6.8).
- Focus movement: to the activated Delivery_Method radio when Address_Fields reappear (Requirement 6.6); to `#step-delivery`'s heading on entry and `#step-payment`'s heading on advance (Requirements 8.4, 8.8); to the Empty_Cart_State heading on the empty-cart redirect (Requirement 9.2).
- Order_Summary wiring: reads via `shop.getOrderSummary()` on step open, shows a £3.95 delivery line with Tracked_48 selected by default, labels the total line "Total" (not "Total before delivery") while on this step, and the Payment_Step shows the same total at the end of this step (Requirements 7.1, 7.4, 7.5, 7.7).
- Summary_Bar responsive behavior below 900px: collapsible, `aria-expanded` toggles, 44px minimum tap target (Requirement 7.8).
- Test_Mode notice present on `#step-delivery` (Requirement 7.9).
- Step_Indicator text "Step 2 of 4" and `aria-current="step"` (Requirement 8.1).
- Back_Button: moves to `#step-cart`, keeps Cart_State and every typed Delivery_Details value (Requirement 8.3).
- Empty-cart guard: redirects to `#step-cart` when Cart_State has no items, including on reload with saved Delivery_Details (Requirements 9.1, 9.3).
- Live-region announcement of a shown Field_Error (Requirement 11.3), error text colour tokens and accessible names for fields/radios (Requirements 11.5, 11.6) — static checks, not generated.
- Wick's copy lint, one pass over the fixed set of 10 error codes above: each `- Fix:` string is ≤2 sentences, contains no blame/money-joke/pressure language, and does not use the coded string as its first sentence (Requirement 12, all criteria). Run once over fixed strings, not generated.

### Property-based tests

Use a property-based testing library appropriate to the runtime (**fast-check**, run via Node, matching the approach in `.kiro/specs/cart/design.md` and `.kiro/specs/payment/design.md`). Each property above is implemented as a single property-based test configured for a minimum of 100 iterations, tagged with a comment referencing its design property.

Tag format: **Feature: delivery, Property {number}: {property text}**

| # | Property | Generators |
|---|---|---|
| 1 | Email validity is a three-way partition | strings mixing local parts, `@`, domains with/without `.`, spaces, and empty/whitespace-only strings |
| 2 | Full name validity follows whitespace content | strings composed of whitespace only vs. strings with at least one non-whitespace character |
| 3 | Address line 1 and town validity follow whitespace content | strings composed of whitespace only vs. strings with at least one non-whitespace character |
| 4 | Postcode normalisation is idempotent | arbitrary strings including mixed case and varied inner/outer whitespace |
| 5 | Postcode classification is a total three-way partition | strings built from UK-shaped patterns, non-UK-shaped patterns (4/5 digit, ZIP+4, Canadian), and arbitrary text |
| 6 | Known UK postcode samples are always classified "uk" | the 5 listed postcodes crossed with random case and space permutations |
| 7 | Displayed postcode is a single canonical rendering | UK-shaped strings with random case and spacing |
| 8 | Required-field validation only applies while a field is displayed and required | all 3 `DeliveryMethod` values crossed with address/town/postcode values including empty and invalid ones |
| 9 | Delivery price is a total function of the method | all 3 `DeliveryMethod` values |
| 10 | Next-day availability is a strict boundary at 14:00:00 Europe/London | instants spanning a full year at minute/second granularity near 14:00:00, including the BST/GMT transition weekends in March and October |
| 11 | Choosing or confirming Next_Day past cut-off is always rejected, leaving prior state unchanged | prior `(method, deliveryPence)` pairs crossed with `now` values at/after cutoff |
| 12 | `validateDelivery` identifies the first invalid field in fixed DOM order, or allows | `DeliveryDetails` with random combinations of valid/invalid fields per method, and `now` values spanning the cutoff |
| 13 | Switching to Click_And_Collect and back restores exactly the prior Address_Fields values | random `line1`/`town`/`postcode` strings including invalid ones, with method-switch sequences through `"collect"` |
| 14 | Total always equals subtotal minus discount plus delivery | subtotals 0–100,000 pence, discounts 0–subtotal, delivery values from the 3 prices |
| 15 | Saving then loading Delivery_Details is a round trip | valid `DeliveryDetails` combinations across all 3 methods |
| 16 | A corrupt stored value falls back to the default Delivery_Details | malformed JSON strings, valid JSON with missing/wrong-typed fields |
| 17 | Storage failures never lose in-memory Delivery_Details | mutation sequences with a mock `sessionStorage` that throws on a randomly chosen subset of calls |
| 18 | Restoring a Next_Day selection past cut-off falls back to Tracked_48 | stored methods crossed with `now` values spanning the cutoff |
| 19 | Field_Error rendering is well-formed for every error code | all 10 values of `ErrorCode` |

Pure logic functions (`validateEmail`, `validateFullName`, `validateAddressLine1`, `validateTown`, `normalisePostcode`, `classifyPostcode`, `formatDisplayedPostcode`, `deliveryPricePence`, `fieldsForMethod`, `getUkTimeParts`, `isNextDayAvailable`, `restoreMethod`, `validateDelivery`, `computeDeliveryTotal`, `serializeDeliveryDetails`, `deserializeDeliveryDetails`) are property-tested directly with no DOM and no mocks. Property 10's `now` generator uses fixed UTC instants (not the device clock) so the Europe/London conversion, including the DST transition, is exercised deterministically via `Intl.DateTimeFormat`. Properties 15–17, which touch `sessionStorage`, test the same pure serialize/deserialize functions plus a thin wrapper, with `sessionStorage` mocked in-memory (and instrumented to throw on demand for Property 17) so tests stay fast and deterministic — no real browser storage or network is involved, consistent with this feature having no backend.

### Out of scope for this spec's tests

Visual/layout requirements (Address_Fields show/hide animation respecting `prefers-reduced-motion`, column layout at 390px, focus ring styling, WCAG contrast, tap-target and font-size minimums) are not covered by unit or property tests here; they require visual or browser-level verification outside this design.
