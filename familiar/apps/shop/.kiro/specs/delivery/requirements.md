# Requirements Document

## Introduction

Step 2 of the Tallow & Wick checkout collects the customer's contact details, the UK delivery address and the delivery method. No real card is charged anywhere in the Checkout. The step runs after the Cart_Step and before the Payment_Step. Tallow & Wick delivers in the UK only.

The customer chooses between Tracked 48, Next day (before a daily cut-off) and Click and collect. The delivery cost is added to the Order_Summary as soon as a method is chosen, so the total, including delivery, is known before payment. Choosing Click and collect hides the address fields, because the customer picks the order up from the workshop in Hollowmere.

The delivery details are kept in memory and in `sessionStorage`, so the step survives a reload. The current date in the Checkout is 2 December 2026.

## Glossary

- **Checkout**: The four-step Tallow & Wick single-page checkout in `public/`.
- **Delivery_Step**: Step 2 of the Checkout, the section `#step-delivery`.
- **Cart_Step**: Step 1 of the Checkout, the section `#step-cart`.
- **Payment_Step**: Step 3 of the Checkout, the section `#step-payment`.
- **Step_Indicator**: The progress display of the Checkout. On the Delivery_Step the Step_Indicator reads "Step 2 of 4".
- **Contact_Fields**: The email input `#delivery-email` and the full name input `#delivery-name`.
- **Address_Fields**: The address line 1 input `#delivery-line1`, the town or city input `#delivery-town` and the postcode input `#delivery-postcode`, grouped in `#delivery-address`.
- **Delivery_Details**: The values of the Contact_Fields, the Address_Fields and the chosen Delivery_Method.
- **Email_Format**: A value that, after spaces at both ends are trimmed, has one or more characters, then a single "@", then a domain that holds at least one "." with characters on both sides, and holds no space.
- **Postcode_Normalisation**: The conversion of a typed postcode by trimming spaces at both ends, removing all spaces inside, and converting letters to upper case.
- **UK_Postcode_Format**: A postcode that, after Postcode_Normalisation, matches 5 to 7 characters made of an outward code and an inward code. The outward code is 1 or 2 letters, then 1 digit, then an optional letter or digit. The inward code is 1 digit then 2 letters. Examples that match: SW1A 1AA, M1 1AE, CR2 6XH, DN55 1PT, W1A 0AX. The format check does not look the postcode up in a database.
- **Displayed_Postcode**: A UK_Postcode_Format postcode shown in upper case with a single space before the inward code, like "SW1A 1AA".
- **Non_UK_Postcode_Format**: A postcode that, after Postcode_Normalisation, does not match the UK_Postcode_Format and matches one of these well-formed postal codes from other countries: 4 digits, like 2000 (Australia style); 5 digits, like 90210 (US ZIP) or 10115 (Germany); 5 digits, a hyphen and 4 digits, like 90210-1234 (US ZIP+4); or the Canadian pattern of a letter, a digit, a letter, a digit, a letter and a digit, like K1A 0B1.
- **Invalid_Postcode**: A postcode that matches neither the UK_Postcode_Format nor the Non_UK_Postcode_Format, for example "HELLO", "SW1A", "12" or "SW1A 1A".
- **Delivery_Method**: One option of the radio group `#delivery-method`: Tracked_48, Next_Day or Click_And_Collect.
- **Tracked_48**: Royal Mail delivery in 2 to 3 working days, with tracking. The price is £3.95. The radio input is `#method-tracked48`. Tracked_48 is selected by default.
- **Next_Day**: Delivery on the next working day. The price is £6.50. The radio input is `#method-nextday`. Next_Day is available only before the Cut_Off_Time.
- **Click_And_Collect**: Pick-up of the order from the workshop in Hollowmere, free of charge, at £0.00. The radio input is `#method-collect`.
- **Cut_Off_Time**: 2:00pm (14:00:00) UK time. Next_Day is available from 00:00:00 up to 13:59:59 UK time and is not available from 14:00:00 up to 23:59:59 UK time.
- **UK_Time**: The current time read from the customer's device clock and rendered in the time zone Europe/London. The Checkout reads UK_Time when the Delivery_Step opens, when the customer changes the Delivery_Method, and when the customer activates the Continue_Button.
- **Cut_Off_Notice**: The text in the Next_Day option that states "Order before 2pm UK time for next-day delivery."
- **Cut_Off_Flag**: The text "Not available after 2pm" shown in the Next_Day option while UK_Time is at or after the Cut_Off_Time.
- **Address_Fields_Hidden_State**: The state in which the Address_Fields are not displayed, not in the tab order, set with the `hidden` attribute, and are not validated or required. The Address_Fields_Hidden_State applies while Click_And_Collect is chosen.
- **Delivery_Cost**: The price of the chosen Delivery_Method: £3.95, £6.50 or £0.00.
- **Order_Summary**: The summary of Item_Subtotal, discount, delivery and total, the section `#order-summary`. The Order_Summary reads the cart through `shop.getOrderSummary()`.
- **Continue_Button**: The primary action `#delivery-continue` of the Delivery_Step, labelled "Continue to payment".
- **Back_Button**: The secondary action `#delivery-back` of the Delivery_Step, labelled "Back to cart".
- **Cart_State**: The cart items with quantities, the gift note and the applied discount code, kept by the Cart_Step.
- **Field_Error**: An error element with class `field-error` and a unique id, referenced by its input through `aria-describedby`.
- **Test_Mode**: No real money moves in the Checkout.
- **Wick**: The ghost guide of the shop.

## Requirements

### Requirement 1: Contact details

<!-- familiar: anchor="#delivery-address" title="Who is this for?" tour="off" -->

**User Story:** As a gift buyer on my phone, I want to give my email and name once, so that the shop can send my order confirmation.

#### Acceptance Criteria

1. WHEN the customer reaches step 2, THE Delivery_Step SHALL show the Contact_Fields: an email input and a full name input, each with a visible text label.
2. THE Delivery_Step SHALL set `autocomplete="email"` on `#delivery-email` and `autocomplete="name"` on `#delivery-name`.
3. THE Delivery_Step SHALL set `type="email"` and `inputmode="email"` on `#delivery-email`.
4. WHEN the customer leaves `#delivery-email` with a value in Email_Format, THE Delivery_Step SHALL accept the email address.
5. IF the email field is empty or holds only spaces, THEN THE Checkout SHALL show the error "email_required: Enter your email address."
   - Fix: Type your email into the first box, like sam@example.com. Your order confirmation goes there.
   - Field: #delivery-email
6. IF the email value is not in Email_Format, THEN THE Checkout SHALL show the error "invalid_email: Your email address is not valid."
   - Fix: Check for an "@" and a dot after it, like sam@example.com. Remove any spaces and retype it.
   - Field: #delivery-email
   - Hint: Spaces at either end of your email are ignored.
7. IF the full name field is empty or holds only spaces, THEN THE Checkout SHALL show the error "delivery_name_required: Enter your full name."
   - Fix: Type your first and last name into the name box, like Sam Wickham.
   - Field: #delivery-name
8. WHILE Click_And_Collect is chosen, THE Delivery_Step SHALL keep the Contact_Fields displayed and required.

### Requirement 2: Address lines and town

<!-- familiar: anchor="#delivery-address" title="Where should it go?" tour="off" -->

**User Story:** As a customer having a candle delivered, I want to enter my street and town, so that the parcel finds my door.

#### Acceptance Criteria

1. WHILE Tracked_48 or Next_Day is chosen, THE Delivery_Step SHALL show the Address_Fields: address line 1, town or city, and postcode, each with a visible text label.
2. THE Delivery_Step SHALL set `autocomplete="address-line1"` on `#delivery-line1`, `autocomplete="address-level2"` on `#delivery-town` and `autocomplete="postal-code"` on `#delivery-postcode`.
3. THE Delivery_Step SHALL show the country as the fixed text "United Kingdom", so that the customer knows delivery is UK only.
4. IF address line 1 is empty or holds only spaces while the Address_Fields are displayed, THEN THE Checkout SHALL show the error "address_required: Enter the first line of your address."
   - Fix: Type the house number and street into the first address box, like 12 Beeswax Lane.
   - Field: #delivery-line1
5. IF the town or city is empty or holds only spaces while the Address_Fields are displayed, THEN THE Checkout SHALL show the error "town_required: Enter your town or city."
   - Fix: Type the town or city from your address, like Hollowmere.
   - Field: #delivery-town
6. WHEN the customer corrects an Address_Field, THE Delivery_Step SHALL remove the matching Field_Error and set `aria-invalid` to "false" on that input.

### Requirement 3: UK postcode

<!-- familiar: anchor="#delivery-postcode" title="Your postcode" say="A UK postcode, like SW1A 1AA. I check it as you type, so a typo gets caught before your parcel wanders off." -->

**User Story:** As a customer, I want my postcode checked as I type it, so that a typo does not delay my parcel and I know the shop delivers only in the UK.

#### Acceptance Criteria

1. WHEN the customer leaves `#delivery-postcode`, THE Delivery_Step SHALL apply Postcode_Normalisation to the value and check the result against the UK_Postcode_Format, then against the Non_UK_Postcode_Format.
2. WHEN a postcode matches the UK_Postcode_Format, THE Delivery_Step SHALL accept the postcode, whatever the case and whatever the spacing, and show the Displayed_Postcode in the field.
3. THE Delivery_Step SHALL accept each of these postcodes: SW1A 1AA, M1 1AE, CR2 6XH, DN55 1PT, W1A 0AX, and the same postcodes typed in lower case or without the space.
4. IF the postcode field is empty or holds only spaces while the Address_Fields are displayed, THEN THE Checkout SHALL show the error "postcode_required: Enter your postcode."
   - Fix: Type the postcode from your address, like SW1A 1AA. Capital or small letters both work, with or without the space.
   - Field: #delivery-postcode
5. IF the postcode matches the Invalid_Postcode definition, THEN THE Checkout SHALL show the error "invalid_postcode: This postcode is not valid."
   - Fix: A UK postcode has two parts, like SW1A 1AA, with the second part a digit then two letters. Check it against your address and retype it.
   - Field: #delivery-postcode
   - Hint: Capital or small letters both work, and the space can go anywhere or nowhere.
6. IF the postcode matches the Non_UK_Postcode_Format, THEN THE Checkout SHALL show the error "non_uk_postcode: We only deliver in the UK."
   - Fix: Use a UK postcode, like M1 1AE, for a UK address. For an address outside the UK, Click and collect from the workshop in Hollowmere is free.
   - Field: #delivery-postcode
7. WHEN the customer corrects the postcode, THE Delivery_Step SHALL remove the postcode Field_Error and set `aria-invalid` to "false" on `#delivery-postcode`.
8. WHILE Click_And_Collect is chosen, THE Delivery_Step SHALL skip every postcode check.

### Requirement 4: Delivery method

<!-- familiar: anchor="#delivery-method" title="How should it travel?" say="Pick how your candles travel. Each option shows its price and when it lands. Click and collect is free." -->

**User Story:** As a first-time customer, I want to see each delivery option with its price and speed, so that I can choose with confidence.

#### Acceptance Criteria

1. THE Delivery_Step SHALL show the Delivery_Method options as a radio group `#delivery-method` with a visible group label "Delivery method".
2. THE Delivery_Step SHALL show Tracked_48 with the text "Tracked 48", "Royal Mail, 2 to 3 working days, with tracking" and the price "£3.95".
3. THE Delivery_Step SHALL show Next_Day with the text "Next day", the price "£6.50" and the Cut_Off_Notice.
4. THE Delivery_Step SHALL show Click_And_Collect with the text "Click and collect", "Collect from the workshop in Hollowmere" and the price "Free".
5. WHEN the Delivery_Step opens for a customer with no saved Delivery_Method, THE Delivery_Step SHALL select Tracked_48.
6. THE Delivery_Step SHALL give each Delivery_Method radio input a tap target at least 44px high.
7. THE Delivery_Step SHALL allow one Delivery_Method at a time.
8. IF no Delivery_Method is selected when the customer activates the Continue_Button, THEN THE Checkout SHALL show the error "delivery_method_required: Choose a delivery method."
   - Fix: Tap one of the three options, like Tracked 48, before you tap Continue to payment.
   - Field: #method-tracked48
9. WHEN the customer chooses a Delivery_Method, THE Delivery_Step SHALL remove the delivery_method_required Field_Error.

### Requirement 5: Next day cut-off

<!-- familiar: anchor="#delivery-method" title="Next-day cut-off" tour="off" -->

**User Story:** As a customer who wants a gift quickly, I want to know when next-day delivery stops, so that I choose an option that works.

#### Acceptance Criteria

1. THE Delivery_Step SHALL show the Cut_Off_Notice inside the Next_Day option.
2. WHILE UK_Time is before the Cut_Off_Time, THE Delivery_Step SHALL allow the customer to choose Next_Day.
3. WHILE UK_Time is at or after the Cut_Off_Time, THE Delivery_Step SHALL show the Cut_Off_Flag in the Next_Day option and set `aria-disabled="true"` on `#method-nextday`.
4. IF the customer chooses Next_Day while UK_Time is at or after the Cut_Off_Time, THEN THE Checkout SHALL show the error "next_day_cutoff_passed: Next-day delivery is closed for today."
   - Fix: Choose Tracked 48, which arrives in 2 to 3 working days. You can also come back before 2:00pm UK time on another day for Next day.
   - Field: #method-nextday
5. WHEN the Next_Day error is shown, THE Delivery_Step SHALL keep the previously chosen Delivery_Method and the Delivery_Cost in the Order_Summary unchanged.
6. IF Next_Day is the chosen Delivery_Method and UK_Time is at or after the Cut_Off_Time when the customer activates the Continue_Button, THEN THE Checkout SHALL show the error "next_day_cutoff_passed: Next-day delivery is closed for today."
   - Fix: Choose Tracked 48, which arrives in 2 to 3 working days. You can also come back before 2:00pm UK time on another day for Next day.
   - Field: #method-nextday
7. WHEN the customer chooses Tracked_48 or Click_And_Collect, THE Delivery_Step SHALL remove the next_day_cutoff_passed Field_Error.
8. THE Delivery_Step SHALL read UK_Time from the customer's device clock rendered in the time zone Europe/London, whatever the customer's own time zone.

### Requirement 6: Click and collect

<!-- familiar: anchor="#delivery-method" title="Click and collect" tour="off" when="you choose Click and collect" -->

**User Story:** As a customer who lives near Hollowmere, I want to collect my order from the workshop, so that I pay no delivery and skip the address.

#### Acceptance Criteria

1. WHEN the customer chooses Click_And_Collect, THE Delivery_Step SHALL enter the Address_Fields_Hidden_State.
2. WHILE the Address_Fields are in the Address_Fields_Hidden_State, THE Delivery_Step SHALL keep the Contact_Fields displayed and required.
3. WHILE the Address_Fields are in the Address_Fields_Hidden_State, THE Delivery_Step SHALL remove every address, town and postcode Field_Error and skip the address, town and postcode checks when the customer activates the Continue_Button.
4. WHEN the customer chooses Click_And_Collect, THE Delivery_Step SHALL show the text "Collect from the workshop in Hollowmere. We email you when your order is ready."
5. WHEN the customer chooses Tracked_48 or Next_Day after Click_And_Collect, THE Delivery_Step SHALL display the Address_Fields again with the values typed before.
6. WHEN the Address_Fields are displayed again, THE Delivery_Step SHALL return keyboard focus to the Delivery_Method radio that the customer activated.
7. WHEN the customer chooses Click_And_Collect, THE Order_Summary SHALL show the delivery line as "Free" with a Delivery_Cost of £0.00.
8. THE Delivery_Step SHALL announce the change of the Address_Fields through a polite live region, with the text "Address fields hidden" or "Address fields shown".

### Requirement 7: Delivery cost and total

<!-- familiar: anchor="#order-summary" title="Your total, with delivery" tour="off" -->

**User Story:** As a nervous first-time customer, I want to see my total including delivery before I pay, so that I am not surprised.

#### Acceptance Criteria

1. WHEN the Delivery_Step opens, THE Order_Summary SHALL read the cart through `shop.getOrderSummary()` and show the Item_Subtotal, the discount, the delivery line and the total.
2. WHEN the customer chooses a Delivery_Method, THE Order_Summary SHALL show the Delivery_Cost on the delivery line within the same interaction.
3. WHEN the customer chooses a Delivery_Method, THE Order_Summary SHALL set the total to the Item_Subtotal minus the discount plus the Delivery_Cost.
4. WHEN the Delivery_Step opens with Tracked_48 selected by default, THE Order_Summary SHALL show a delivery line of £3.95.
5. WHILE the Delivery_Step is shown, THE Order_Summary SHALL label the total line "Total" and drop the label "Total before delivery".
6. THE Order_Summary SHALL show every amount in GBP with two decimal places.
7. WHEN the customer moves to the Payment_Step, THE Payment_Step SHALL show the same total as the total shown at the end of the Delivery_Step.
8. WHILE the viewport is narrower than 900px, THE Order_Summary SHALL be available from the collapsible Summary_Bar at the top of the Delivery_Step, with a tap target at least 44px high and `aria-expanded` set to the open state.
9. THE Delivery_Step SHALL show a notice that the Checkout is in Test_Mode and that no real card is charged.

### Requirement 8: Moving between steps

<!-- familiar: anchor="#step-delivery" title="Back and forward" tour="off" -->

**User Story:** As a customer, I want to go back to my cart and forward to payment without losing what I typed, so that I can change my mind safely.

#### Acceptance Criteria

1. THE Delivery_Step SHALL show the Step_Indicator reading "Step 2 of 4" and set `aria-current="step"` on the current step.
2. THE Delivery_Step SHALL show the Back_Button and the Continue_Button at the bottom of the step, with the Continue_Button full width on a 390px viewport.
3. WHEN the customer activates the Back_Button, THE Checkout SHALL move to the Cart_Step, keep the Cart_State and keep every typed Delivery_Details value.
4. WHEN the Checkout moves to step 2, THE Checkout SHALL move keyboard focus to the heading of `#step-delivery`.
5. WHEN the customer activates the Continue_Button, THE Delivery_Step SHALL validate every displayed field and the Delivery_Method.
6. IF one or more displayed fields are invalid when the customer activates the Continue_Button, THEN THE Delivery_Step SHALL stay on step 2, show a Field_Error for each invalid field and move keyboard focus to the first invalid field in page order.
7. WHEN the customer activates the Continue_Button with every displayed field valid and an allowed Delivery_Method chosen, THE Checkout SHALL move to the Payment_Step, the section `#step-payment`.
8. WHEN the Checkout moves to step 3, THE Checkout SHALL move keyboard focus to the heading of `#step-payment`.
9. WHEN the customer returns to step 2 from a later step, THE Delivery_Step SHALL show the saved Delivery_Details.
10. THE Delivery_Step SHALL ignore the hidden Address_Fields when the Checkout validates the step.

### Requirement 9: Empty cart guard

<!-- familiar: anchor="#step-delivery" title="Back to your candles" tour="off" -->

**User Story:** As a customer who arrives at delivery with nothing in the cart, I want to be sent back to the cart, so that I never pay for an empty order.

#### Acceptance Criteria

1. IF the Cart_State has no cart items when the Checkout would open the Delivery_Step, THEN THE Checkout SHALL move to the Cart_Step and keep the Delivery_Step closed.
2. WHEN the Checkout sends the customer back to the Cart_Step because of an empty cart, THE Checkout SHALL move keyboard focus to the Empty_Cart_State heading of the Cart_Step.
3. WHEN the customer reloads the Checkout with saved Delivery_Details and an empty Cart_State, THE Checkout SHALL open the Cart_Step.

### Requirement 10: Saving the delivery details

<!-- familiar: anchor="#step-delivery" title="Your details are kept safe" tour="off" -->

**User Story:** As a customer who reloads the page by accident, I want my delivery details to stay, so that I do not have to type them again.

#### Acceptance Criteria

1. THE Delivery_Step SHALL keep the Delivery_Details in memory.
2. WHEN the Delivery_Details change, THE Delivery_Step SHALL save the Delivery_Details to `sessionStorage` inside a try/catch block.
3. WHEN the Checkout loads and `sessionStorage` holds valid Delivery_Details, THE Delivery_Step SHALL restore the Contact_Fields, the Address_Fields and the Delivery_Method.
4. IF `sessionStorage` is unavailable or throws an error, THEN THE Checkout SHALL continue with the in-memory Delivery_Details.
5. IF `sessionStorage` holds Delivery_Details that cannot be parsed, THEN THE Delivery_Step SHALL ignore the saved value and show the default Delivery_Step with Tracked_48 selected.
6. WHEN the Delivery_Details are saved and then restored, THE Delivery_Step SHALL show the same values and the same Delivery_Method as before the save.
7. WHEN a restored Delivery_Method is Next_Day and UK_Time is at or after the Cut_Off_Time, THE Delivery_Step SHALL select Tracked_48.

### Requirement 11: Accessible error display

<!-- familiar: anchor="#step-delivery" title="Fixing mistakes" tour="off" -->

**User Story:** As a customer who uses a screen reader, I want errors announced next to the field, so that I can find and fix them.

#### Acceptance Criteria

1. THE Delivery_Step SHALL render each error as a Field_Error with a unique id.
2. WHEN a Field_Error is shown, THE Delivery_Step SHALL set `aria-describedby` on the related input to the id of that Field_Error and set `aria-invalid` to "true" on that input.
3. WHEN a Field_Error is shown, THE Delivery_Step SHALL announce the error text through a live region.
4. WHEN the customer corrects a field, THE Delivery_Step SHALL remove its Field_Error and set `aria-invalid` to "false".
5. THE Delivery_Step SHALL show the error text in colour `#a8321e` on background `#fbeae4` together with text, so that colour is not the only signal.
6. THE Delivery_Step SHALL give each field and each Delivery_Method radio an accessible name.

### Requirement 12: Tone and wording of messages

<!-- familiar: anchor="#step-delivery" title="Wick's messages" tour="off" -->

**User Story:** As a nervous first-time customer, I want messages that are calm and specific, so that I trust the shop with my address.

#### Acceptance Criteria

1. WHEN a coded error is shown, THE Delivery_Step SHALL show Wick's fix text as the main message and the original coded string behind an "original" button.
2. THE Delivery_Step SHALL write each fix as a literal instruction that names the format, example or button to use.
3. THE Delivery_Step SHALL keep each fix to 2 sentences or fewer.
4. THE Delivery_Step SHALL exclude any statement that blames the customer in each fix.
5. THE Delivery_Step SHALL exclude any joke about the customer's money and any pressure to buy more or to hurry in each fix.
6. THE Delivery_Step SHALL exclude the error code as the main message in each fix.

### Requirement 13: Responsive layout, contrast and motion

<!-- familiar: anchor="#step-delivery" title="Comfortable on a phone" tour="off" -->

**User Story:** As a customer on a phone, I want the step to work at 390px, so that I can order from an Instagram link.

#### Acceptance Criteria

1. THE Delivery_Step SHALL lay out without horizontal scrolling at a viewport width of 390px.
2. THE Delivery_Step SHALL set each input font size to at least 17px and each tap target to at least 44px high.
3. THE Delivery_Step SHALL show a focus ring of 3px in colour `#c2552d` with a 2px offset on each interactive element.
4. WHERE the customer has set prefers-reduced-motion, THE Delivery_Step SHALL show and hide the Address_Fields and update the Order_Summary without animation.
5. THE Delivery_Step SHALL keep text and interactive elements at WCAG 2.2 AA contrast.
6. THE Delivery_Step SHALL keep each tap target at least 24px by 24px clear of neighbouring targets, in line with WCAG 2.2 target size.

## Element ids used by this spec

Section ids already in `structure.md`: `#step-delivery`, `#delivery-address`, `#delivery-method`, `#order-summary`, `#step-payment`, `#step-cart`.

New input and control ids: `#delivery-email`, `#delivery-name`, `#delivery-line1`, `#delivery-town`, `#delivery-postcode`, `#method-tracked48`, `#method-nextday`, `#method-collect`, `#delivery-back`, `#delivery-continue`.

Each id appears once in `public/index.html`. The ids `#delivery-email`, `#delivery-name`, `#delivery-line1`, `#delivery-town`, `#delivery-postcode`, `#method-tracked48`, `#method-nextday`, `#method-collect`, `#delivery-back` and `#delivery-continue` are not listed in `structure.md`.
