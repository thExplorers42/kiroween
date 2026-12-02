# Requirements Document

## Introduction

Step 1 of the Tallow & Wick checkout is the cart. The customer sees three hand-poured candles from the small catalogue, chooses a quantity for each, can remove a candle, can add an optional gift note, can apply a discount code, and sees the order total before moving on. No real card is charged anywhere in the Checkout. The cart runs before Delivery (step 2) and Payment (step 3), and the cart state is carried into both.

The cart keeps its state in memory and in `sessionStorage`, so the cart survives a reload. Delivery cost is not known until the customer chooses a delivery method in step 2, so the Order_Summary shows a placeholder for delivery until then.

## Glossary

- **Checkout**: The four-step Tallow & Wick single-page checkout in `public/`.
- **Cart_Step**: Step 1 of the Checkout, the section `#step-cart`.
- **Catalogue**: The three candles the shop sells in the Cart_Step, listed in `#cart-items`.
- **Cart_Item**: One row of the Catalogue, with its candle, Quantity_Stepper, price and Remove_Button.
- **Candle_Jar**: The decorative jar drawn with CSS on each Cart_Item. The Candle_Jar uses no image file and carries `aria-hidden="true"`.
- **Fig_And_Cedar**: Candle with scent notes fig leaf, cedar and warm musk, burn time 40 hours, price £18.00, stock 10. Its quantity input is `#qty-fig-cedar`.
- **Pepper_And_Amber**: Candle with scent notes black pepper, amber and smoked vanilla, burn time 55 hours, price £22.00, stock 6. Its quantity input is `#qty-pepper-amber`.
- **Winter_Pear**: Candle with scent notes ripe pear, clove and white tea, burn time 35 hours, price £16.50, stock 4. Its quantity input is `#qty-winter-pear`.
- **Stock**: The number of units of a candle that the workshop has available. The Stock of each candle is listed above. <!-- familiar: private -->
- **Quantity_Stepper**: The control on a Cart_Item made of a minus button, a quantity input and a plus button. The allowed quantity is 1 to 6.
- **Max_Quantity**: The highest quantity of one candle in one order, which is 6.
- **Remove_Button**: The button on a Cart_Item that removes the candle from the cart.
- **Empty_Cart_State**: The content shown in `#cart-empty` when the cart has no Cart_Items.
- **Burn_Time**: Roughly how many hours a candle lasts if burned 2 to 3 hours at a time, shown in hours.
- **Gift_Note**: The optional message for the recipient, entered in `#gift-note-input` inside the section `#gift-note`. The Gift_Note has a maximum of 150 characters.
- **Character_Counter**: The live text beside the Gift_Note that shows the characters used out of 150, in the element `#gift-note-count`.
- **Discount_Section**: The section `#discount` with the code input `#discount-code`, the Apply_Button `#discount-apply` and the Remove_Discount_Button `#discount-remove`.
- **Apply_Button**: The button that applies the code typed into `#discount-code`.
- **Remove_Discount_Button**: The button that removes an applied discount code.
- **HAUNT10**: The valid discount code. HAUNT10 gives 10% off the item subtotal. <!-- familiar: private -->
- **WAXOFF15**: The expired discount code. WAXOFF15 expired on 31 October 2026. The current date in the Checkout is 2 December 2026. <!-- familiar: private -->
- **Code_Matching**: Comparison of the typed code with the known codes after trimming spaces at both ends and ignoring upper and lower case.
- **Item_Subtotal**: The sum of price multiplied by quantity for every Cart_Item, before discount and delivery.
- **Discount_Amount**: The Item_Subtotal multiplied by 0.10 when HAUNT10 is applied, rounded to the nearest penny with halves rounded up. The Discount_Amount is 0 when no code is applied.
- **Order_Summary**: The summary of Item_Subtotal, Discount_Amount, delivery and total, the section `#order-summary`.
- **Summary_Bar**: The collapsible bar of the Order_Summary on a 390px viewport. It carries `aria-expanded` and shows the total while collapsed.
- **Delivery_Placeholder**: The text "Calculated in step 2", shown as the delivery line until the customer chooses a delivery method.
- **Continue_Button**: The primary action `#cart-continue` of the Cart_Step, labelled "Continue to delivery".
- **Cart_State**: The Cart_Items with quantities, the Gift_Note and the applied discount code.
- **Field_Error**: An error element with class `field-error` and a unique id, referenced by its input through `aria-describedby`.
- **Test_Mode**: No real money moves in the Checkout.
- **Wick**: The ghost guide of the shop.

## Requirements

### Requirement 1: Catalogue of candles

<!-- familiar: anchor="#cart-items" title="Your candles" say="Three candles, poured in the stockroom. Plus and minus change how many; Remove sends one back to the shelf." -->

**User Story:** As a gift buyer on my phone, I want to see the three candles with their scent and burn time, so that I can choose the right gift.

#### Acceptance Criteria

1. WHEN the Checkout loads for a customer with no saved Cart_State, THE Cart_Step SHALL show exactly 3 Cart_Items: Fig_And_Cedar, Pepper_And_Amber and Winter_Pear, each with a quantity of 1.
2. THE Cart_Step SHALL show on each Cart_Item the candle name, the scent notes, the Burn_Time in hours, and the price in GBP with two decimal places.
3. THE Cart_Step SHALL show on each Cart_Item a Candle_Jar drawn with CSS and without an image file.
4. THE Cart_Step SHALL set `aria-hidden="true"` on each Candle_Jar.
5. THE Cart_Step SHALL show the line total, which is price multiplied by quantity, on each Cart_Item.
6. WHEN the customer changes a quantity, THE Cart_Step SHALL update the line total, the Item_Subtotal and the Order_Summary within the same interaction.
7. THE Cart_Step SHALL show the Cart_Items in a single column at a viewport width of 390px.
8. THE Cart_Step SHALL show the Burn_Time with the unit "hours", for example "40 hours".

### Requirement 2: Quantity stepper

<!-- familiar: anchor="#cart-items" title="Quantity" tour="off" -->

**User Story:** As a customer, I want to change how many of each candle I buy, so that I can order one or two as gifts.

#### Acceptance Criteria

1. THE Quantity_Stepper SHALL accept whole-number quantities from 1 to 6.
2. THE Quantity_Stepper SHALL show a minus button and a plus button, each at least 44px wide and 44px high.
3. THE Quantity_Stepper SHALL give the minus button the accessible label "Decrease quantity of" followed by the candle name, and the plus button the accessible label "Increase quantity of" followed by the candle name.
4. THE Quantity_Stepper SHALL give the quantity input the accessible label "Quantity of" followed by the candle name.
5. WHEN the customer activates the plus button and the quantity is below the Max_Quantity and below the Stock, THE Quantity_Stepper SHALL increase the quantity by 1.
6. WHEN the customer activates the minus button and the quantity is above 1, THE Quantity_Stepper SHALL decrease the quantity by 1.
7. WHILE the quantity is 1, THE Quantity_Stepper SHALL set `aria-disabled="true"` on the minus button, so that the Remove_Button is the only way to drop the candle.
8. IF the customer sets the quantity of any candle above the Max_Quantity, THEN THE Checkout SHALL show the error "quantity_limit: You can order up to 6 of each candle."
   - Fix: Type a number from 1 to 6, or tap the minus button until the box shows 6.
   - Field: #qty-fig-cedar
9. IF the customer sets the quantity of Winter_Pear above its Stock of 4, THEN THE Checkout SHALL show the error "out_of_stock: Only 4 of Winter Pear are in stock."
   - Fix: Set the Winter Pear quantity to 4 or fewer, by typing 4 or tapping the minus button. The other two candles can go up to 6.
   - Field: #qty-winter-pear
10. IF the quantity input is empty, zero, negative, or not a whole number, THEN THE Checkout SHALL show the error "invalid_quantity: Enter a whole number of candles."
    - Fix: Type a whole number from 1 to 6, like 2. To drop the candle from your order, tap its Remove button.
    - Field: #qty-fig-cedar
11. WHEN a quantity error is shown, THE Cart_Step SHALL keep the last valid quantity in the Cart_State and in the Order_Summary.
12. WHEN the customer corrects a quantity to a valid value, THE Cart_Step SHALL remove the matching Field_Error.

### Requirement 3: Removing a candle and the empty cart

<!-- familiar: anchor="#cart-empty" title="Empty cart" tour="off" -->

**User Story:** As a customer, I want to remove a candle I no longer want and still know what to do next, so that I am never stuck on an empty page.

#### Acceptance Criteria

1. THE Cart_Step SHALL show a Remove_Button on each Cart_Item with the accessible label "Remove" followed by the candle name.
2. WHEN the customer activates a Remove_Button, THE Cart_Step SHALL remove that Cart_Item and update the Order_Summary.
3. WHEN the customer activates a Remove_Button, THE Cart_Step SHALL move keyboard focus to the next Cart_Item, or to the Empty_Cart_State heading when no Cart_Item remains.
4. WHEN the cart has no Cart_Items, THE Cart_Step SHALL show the Empty_Cart_State with the message "Your cart is empty" and a button labelled "Add the candles back".
5. WHEN the customer activates the "Add the candles back" button, THE Cart_Step SHALL restore the 3 Cart_Items with a quantity of 1 each.
6. WHILE the cart has no Cart_Items, THE Order_Summary SHALL show an Item_Subtotal of £0.00 and a total of £0.00.
7. WHILE the cart has no Cart_Items, THE Cart_Step SHALL set `aria-disabled="true"` on the Continue_Button.
8. IF the customer activates the Continue_Button while the cart has no Cart_Items, THEN THE Checkout SHALL show the error "empty_cart: Your cart has no candles in it."
   - Fix: Tap Add the candles back, then choose a quantity of 1 to 6 for at least one candle. Then tap Continue to delivery.
   - Field: #cart-continue
9. WHEN the customer adds the candles back, THE Cart_Step SHALL remove the empty_cart Field_Error and set `aria-disabled="false"` on the Continue_Button.

### Requirement 4: Gift note

<!-- familiar: anchor="#gift-note" title="Gift note" tour="off" -->

**User Story:** As a gift buyer, I want to add a short message for the recipient, so that the gift feels personal.

#### Acceptance Criteria

1. THE Cart_Step SHALL show the Gift_Note as an optional multi-line input `#gift-note-input` with a visible label "Gift note (optional)".
2. WHILE the Gift_Note is empty, THE Cart_Step SHALL treat the Gift_Note as valid.
3. WHILE the customer types in the Gift_Note, THE Character_Counter SHALL show the number of characters used out of 150, in the form "12 / 150".
4. WHEN the Character_Counter value changes, THE Cart_Step SHALL announce the count through a polite live region no more than once per second.
5. IF the Gift_Note has more than 150 characters, THEN THE Checkout SHALL show the error "gift_note_too_long: Your gift note is over 150 characters."
   - Fix: Shorten the note to 150 characters or fewer. The counter under the box shows how many you have used, like 163 / 150.
   - Field: #gift-note-input
6. WHEN the customer corrects the Gift_Note to 150 characters or fewer, THE Cart_Step SHALL remove the gift_note_too_long Field_Error.
7. THE Cart_Step SHALL keep the Gift_Note in the Cart_State.
8. THE Cart_Step SHALL set the Gift_Note input font size to at least 17px.

### Requirement 5: Discount code

<!-- familiar: anchor="#discount" title="Discount code" say="Got a code? Type it and press Apply. The saving lands in your total straight away, no seance needed." -->

**User Story:** As a customer with a discount code, I want to apply it and see the saving, so that I know the new total before I pay.

#### Acceptance Criteria

1. THE Discount_Section SHALL show the code input `#discount-code` with a visible label "Discount code" and the Apply_Button.
2. WHEN the customer activates the Apply_Button with the code HAUNT10 in any mix of upper and lower case, with or without spaces at either end, THE Cart_Step SHALL apply a 10% discount to the Item_Subtotal using Code_Matching.
3. WHEN HAUNT10 is applied, THE Order_Summary SHALL show the Discount_Amount as a negative GBP value and the total reduced by the Discount_Amount.
4. WHEN HAUNT10 is applied, THE Discount_Section SHALL show the applied code and the Remove_Discount_Button, and SHALL announce "Discount applied" through a polite live region.
5. WHEN the customer changes a quantity or removes a Cart_Item while HAUNT10 is applied, THE Order_Summary SHALL recalculate the Discount_Amount from the new Item_Subtotal.
6. WHEN the customer activates the Remove_Discount_Button, THE Cart_Step SHALL remove the discount and set the Discount_Amount to 0.
7. IF the customer activates the Apply_Button with an empty code field or a field that holds only spaces, THEN THE Checkout SHALL show the error "code_required: Enter a discount code."
   - Fix: Type your code into the box, like HAUNT10, then tap Apply. Capital letters or small letters both work.
   - Field: #discount-code
8. IF the typed code does not match a known code under Code_Matching, THEN THE Checkout SHALL show the error "invalid_code: This discount code is not valid."
   - Fix: Check the code for a mistyped letter or digit, like HAUNT10 with a zero. Retype it without extra characters and tap Apply.
   - Field: #discount-code
   - Hint: Codes work in capitals or small letters, and spaces at the ends are ignored.
9. IF the typed code matches WAXOFF15 under Code_Matching, THEN THE Checkout SHALL show the error "code_expired: This discount code expired on 31 October 2026."
   - Fix: That code can no longer be used, so clear the box and type another code, like HAUNT10. You can also carry on without a code.
   - Field: #discount-code
10. WHEN a discount error is shown, THE Cart_Step SHALL keep any previously applied discount unchanged.
11. WHEN the customer corrects the code input, THE Cart_Step SHALL remove the discount Field_Error.
12. THE Cart_Step SHALL keep the applied discount code in the Cart_State.
13. THE Cart_Step SHALL set the font size of `#discount-code` to at least 17px and the height of the Apply_Button to at least 44px.

### Requirement 6: Order summary and total

<!-- familiar: anchor="#order-summary" title="Your total" say="This is what you will pay, and it follows you down the page. No surprise fees lurking on the stairs." -->

**User Story:** As a nervous first-time customer, I want to see my total at all times, so that I am not surprised later.

#### Acceptance Criteria

1. THE Order_Summary SHALL show the Item_Subtotal, the Discount_Amount, the delivery line and the total.
2. WHILE the customer has not chosen a delivery method, THE Order_Summary SHALL show the Delivery_Placeholder on the delivery line.
3. WHILE the customer has not chosen a delivery method, THE Order_Summary SHALL label the total line "Total before delivery".
4. WHILE the viewport is 900px wide or wider, THE Order_Summary SHALL stay in a sticky column beside the Cart_Items.
5. WHILE the viewport is narrower than 900px, THE Order_Summary SHALL appear as the Summary_Bar.
6. WHILE the Summary_Bar is collapsed, THE Summary_Bar SHALL show the total and set `aria-expanded="false"`.
7. WHEN the customer activates the Summary_Bar, THE Order_Summary SHALL expand to show the Item_Subtotal, the Discount_Amount, the delivery line and the total, and the Summary_Bar SHALL set `aria-expanded="true"`.
8. WHEN the customer activates the expanded Summary_Bar, THE Order_Summary SHALL collapse and the Summary_Bar SHALL set `aria-expanded="false"`.
9. THE Summary_Bar SHALL be a button with a tap target at least 44px high.
10. WHEN the cart changes, THE Order_Summary SHALL update the total within the same interaction.
11. THE Order_Summary SHALL show every amount in GBP with two decimal places.
12. THE Order_Summary SHALL calculate the total as the Item_Subtotal minus the Discount_Amount.
13. THE Cart_Step SHALL show a notice that the Checkout is in Test_Mode.

### Requirement 7: Continue to delivery

<!-- familiar: anchor="#step-cart" title="Continue to delivery" tour="off" -->

**User Story:** As a customer with the candles I want, I want to move on to delivery, so that I can finish my order.

#### Acceptance Criteria

1. THE Cart_Step SHALL show one Continue_Button, full width on a 390px viewport, at the bottom of the step.
2. WHEN the customer activates the Continue_Button with at least one Cart_Item and no active Field_Error, THE Checkout SHALL move to step 2, the section `#step-delivery`.
3. WHEN the Checkout moves to step 2, THE Checkout SHALL move keyboard focus to the heading of `#step-delivery`.
4. WHEN the customer activates the Continue_Button while a quantity, Gift_Note or discount Field_Error is shown, THE Cart_Step SHALL stay on step 1 and move keyboard focus to the first invalid field.
5. WHEN the customer returns to step 1 from a later step, THE Cart_Step SHALL show the saved Cart_State.

### Requirement 8: Saving the cart

<!-- familiar: anchor="#step-cart" title="Your cart is kept safe" tour="off" -->

**User Story:** As a customer who reloads the page by accident, I want my cart to stay, so that I do not have to start again.

#### Acceptance Criteria

1. THE Cart_Step SHALL keep the Cart_State in memory.
2. WHEN the Cart_State changes, THE Cart_Step SHALL save the Cart_State to `sessionStorage` inside a try/catch block.
3. WHEN the Checkout loads and `sessionStorage` holds a valid Cart_State, THE Cart_Step SHALL restore the Cart_Items, quantities, Gift_Note and discount code.
4. IF `sessionStorage` is unavailable or throws an error, THEN THE Checkout SHALL continue with the in-memory Cart_State.
5. IF `sessionStorage` holds a Cart_State that cannot be parsed, THEN THE Cart_Step SHALL ignore the saved value and show the default cart from Requirement 1.
6. WHEN the Cart_State is saved and then restored, THE Cart_Step SHALL show the same Cart_Items, quantities, Gift_Note and discount code as before the save.
7. WHEN a restored quantity is outside 1 to 6 or above the Stock of that candle, THE Cart_Step SHALL set the quantity to the nearest allowed value.

### Requirement 9: Accessible error display

<!-- familiar: anchor="#step-cart" title="Fixing mistakes" tour="off" -->

**User Story:** As a customer who uses a screen reader, I want errors announced next to the field, so that I can find and fix them.

#### Acceptance Criteria

1. THE Cart_Step SHALL render each error as a Field_Error with a unique id.
2. WHEN a Field_Error is shown, THE Cart_Step SHALL set `aria-describedby` on the related input to the id of that Field_Error and set `aria-invalid` to "true" on that input.
3. WHEN a Field_Error is shown, THE Cart_Step SHALL announce the error text through a live region.
4. WHEN the customer activates the Continue_Button with one or more invalid fields, THE Cart_Step SHALL move keyboard focus to the first invalid field.
5. WHEN the customer corrects a field, THE Cart_Step SHALL remove its Field_Error and set `aria-invalid` to "false".
6. THE Cart_Step SHALL show the error text in colour `#a8321e` on background `#fbeae4` together with text, so that colour is not the only signal.

### Requirement 10: Tone and wording of messages

<!-- familiar: anchor="#step-cart" title="Wick's messages" tour="off" -->

**User Story:** As a nervous first-time customer, I want messages that are calm and specific, so that I trust the shop with my order.

#### Acceptance Criteria

1. WHEN a coded error is shown, THE Cart_Step SHALL show Wick's fix text as the main message and the original coded string behind an "original" button.
2. THE Cart_Step SHALL write each fix as a literal instruction that names the number, format or button to use.
3. THE Cart_Step SHALL keep each fix to 2 sentences or fewer.
4. THE Cart_Step SHALL exclude any statement that blames the customer in each fix.
5. THE Cart_Step SHALL exclude any joke about the customer's money and any pressure to buy more or to hurry in each fix.
6. THE Cart_Step SHALL exclude the error code as the main message in each fix.

### Requirement 11: Responsive layout, contrast and motion

<!-- familiar: anchor="#step-cart" title="Comfortable on a phone" tour="off" -->

**User Story:** As a customer on a phone, I want the step to work at 390px, so that I can shop from an Instagram link.

#### Acceptance Criteria

1. THE Cart_Step SHALL lay out without horizontal scrolling at a viewport width of 390px.
2. THE Cart_Step SHALL show a focus ring of 3px in colour `#c2552d` with a 2px offset on each interactive element.
3. THE Cart_Step SHALL set each input font size to at least 17px and each tap target to at least 44px high.
4. WHERE the customer has set prefers-reduced-motion, THE Cart_Step SHALL expand and collapse the Summary_Bar and update totals without animation.
5. THE Cart_Step SHALL keep text and interactive elements at WCAG 2.2 AA contrast.
6. THE Cart_Step SHALL give each interactive element an accessible name.

## Element ids used by this spec

Section ids: `#step-cart`, `#cart-items`, `#cart-empty`, `#gift-note`, `#discount`, `#order-summary`.

Input and control ids: `#qty-fig-cedar`, `#qty-pepper-amber`, `#qty-winter-pear`, `#gift-note-input`, `#gift-note-count`, `#discount-code`, `#discount-apply`, `#discount-remove`, `#cart-continue`.

The new ids `#cart-empty` and `#gift-note` are the only ids not already listed in `structure.md`. Each id appears once in `public/index.html`.
