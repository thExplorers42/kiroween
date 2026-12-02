# Design Document

## Overview

Step 1 of the Tallow & Wick checkout is the Cart_Step: three candles, a Quantity_Stepper per candle, a Remove_Button, an optional Gift_Note, a Discount_Section and an Order_Summary that is always visible in some form. There is no backend: `public/shop.js` owns the Catalogue, Cart_State, all pricing arithmetic, and `sessionStorage` persistence (wrapped in try/catch per `tech.md`). The Delivery (step 2) and Payment (step 3) specs build on the same `shop.js` module and the accessors it exposes, per `structure.md` and the payment design.

The feature touches three existing files and adds none:

- `public/index.html` — markup for `#step-cart`, `#cart-items`, `#cart-empty`, `#gift-note`, `#discount`, `#order-summary`. No build step; markup is static.
- `public/shop.js` — the Catalogue data, Cart_State, quantity clamping, Code_Matching discount logic, pence-based arithmetic, `sessionStorage` persistence, and the step-navigation guard. Pure logic functions are exported for testing; DOM wiring is isolated in thin handler functions, mirroring the boundary used in `pay.js` (see `.kiro/specs/payment/design.md`).
- `public/styles.css` — visual treatment for the Quantity_Stepper, Candle_Jar, Field_Error, Summary_Bar, focus rings; no new architecture.

Everything here runs in Test_Mode: no network call is made and no backend validates anything. All money is represented internally as integer pence to avoid floating-point rounding bugs, and only formatted to `£X.XX` strings at render time.

## Architecture

### Module boundaries

```mermaid
graph TD
    HTML["index.html<br/>#step-cart markup"] --> ShopJS["shop.js"]
    ShopJS --> Storage["sessionStorage<br/>(wrapped in try/catch)"]
    ShopJS --> Delivery["step 2 / step 3<br/>(read shop.getOrderTotal(), shop.getOrderSummary())"]

    subgraph "shop.js responsibilities"
        Catalogue["Catalogue<br/>(3 fixed candles)"]
        Quantity["Quantity logic<br/>(clamp, stock check, validation)"]
        GiftNote["Gift note<br/>(length validation, counter text)"]
        Discount["Discount logic<br/>(Code_Matching, HAUNT10/WAXOFF15)"]
        Pricing["Pricing<br/>(subtotal, discount amount, total — integer pence)"]
        Persist["Cart_State persistence<br/>(save/load/restore, clamping on restore)"]
        Render["Field_Error rendering<br/>+ aria wiring + Order_Summary render"]
    end
```

`shop.js` is the only module with cart logic. It makes no `fetch` calls. Step 2 and step 3 read the order total and summary through the accessors below rather than recomputing pricing, so the pence-based arithmetic has one implementation.

### Separation of pure logic from DOM

Per the testing strategy, the Catalogue, quantity, discount and pricing functions are pure (plain data in, plain data/result out, no DOM access), so they are property-testable directly — the same boundary the payment design uses for `pay.js`:

- `getCatalogue() -> CatalogueItem[]`
- `clampQuantity(requested, stock) -> { quantity: number, code?: ErrorCode }`
- `parseQuantityInput(raw) -> { valid: boolean, quantity?: number, code?: ErrorCode }`
- `formatBurnTime(hours) -> string`
- `validateGiftNote(raw) -> { valid: boolean, code?: ErrorCode }`
- `giftNoteCounterText(raw) -> string`
- `normalizeCode(raw) -> string`
- `matchDiscountCode(raw) -> { kind: "none" | "applied" | "code_required" | "invalid_code" | "code_expired"; code?: ErrorCode }`
- `computeSubtotal(cartItems) -> number` (pence)
- `computeDiscountAmount(subtotalPence, discountApplied) -> number` (pence)
- `computeTotal(subtotalPence, discountAmountPence) -> number` (pence)
- `formatMoney(pence) -> string`
- `canContinue(cartState) -> { allowed: boolean, firstInvalidFieldId?: string }`
- `serializeCartState(cartState) -> string`
- `deserializeCartState(raw) -> CartState | null`

A thin DOM layer (event listeners on the Quantity_Stepper, Remove_Button, Gift_Note input, Discount_Section controls, Continue_Button) calls these functions, renders Field_Errors, manages `aria-describedby`/`aria-invalid`/`aria-disabled`, drives the Summary_Bar's `aria-expanded` toggle and focus movement, and persists to `sessionStorage` on every Cart_State change. This boundary is what makes the correctness properties below testable without a DOM.

### Request flow

```mermaid
sequenceDiagram
    actor Customer
    participant UI as Cart_Step (DOM)
    participant Qty as Quantity logic
    participant Disc as Discount logic
    participant Price as Pricing
    participant Store as sessionStorage

    Customer->>UI: changes a Quantity_Stepper value
    UI->>Qty: parseQuantityInput(raw)
    alt invalid or over limit
        Qty-->>UI: {valid:false, code}
        UI->>UI: show Field_Error, keep last valid quantity
    else valid
        Qty-->>UI: {valid:true, quantity}
        UI->>Price: computeSubtotal(cartItems)
        Price-->>UI: subtotalPence
        UI->>Disc: computeDiscountAmount(subtotalPence, discountApplied)
        Disc-->>UI: discountAmountPence
        UI->>Price: computeTotal(subtotalPence, discountAmountPence)
        Price-->>UI: totalPence
        UI->>UI: re-render Order_Summary
        UI->>Store: save Cart_State (try/catch)
    end

    Customer->>UI: activates Apply_Button with typed code
    UI->>Disc: matchDiscountCode(raw)
    alt code_required | invalid_code | code_expired
        Disc-->>UI: {kind, code}
        UI->>UI: show Field_Error, leave existing discount untouched
    else applied
        Disc-->>UI: {kind:"applied"}
        UI->>Price: recompute discount amount + total
        UI->>UI: show applied code + Remove_Discount_Button, announce "Discount applied"
        UI->>Store: save Cart_State
    end

    Customer->>UI: activates Continue_Button
    UI->>UI: canContinue(cartState)
    alt allowed
        UI->>UI: move to #step-delivery, focus its heading
    else blocked
        UI->>UI: stay on step 1, focus firstInvalidFieldId
    end
```

## Components and Interfaces

### `shop.js` public surface

```js
// Catalogue (pure, static data)
getCatalogue(): CatalogueItem[]                         // the 3 fixed candles, in display order
formatBurnTime(hours: number): string                   // e.g. "40 hours"
formatMoney(pence: number): string                      // "£18.00"

// Quantity (pure)
parseQuantityInput(raw: string): QuantityParseResult
clampQuantity(requested: number, stock: number): { quantity: number, code?: ErrorCode } // bound = min(6, stock)

// Gift note (pure)
validateGiftNote(raw: string): ValidationResult
giftNoteCounterText(raw: string): string                 // "12 / 150"

// Discount (pure)
normalizeCode(raw: string): string                        // trim + lowercase
matchDiscountCode(raw: string): DiscountMatchResult

// Pricing (pure, integer pence throughout)
computeSubtotal(items: CartItemState[]): number
computeDiscountAmount(subtotalPence: number, discountApplied: boolean): number
computeTotal(subtotalPence: number, discountAmountPence: number): number

// Navigation guard (pure)
canContinue(state: CartState): { allowed: boolean, firstInvalidFieldId?: string }

// Persistence (pure serialize/deserialize; storage I/O wrapped separately)
serializeCartState(state: CartState): string
deserializeCartState(raw: string): CartState | null       // null on parse failure

// Accessors used by step 2 / step 3 (per payment design's integration section)
getOrderTotal(): number                                   // pence, inclusive of discount; delivery added once step 2 sets it
getOrderSummary(): { subtotal: number, discount: number, delivery: number | null, total: number } // pence; delivery null until step 2

// DOM wiring (not unit-testable as pure functions; covered by example/integration tests)
initCartStep(): void
renderFieldError(fieldId: string, code: ErrorCode): void
clearFieldError(fieldId: string): void
renderOrderSummary(): void
saveCartState(): void                                      // try/catch around sessionStorage.setItem
loadCartState(): void                                      // try/catch around sessionStorage.getItem + deserializeCartState
```

`QuantityParseResult = { valid: true, quantity: number } | { valid: false, code: ErrorCode }`.
`ValidationResult = { valid: true } | { valid: false, code: ErrorCode }`.
`DiscountMatchResult = { kind: "code_required" | "invalid_code" | "code_expired", code: ErrorCode } | { kind: "applied" }`.

### Integration with step 2 / step 3

Per `structure.md` and the payment design's "Integration with `shop.js`" section, `shop.js` exposes:

- `shop.getOrderTotal(): number` — cents (pence), the same accessor step 3 reads for `#order-summary` and for `processPayment`.
- `shop.getOrderSummary(): { subtotal, delivery, discount, total }` — pence; `delivery` is `null`/absent until step 2 sets a delivery method, during which the Cart_Step's Order_Summary shows the Delivery_Placeholder instead of a value.
- Step 2 is responsible for calling a `shop.setDeliveryCost(pence)`-style setter (owned by the delivery spec, out of scope here) that `getOrderSummary`/`getOrderTotal` then include.

No other steps' responsibilities are defined by this spec.

## Data Models

```ts
type CatalogueItem = {
  id: "fig-cedar" | "pepper-amber" | "winter-pear";
  name: "Fig and Cedar" | "Pepper and Amber" | "Winter Pear";
  scentNotes: string;
  burnHours: number;        // 40, 55, 35
  pricePence: number;       // 1800, 2200, 1650
  stock: number;             // 10, 6, 4
  qtyInputId: "#qty-fig-cedar" | "#qty-pepper-amber" | "#qty-winter-pear";
};

type CartItemState = {
  id: CatalogueItem["id"];
  quantity: number;          // 1..min(6, stock)
};

type CartState = {
  items: CartItemState[];     // absent id = removed from cart
  giftNote: string;            // "" when empty
  discountCode: "HAUNT10" | null; // normalized applied code, or null
};

type ErrorCode =
  | "quantity_limit"
  | "out_of_stock"
  | "invalid_quantity"
  | "gift_note_too_long"
  | "code_required"
  | "invalid_code"
  | "code_expired"
  | "empty_cart";

// Discount: HAUNT10 gives 10% off Item_Subtotal, rounded to the nearest penny,
// halves rounded up. WAXOFF15 is recognized but always expired.
const DISCOUNT_RATE = 0.10;
const KNOWN_CODES: Record<string, "active" | "expired"> = {
  haunt10: "active",
  waxoff15: "expired",
};

// Integer-pence rounding rule for Discount_Amount:
// discountAmountPence = Math.floor(subtotalPence * DISCOUNT_RATE + 0.5)   // half rounds up
```

`sessionStorage` (wrapped in try/catch per `tech.md`) stores the full `CartState` — items, quantities, Gift_Note and applied discount code — under a single key. No payment data is ever touched by this module. On load, any quantity outside `[1, min(6, stock)]` is clamped by the same `clampQuantity` used during live edits (Requirement 8.7), and an unparsable stored value falls back to the default 3-item, quantity-1 cart (Requirement 8.5).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The prework analysis above classified each acceptance criterion. Several criteria describe the same underlying pure function from different angles (an error case and its correction, a fixed-limit case and a stock-limit case, or a "set" and "restore" path through the same clamp); those are consolidated below into one property each, so every property provides unique validation value.

### Property 1: Catalogue rendering shows every required field

*For any* `CatalogueItem` in `getCatalogue()`, rendering that item SHALL include its name, scent notes, the Burn_Time formatted as "`{hours} hours`", and the price formatted as GBP with exactly two decimal places.

**Validates: Requirements 1.2, 1.8**

### Property 2: Line total is price times quantity

*For any* `CatalogueItem` and any valid quantity for it, the Cart_Item's line total SHALL equal `pricePence * quantity`, formatted as GBP with two decimal places.

**Validates: Requirements 1.5**

### Property 3: Quantity is clamped to between 1 and the lesser of Max_Quantity and Stock

*For any* candle with a given `stock`, and *for any* requested quantity (including values below 1 and above 6), `clampQuantity` SHALL return a quantity equal to the requested value when it lies in `[1, min(6, stock)]`; SHALL return `min(6, stock)` and the code `quantity_limit` when the requested value exceeds `6` but the binding limit is `6`; and SHALL return `stock` and the code `out_of_stock` when the requested value exceeds `stock` and `stock < 6`. This same clamping rule SHALL apply both to live increments/decrements and to quantities restored from `sessionStorage`.

**Validates: Requirements 2.1, 2.5, 2.6, 2.8, 2.9, 8.7**

### Property 4: Raw quantity input is valid if and only if it is a positive whole number

*For any* string entered into a quantity input, `parseQuantityInput` SHALL report `invalid_quantity` if and only if the string is empty, or does not parse as an integer, or parses to a value less than 1; any string parsing to a positive integer SHALL proceed to `clampQuantity` rather than reporting `invalid_quantity`.

**Validates: Requirements 2.10**

### Property 5: An invalid quantity edit never changes the stored quantity

*For any* `CartState` and any sequence of quantity edits where some edits are invalid, the Cart_State's quantity for the edited candle SHALL, after each invalid edit, equal the quantity before that edit (i.e. SHALL only change on a valid edit).

**Validates: Requirements 2.11**

### Property 6: The minus button is disabled exactly at quantity 1

*For any* current quantity of a Cart_Item, the minus button's `aria-disabled` SHALL be `"true"` if and only if the quantity equals `1`.

**Validates: Requirements 2.7**

### Property 7: Removing a Cart_Item removes exactly that item and recalculates the summary

*For any* `CartState` with at least one item, and any item in it, removing that item SHALL produce a `CartState` whose items are exactly the original items minus the removed one (same ids, same quantities, in relative order), and the recalculated `Item_Subtotal` SHALL equal `computeSubtotal` of the resulting items.

**Validates: Requirements 3.2**

### Property 8: Continue_Button is disabled exactly when the cart is empty

*For any* `CartState`, the Continue_Button's `aria-disabled` SHALL be `"true"` if and only if `state.items` is empty.

**Validates: Requirements 3.7, 3.9**

### Property 9: Gift note counter reflects exact character count

*For any* string entered into the Gift_Note, `giftNoteCounterText` SHALL return the string `"{length} / 150"` where `length` is the number of characters in the input.

**Validates: Requirements 4.3**

### Property 10: Gift note validity follows the 150-character boundary

*For any* string, `validateGiftNote` SHALL report `gift_note_too_long` if and only if its length exceeds 150; any string of length 0 to 150 (inclusive) SHALL be valid, including the empty string.

**Validates: Requirements 4.2, 4.5**

### Property 11: Discount code matching is case- and whitespace-insensitive and total

*For any* string, `matchDiscountCode` SHALL report `code_required` if and only if, after trimming, the string is empty; otherwise, after trimming and lower-casing, it SHALL report `applied` if and only if the normalized string equals `"haunt10"`, `code_expired` if and only if it equals `"waxoff15"`, and `invalid_code` for every other normalized value.

**Validates: Requirements 5.2, 5.7, 5.8, 5.9**

### Property 12: Discount amount is always 10% of the current subtotal, rounded half up, and never negative

*For any* non-negative subtotal in pence, `computeDiscountAmount(subtotalPence, true)` SHALL equal `Math.floor(subtotalPence * 0.10 + 0.5)`, SHALL be less than or equal to `subtotalPence`, and SHALL never be negative; `computeDiscountAmount(subtotalPence, false)` SHALL equal `0`. Applying this function repeatedly to the same subtotal (idempotence) SHALL always yield the same result, and recomputing it after any cart mutation SHALL always use the new subtotal rather than a stale one.

**Validates: Requirements 5.3, 5.5, 5.6**

### Property 13: Total equals subtotal minus discount amount

*For any* non-negative subtotal and any discount amount produced by `computeDiscountAmount` for that subtotal, `computeTotal(subtotalPence, discountAmountPence)` SHALL equal `subtotalPence - discountAmountPence`, SHALL be less than or equal to `subtotalPence`, and SHALL never be negative.

**Validates: Requirements 6.12**

### Property 14: An invalid discount attempt never changes a previously applied discount

*For any* `CartState` with a discount already applied (or not applied), attempting to apply a code that resolves to `code_required`, `invalid_code`, or `code_expired` SHALL leave `state.discountCode` unchanged from its value before the attempt.

**Validates: Requirements 5.10**

### Property 15: Money is always formatted with exactly two decimal places

*For any* non-negative integer number of pence, `formatMoney` SHALL return a string beginning with `"£"` followed by digits, a single `.`, and exactly two digits, and the numeric value SHALL equal the input pence divided by 100.

**Validates: Requirements 6.11**

### Property 16: Continuing is allowed if and only if the cart is non-empty and no field is invalid

*For any* `CartState` and set of currently-invalid fields (from quantity, gift note, or discount validation), `canContinue` SHALL report `allowed: true` if and only if `state.items` is non-empty and the set of invalid fields is empty; when not allowed, it SHALL identify the first invalid field in the fixed order quantity, gift note, discount (or, when the cart is empty with no other field invalid, the Continue_Button itself).

**Validates: Requirements 7.2, 7.4, 9.4**

### Property 17: Saving then loading a Cart_State is a round trip

*For any* valid `CartState` (items with in-range quantities, a gift note of 0–150 characters, and an applied code of `null` or `"HAUNT10"`), `deserializeCartState(serializeCartState(state))` SHALL equal `state`.

**Validates: Requirements 8.3, 8.6, 4.7, 5.12, 7.5**

### Property 18: A corrupt stored value falls back to the default cart

*For any* string that is not valid serialized `CartState` (malformed JSON, or JSON missing required fields), loading it SHALL produce the default cart: the 3 catalogue items at quantity 1, an empty gift note, and no applied discount.

**Validates: Requirements 8.5**

### Property 19: Storage failures never lose in-memory state

*For any* `CartState` mutation, if the underlying `sessionStorage.setItem` or `getItem` throws, the in-memory `CartState` SHALL be unchanged by the failed storage operation and no exception SHALL propagate out of `saveCartState`/`loadCartState`.

**Validates: Requirements 8.4, 8.2**

### Property 20: Field_Error rendering is well-formed for every error code

*For any* `ErrorCode`, rendering a Field_Error for it SHALL produce an element with class `field-error` and a unique `id`, and SHALL set `aria-describedby` on the related input to that `id` and `aria-invalid="true"` on that input; clearing that error SHALL remove the element and set `aria-invalid="false"`.

**Validates: Requirements 9.1, 9.2, 9.5, 2.12, 4.6, 5.11**

## Error Handling

Every error the Cart_Step can raise is a client-side validation error; none involve a backend or network call. All render identically to the pattern in `tech.md`/`error-copy.md`: Wick's fix text as the main message, the literal `CODE: message` string behind an "original" button.

The coded strings below are copied verbatim from `requirements.md` so that `familiar audit` can match them word for word against `shop.js`:

| Code | Message | Trigger | Field |
|---|---|---|---|
| `quantity_limit` | `You can order up to 6 of each candle.` | requested quantity exceeds 6, and 6 is the binding limit | `#qty-fig-cedar` (or the edited candle's input) |
| `out_of_stock` | `Only 4 of Winter Pear are in stock.` | Winter_Pear quantity requested above its Stock of 4 | `#qty-winter-pear` |
| `invalid_quantity` | `Enter a whole number of candles.` | quantity input empty, zero, negative, or not a whole number | `#qty-fig-cedar` (or the edited candle's input) |
| `gift_note_too_long` | `Your gift note is over 150 characters.` | Gift_Note exceeds 150 characters | `#gift-note-input` |
| `code_required` | `Enter a discount code.` | Apply_Button activated with an empty or whitespace-only code | `#discount-code` |
| `invalid_code` | `This discount code is not valid.` | typed code does not match a known code under Code_Matching | `#discount-code` |
| `code_expired` | `This discount code expired on 31 October 2026.` | typed code matches WAXOFF15 under Code_Matching | `#discount-code` |
| `empty_cart` | `Your cart has no candles in it.` | Continue_Button activated while the cart has no Cart_Items | `#cart-continue` |

Validation is checked per field in a fixed order (quantity inputs in catalogue order, then Gift_Note, then discount code, then the empty-cart/Continue_Button check), matching `canContinue`'s field order in Property 16, so only the earliest blocking error receives focus even if several fields are invalid at once (Requirement 9.4).

Storage failures (`sessionStorage` throwing on quota or in privacy mode) are handled defensively, not as user-facing errors: every read/write is wrapped in try/catch and the Cart_Step continues on in-memory state alone (Requirement 8.4), with no Field_Error shown for this condition.

## Testing Strategy

### Unit tests (examples and edge cases)

Cover the fixed, finite cases identified in the prework that don't vary meaningfully with generated input:

- Default load with no saved Cart_State shows exactly 3 Cart_Items at quantity 1 (Requirement 1.1).
- Candle_Jar markup carries `aria-hidden="true"` and no `<img>` (Requirements 1.3, 1.4).
- Accessible labels for minus/plus buttons, quantity input, and Remove_Button, one example per candle name (Requirements 2.3, 2.4, 3.1).
- Empty_Cart_State message and "Add the candles back" button, and that activating it restores the 3 default items (Requirements 3.4, 3.5).
- Empty-cart Item_Subtotal/total edge case: £0.00 / £0.00 (Requirement 3.6) — a concrete instance of Property 13 at `subtotalPence = 0`.
- Remove_Button focus movement: to the next Cart_Item, or to the Empty_Cart_State heading when the cart becomes empty (Requirement 3.3).
- Gift_Note live-region announcement throttled to at most once per second under rapid typing, using a fake timer (Requirement 4.4).
- Discount applied: shows the applied code, the Remove_Discount_Button, and announces "Discount applied" (Requirement 5.4).
- Order_Summary contains the Delivery_Placeholder and the "Total before delivery" label before step 2 sets a delivery method (Requirements 6.2, 6.3).
- Summary_Bar responsive behavior: sticky column at ≥900px, collapsible bar below 900px, `aria-expanded` toggles on activation, 44px minimum tap target (Requirements 6.4–6.9).
- Test_Mode notice is present in `#step-cart` (Requirement 6.13).
- Continue_Button moves focus to the `#step-delivery` heading on a successful transition (Requirement 7.3).
- Wick's copy lint, one pass over the fixed set of 8 error codes above: each `- Fix:` string is ≤2 sentences, contains no blame/money-joke/pressure language, and does not use the coded string as its first sentence (Requirement 10, all criteria). Run once over fixed strings, not generated.

### Property-based tests

Use a property-based testing library appropriate to the runtime (**fast-check**, run via Node, matching the approach in `.kiro/specs/payment/design.md`). Each property above is implemented as a single property-based test configured for a minimum of 100 iterations, tagged with a comment referencing its design property.

Tag format: **Feature: cart, Property {number}: {property text}**

| # | Property | Generators |
|---|---|---|
| 1 | Catalogue rendering shows every required field | the 3 fixed `CatalogueItem`s (small finite domain, still run as a property over that set) |
| 2 | Line total is price times quantity | catalogue items paired with quantities 1–6 |
| 3 | Quantity is clamped to between 1 and the lesser of Max_Quantity and Stock | stocks 1–10 paired with requested quantities -5–25, applied both to live edits and to restore-from-storage |
| 4 | Raw quantity input is valid iff a positive whole number | strings mixing digits, signs, decimals, whitespace, and non-numeric characters |
| 5 | An invalid quantity edit never changes the stored quantity | sequences of 1–10 edits mixing valid and invalid raw inputs |
| 6 | Minus button disabled exactly at quantity 1 | quantities 1–6 |
| 7 | Removing a Cart_Item removes exactly that item and recalculates the summary | carts of 1–3 items with random quantities, removing a randomly chosen item |
| 8 | Continue_Button disabled exactly when cart is empty | carts with 0–3 items |
| 9 | Gift note counter reflects exact character count | strings of length 0–300, including unicode |
| 10 | Gift note validity follows the 150-character boundary | strings of length 0–300 |
| 11 | Discount code matching is case- and whitespace-insensitive and total | strings built from "haunt10"/"waxoff15"/arbitrary text with random case and leading/trailing whitespace |
| 12 | Discount amount is 10% rounded half up, never negative, idempotent, recomputed from current subtotal | subtotals 0–100,000 pence; sequences of cart mutations with discount applied |
| 13 | Total equals subtotal minus discount amount | subtotals 0–100,000 pence with their derived discount amounts |
| 14 | An invalid discount attempt never changes a previously applied discount | sequences mixing valid applies, invalid applies, and removals |
| 15 | Money is always formatted with exactly two decimal places | pence values 0–10,000,000 |
| 16 | Continuing is allowed iff cart is non-empty and no field is invalid | carts with 0–3 items crossed with random sets of invalid fields |
| 17 | Saving then loading a Cart_State is a round trip | valid `CartState` values: items with in-range quantities, gift notes 0–150 chars, discount `null`/`"HAUNT10"` |
| 18 | A corrupt stored value falls back to the default cart | malformed JSON strings, valid JSON with missing/wrong-typed fields |
| 19 | Storage failures never lose in-memory state | mutation sequences with a mock `sessionStorage` that throws on a randomly chosen subset of calls |
| 20 | Field_Error rendering is well-formed for every error code | all 8 values of `ErrorCode` |

Pure logic functions (`clampQuantity`, `parseQuantityInput`, `validateGiftNote`, `giftNoteCounterText`, `normalizeCode`, `matchDiscountCode`, `computeSubtotal`, `computeDiscountAmount`, `computeTotal`, `formatMoney`, `canContinue`, `serializeCartState`, `deserializeCartState`) are property-tested directly with no DOM and no mocks. Properties 17–19, which touch `sessionStorage`, test the same pure serialize/deserialize functions plus a thin wrapper, with `sessionStorage` mocked in-memory (and instrumented to throw on demand for Property 19) so tests stay fast and deterministic — no real browser storage or network is involved, consistent with this feature having no backend.

### Out of scope for this spec's tests

Visual/layout requirements (Candle_Jar CSS rendering, column layout at 390px, focus ring styling, WCAG contrast, `prefers-reduced-motion` behavior, tap-target and font-size minimums) are not covered by unit or property tests here; they require visual or browser-level verification outside this design.
