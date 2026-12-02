# Raw Error Text Bugfix Design

## Overview

The shop renders its own rewritten error copy. `renderFieldError` in `public/shop.js` (cart and delivery) and `buildError`/`renderFieldError` in `public/pay.js` (payment) put the entry's `fix` text in the `.field-error` element and add an in-app `original` button. Wisp, the Familiar ghost, reads each `.field-error` element's text and matches it against the coded strings compiled from the specs. Because the element holds fix text, the match fails, Wisp guesses a rewrite, and the customer sees two `original` buttons. The live regions also announce `entry.fix`, so screen reader users hear the fix twice.

The fix is minimal and mostly deletion. Every `.field-error` element gets exactly the coded string (`entry.message`) as a single text node. The `fix` fields, the `.field-error__fix` span, the `original` button and the hidden `.field-error__original` code element are removed. The live regions announce the coded string. The `- Fix:` lines stay in `requirements.md`, which is the single source of fix copy. Tests that asserted in-app fix text are migrated to assert the coded string, and the copy lint tests read `- Fix:` lines from `requirements.md`.

## Glossary

- **Bug_Condition (C)**: An error is shown by `public/shop.js` or `public/pay.js` and the resulting `.field-error` element (or its live region) does not hold exactly the coded string.
- **Property (P)**: After an error is shown, `element.textContent === entry.message`, the element has no child elements, and the live region text equals `entry.message`.
- **Preservation**: Error element id and class, `aria-describedby` and `aria-invalid` handling, focus order, error summary, storage, 3-D Secure, and all non-error behaviour.
- **Coded string**: The `<code>: <message>` text from a `requirements.md` criterion, for example `quantity_limit: You can order up to 6 of each candle.`
- **`ERRORS`**: The code-to-entry table in `public/shop.js` (cart and delivery, with `live` for delivery codes) and in `public/pay.js` (payment, with `field`). After the fix each entry holds `message` (plus `field` or `live`), and no `fix`.
- **`renderFieldError(fieldId, code)`**: Creates and places the `.field-error` element in both files. In `shop.js` it is at lines 622-672.
- **`buildError(fieldId, fixText, originalText)`**: The element builder in `public/pay.js` (lines 262-295). `renderRawError` uses it with `originalText == null` for processor messages no spec covers.
- **`announce(text, liveId)`**: Writes text into `cart-live`, `delivery-live` or `pay-live`.
- **Wisp**: The Familiar ghost from `public/familiar.js`. It observes `.field-error` elements, matches their text and renders the joke, the author's fix and its own `original` toggle.

## Bug Details

### Bug Condition

The bug manifests whenever the shop shows a coded error. `renderFieldError` builds `<span class="field-error__fix">fix text</span>` plus an `original` button and a hidden `<code class="field-error__original">coded string</code>`. The element's `textContent` is therefore the fix text plus `original` plus the hidden code, never the coded string alone. `announce(entry.fix, ...)` sends the fix text to the live region.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type ErrorShown { code: string, source: 'cart' | 'delivery' | 'payment' }
  OUTPUT: boolean

  entry := ERRORS_for(input.source)[input.code]
  el    := fieldErrorElementFor(input)
  RETURN entry EXISTS
         AND (el.textContent != entry.message
              OR el.children.length > 0
              OR liveRegionFor(input).textContent != entry.message)
END FUNCTION
```

### Examples

- Cart: quantity 7 gives `quantity_limit`. Actual element text: `Type a number from 1 to 6, or tap the minus button until the box shows 6. original`. Expected: `quantity_limit: You can order up to 6 of each candle.` Wisp then renders its own text and its own `original` button.
- Delivery: blank email gives `email_required`. Actual live region (`delivery-live`): `Type your email into the first box, like sam@example.com. ...`. Expected: `email_required: Enter your email address.`
- Payment: test card 4000 0000 0000 0002 gives `card_declined: Your card was declined. (do_not_honor)`. Actual: fix text as the main message plus an in-app `original` button. Expected: the coded string only.
- Edge case: a processor message no spec covers goes through `renderRawError`. It already renders raw text with class `field-error--raw`. It is not in the bug condition and keeps working.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- The `.field-error` element keeps its `field-error` class, its unique id (`<fieldId>-error`) and its placement (`[data-error-slot]` or directly after the input). `data-code` on the cart element stays.
- `aria-describedby` gains the error id and `aria-invalid="true"` is set (not for `BUTTON` targets). Clearing removes the element and restores `aria-invalid="false"`.
- Focus moves to the first invalid field in `DELIVERY_FIELD_ORDER` and the payment field order.
- Error summaries, `sessionStorage` save and restore, the 3-D Secure dialog, totals, discount logic, delivery pricing and cut-off, card formatting and the simulated processor are untouched.
- Every coded string stays word for word identical, so `familiar audit` still passes.

**Scope:**
All inputs that do not show an error are unaffected. For inputs that do show an error, only the content of the `.field-error` element and the live region text change.

## Hypothesized Root Cause

The cause is known from reading the code, not guessed:

1. **In-app rewriting duplicates the kit**: `ERRORS[code].fix` tables in `shop.js` (lines 37-130) and `pay.js` (lines 12-100) were written before the Familiar kit took over rewriting. `renderFieldError` and `buildError` still render them.
2. **In-app `original` toggle**: The `.field-error__original-btn` and `.field-error__original` code element reproduce Wisp's toggle, which causes the double `original` button.
3. **Announcer reads `entry.fix`**: `announce(entry.fix, entry.live)` in `shop.js` and `announce(entry.fix)` in `pay.js` read the same copy again.
4. **Dead styling**: `.field-error::before { content: "Fix: " }` and the `.field-error__original*` rules in `public/styles.css` (lines 147-157) support the removed markup. `.field-error--raw::before` (line 301) exists only to undo the prefix for raw processor text.

## Correctness Properties

Property 1: Bug Condition - Error elements hold exactly the coded string

_For any_ error shown by `renderFieldError` in `public/shop.js` or `public/pay.js` where the bug condition holds (a code in `ERRORS`), the fixed function SHALL return a `.field-error` element whose `textContent` equals `ERRORS[code].message` exactly, that has no child elements (no `.field-error__fix`, `.field-error__original-btn` or `.field-error__original`), and SHALL set the matching live region text (`cart-live`, `delivery-live` or `pay-live`) to the same coded string.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6**

Property 2: Bug Condition - No in-app fix copy remains

_For any_ entry in `ERRORS` in `public/shop.js` and `public/pay.js`, the entry SHALL NOT have a `fix` property, and every `message` SHALL still appear word for word in the corresponding `requirements.md` followed by a `- Fix:` line.

**Validates: Requirements 2.7, 3.5**

Property 3: Preservation - Error plumbing and non-error behaviour unchanged

_For any_ input where the bug condition does NOT hold (no error shown, or a raw processor message), and for the plumbing of any error that is shown (id, class, placement, `aria-describedby`, `aria-invalid`, clearing, focus order, summary), the fixed code SHALL produce the same result as the original code, preserving cart, delivery and payment behaviour, `sessionStorage` handling and 3-D Secure.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9**

## Fix Implementation

### Changes Required

**File**: `public/shop.js`

**Function**: `renderFieldError` (lines 622-672) and `ERRORS` (lines 37-130)

**Specific Changes**:
1. **Plain text content**: Replace the fix span, toggle button and hidden code element with `el.textContent = entry.message;`. Keep `className`, `id`, `data-code`, slot placement, `aria-describedby`, `aria-invalid` and `errors[fieldId] = code`.
2. **Announce the coded string**: `announce(entry.message, entry.live)`.
3. **Delete `fix` fields** from every cart, discount and delivery entry. Update the comment above `ERRORS` to say fix copy lives in `requirements.md` and Wisp shows it.

**File**: `public/pay.js`

**Function**: `buildError`, `renderFieldError`, `renderRawError`, `ERRORS` (lines 12-100)

**Specific Changes**:
1. **Simplify `buildError(fieldId, text)`**: Create the `<p class="field-error" id=...>` with `textContent = text`. Remove the toggle and code element branch. The `originalText == null` branch and the `field-error--raw` class go away, since both paths now produce the same markup.
2. **`renderFieldError`**: `buildError(fieldId, entry.message)` and `announce(entry.message)`.
3. **`renderRawError`**: Unchanged in behaviour (raw processor text, `announce(raw)`), now calling the simplified `buildError(fieldId, raw)`. The `'raw'` tag stays.
4. **Delete `fix` fields** from `ERRORS` and update the comment.

**File**: `public/styles.css`

**Specific Changes**:
1. Remove `.field-error::before { content: "Fix: " }`, `.field-error__original-btn`, `.field-error__original` and `.field-error__original[hidden]`, and `.field-error--raw::before`. Keep the base `.field-error` colour, size and spacing so contrast (WCAG 2.2 AA) is unchanged.

**Not edited**: `public/familiar.js`, `public/familiar.manifest.json`, `api/_familiar/*` (generated) and the `- Fix:` lines in the three `requirements.md` files. After the change, run `npm run familiar:check` and `npm run familiar:audit`. No spec change means no rebuild is required, but `npm run familiar` is harmless.

### Test Migration Plan

A new helper, `tests/helpers/fixes.mjs`, parses `- Fix:` lines out of `.kiro/specs/{cart,delivery,payment}/requirements.md`. It exports `readFixes(spec)` returning `[{ message, fix }]`, pairing each `"<coded string>"` criterion with the `- Fix:` line under it. Tests that previously read `ERRORS[code].fix` use this helper, or are dropped where redundant.

| Test file | Current assertion | Change |
| --- | --- | --- |
| `tests/dom.test.mjs` lines 20-22 | `el.textContent.includes(ERRORS[code].fix)`, `.field-error__fix` not starting with code, `.field-error__original` hidden | Assert `el.textContent === ERRORS[code].message`, `el.children.length === 0`, and `cart-live` text equals the message. |
| `tests/dom.test.mjs` lines 185-190 | Each `ERRORS` entry's `message` and `- Fix: ${e.fix}` are in `requirements.md`, sentence count, banned words, fix not starting with code | Check message is in `requirements.md` and that it is followed by a `- Fix:` line (via `readFixes`). Run the sentence-count and banned-word lint on the fix text read from `requirements.md`. Drop the `e.fix` equality check, since there is no in-app table. |
| `tests/delivery-errors.test.mjs` lines 24-27 | `.field-error__fix` non-empty, `.field-error__original` text and hidden, `delivery-live` equals `.fix` | Assert `el.textContent === ERRORS[code].message`, no children, `delivery-live` text equals the message. |
| `tests/delivery-copy.test.mjs` lines 10-23 | Requirements contain `"${e.message}"\n   - Fix: ${e.fix}\n`, then lint `e.fix` | Use `readFixes('delivery')`. For each code in `CODES`, find the message and assert a non-empty fix exists, then run the same sentence and banned-word lint on the file's fix. |
| `tests/pay-error-render.test.mjs` lines 18-19 | `el.textContent.includes(entry.fix)`, `.field-error__original` text equals message | Assert `el.textContent === entry.message`, no children, `pay-live` equals the message. The id-uniqueness property (line 28-31) stays. |
| `tests/pay-examples.test.mjs` line 8 | `errText` reads `.field-error__original` text | Read the element's `textContent` directly. Case expectations (coded strings) are unchanged. |
| `tests/pay-examples.test.mjs` lines 129-137 | Parses `- Fix:` lines from `requirements.md`, expects 12 | Already reads `requirements.md`. Reuse `readFixes('payment')` and keep the count check. |
| Any other test using `.field-error__original` (found by grep when implementing) | Same pattern | Same migration. |

New assertions to add: no `ERRORS[code]` in either file has a `fix` key (Property 2), and a source scan confirms `public/shop.js` and `public/pay.js` contain no `field-error__fix`, `field-error__original` or `original-btn` strings.

## Testing Strategy

### Validation Approach

First surface counterexamples on the unfixed code, then verify the fix and preservation. Tests run with `npm test` (`node --test tests/`) against the jsdom-style loaders in `tests/helpers/load.mjs` and `tests/helpers/pay.mjs`.

### Exploratory Bug Condition Checking

**Goal**: Show the bug on the unfixed code and confirm the root cause (in-app fix rendering and announcing).

**Test Plan**: Add the new strict assertions (text equals message, no children, live region equals message) and run them before editing the source.

**Test Cases**:
1. **Cart error text**: `renderFieldError('qty-...', 'quantity_limit')` text equals the coded string (will fail on unfixed code).
2. **Delivery live region**: `delivery-live` equals the coded string after `email_required` (will fail on unfixed code).
3. **Payment decline**: `card_declined` element has no children and one text node (will fail on unfixed code).
4. **Raw processor message**: `renderRawError` text equals the processor text (should pass on unfixed code, confirming it is outside the bug condition).

**Expected Counterexamples**:
- Element text is fix text plus `original`, with a `span`, `button` and `code` child.
- Live regions hold fix text.
- Cause: `renderFieldError`, `buildError` and `announce(entry.fix)`, as hypothesized.

### Fix Checking

**Goal**: For every code where the bug condition holds, the fixed function produces the expected behaviour.

**Pseudocode:**
```
FOR ALL code IN keys(ERRORS) WHERE isBugCondition(code) DO
  el := renderFieldError_fixed(fieldFor(code), code)
  ASSERT el.textContent == ERRORS[code].message
  ASSERT el.children.length == 0
  ASSERT liveRegionFor(code).textContent == ERRORS[code].message
END FOR
```

### Preservation Checking

**Goal**: For inputs where the bug condition does not hold, and for error plumbing, behaviour matches the original.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT original(input) = fixed(input)
END FOR
```

**Testing Approach**: Property-based testing with `fast-check` (already used in `tests/pay-error-render.test.mjs`) over the code space, because it covers every code and field combination.

**Test Plan**: Run the existing suites on the unfixed code to record behaviour, then confirm the same suites pass after the fix, with only the migrated assertions changed.

**Test Cases**:
1. **Plumbing**: id is unique, class is `field-error`, `aria-describedby` contains the id, `aria-invalid` is `true`, then cleared (existing `dom`, `delivery-errors`, `pay-error-render` tests).
2. **Focus order**: `delivery-order.test.mjs` and the payment order tests pass unchanged.
3. **Non-error flows**: `cart-state`, `quantity`, `discount`, `gift-note`, `delivery-price`, `delivery-total`, `delivery-storage`, `delivery-restore`, `pay-processor`, `pay-flow`, `pay-format` pass unchanged.
4. **Raw processor text**: `renderRawError` output is unchanged in text, id and placement.

### Unit Tests

- Each cart, discount, delivery and payment code renders the exact coded string with no children.
- `announce` receives the coded string for each live region.
- No `fix` key in `ERRORS`, and no removed class names in `public/*.js`.
- `readFixes` returns a fix for every coded string (copy lint).

### Property-Based Tests

- For any code in each `ERRORS` table, `textContent === message` and `children.length === 0`.
- For any sequence of render and clear calls on a field, there is at most one `.field-error` element and `aria-describedby` has no stale tokens.
- For any code, the live region text equals the element text.

### Integration Tests

- Load the page with `public/familiar.js` and trigger a cart error, then check Wisp matches the coded string and exactly one `original` toggle exists (in a real browser at 390px, via Playwright, as a manual or scripted check).
- Run `npm run familiar:check` and `npm run familiar:audit` and confirm both pass.
- Walk the four-step checkout with a declined card and confirm the customer can retry (3-D Secure and decline paths unchanged).
