# Requirements Document

## Introduction

Step 3 of the Tallow & Wick checkout collects card details and pays for the order in test mode. No real card is charged. The step validates the card on the device, shows the test card numbers, simulates a card processor in `public/pay.js`, simulates a 3-D Secure bank check, and turns each processor result into a message with a literal fix. The step runs after Delivery and before Confirmation, and the total, including delivery, stays visible throughout.

The processor result `processing_error` is deliberately not specified here. Familiar's live rewrite endpoint covers it.

## Glossary

- **Checkout**: The four-step Tallow & Wick single-page checkout in `public/`.
- **Payment_Step**: Step 3 of the Checkout, the section `#step-payment`.
- **Card_Fields**: The four inputs of the Payment_Step: card number `#card-number`, expiry `#card-expiry`, security code `#card-cvc`, and name on card `#card-name`, grouped in `#card-fields`.
- **Card_Validator**: The client-side validation in `public/pay.js` that runs before the Test_Processor.
- **Test_Processor**: The simulated card processor in `public/pay.js` that returns a result for each test card number.
- **Test_Card_List**: The visible list of test card numbers and their outcomes, the section `#test-cards`.
- **Bank_Check_Dialog**: The simulated 3-D Secure dialog shown for card 4000 0027 6000 3184.
- **Order_Summary**: The summary of items, delivery and total, the section `#order-summary`.
- **Pay_Button**: The single primary action of the Payment_Step.
- **Field_Error**: An error element with class `field-error` and a unique id, referenced by its input through `aria-describedby`.
- **CVC**: The security code on the card. It has 3 digits, or 4 digits on an Amex card.
- **Amex_Card**: A card number that starts with 34 or 37.
- **Luhn_Check**: The standard checksum used to detect mistyped card numbers.
- **3-D Secure**: An extra check by the customer's bank before a payment goes through.
- **Test_Mode**: No real money moves. Test card numbers are shown on the Payment_Step.
- **Wick**: The ghost guide of the shop.

## Requirements

### Requirement 1: Payment step and card fields

<!-- familiar: anchor="#card-fields" title="Your card details" say="Card number, expiry, security code and name. Test mode means nothing real is charged, so be brave." -->

**User Story:** As a gift buyer on my phone, I want clear card fields, so that I can pay in under two minutes.

#### Acceptance Criteria

1. WHEN the customer reaches step 3, THE Payment_Step SHALL show the Card_Fields for card number, expiry in MM/YY format, security code, and name on card.
2. THE Payment_Step SHALL label each of the Card_Fields with a visible text label.
3. THE Payment_Step SHALL show one Pay_Button, full width on a 390px viewport, at the bottom of the step.
4. WHILE the customer types a card number, THE Payment_Step SHALL group the digits in blocks of 4 separated by spaces.
5. WHILE the customer types an expiry, THE Payment_Step SHALL insert a "/" after the second digit.
6. THE Payment_Step SHALL set each Card_Field input font size to at least 17px and each tap target to at least 44px high.
7. THE Payment_Step SHALL label the Pay_Button with the order total, including delivery.

### Requirement 2: Total visible before paying

<!-- familiar: anchor="#order-summary" title="Your total" tour="off" -->

**User Story:** As a nervous first-time customer, I want to see my total including delivery before I pay, so that I am not surprised.

#### Acceptance Criteria

1. WHILE the Payment_Step is shown, THE Order_Summary SHALL show the item subtotal, the delivery cost, any discount, and the total.
2. WHEN the customer reaches step 3, THE Payment_Step SHALL show the same total as the total shown at the end of step 2.
3. WHILE the viewport is 390px wide, THE Order_Summary SHALL be available from a collapsible bar at the top of the Payment_Step.
4. THE Payment_Step SHALL show a notice that the Checkout is in Test_Mode and that no real card is charged.

### Requirement 3: Test card list

<!-- familiar: anchor="#test-cards" title="Test cards you can try" say="These cards make a payment go through, get declined or ask for a bank check. Try a bad one; I will translate the bad news." -->

**User Story:** As a tester of the demo shop, I want to see which test cards give which result, so that I can try every outcome.

#### Acceptance Criteria

1. THE Payment_Step SHALL show the Test_Card_List with each card number and its outcome.
2. THE Test_Card_List SHALL include 4242 4242 4242 4242 with outcome success.
3. THE Test_Card_List SHALL include 4000 0000 0000 0002 with outcome generic decline.
4. THE Test_Card_List SHALL include 4000 0000 0000 9995 with outcome insufficient funds.
5. THE Test_Card_List SHALL include 4000 0000 0000 0069 with outcome expired card.
6. THE Test_Card_List SHALL include 4000 0000 0000 0127 with outcome wrong security code.
7. THE Test_Card_List SHALL include 4000 0027 6000 3184 with outcome needs 3-D Secure, then success.
8. WHEN the customer activates a card number in the Test_Card_List, THE Payment_Step SHALL copy that number into the card number field.
9. THE Test_Card_List SHALL state that any future expiry and any 3 digits work as the security code.

### Requirement 4: Card number validation

<!-- familiar: anchor="#card-fields" title="Card number" tour="off" -->

**User Story:** As a customer, I want a mistyped card number caught on the spot, so that I can fix it before paying.

#### Acceptance Criteria

1. WHEN the customer leaves the card number field, THE Card_Validator SHALL check that the number has 13 to 19 digits after spaces are removed.
2. WHEN the customer leaves the card number field with a number of 13 to 19 digits, THE Card_Validator SHALL apply the Luhn_Check to the number.
3. IF the card number field is empty, THEN THE Checkout SHALL show the error "card_number_required: Enter a card number."
   - Fix: Pop the 16 digits from the front of your card into the first box, like 4242 4242 4242 4242. Spaces are fine.
   - Field: #card-number
4. IF the card number has fewer than 13 or more than 19 digits, THEN THE Checkout SHALL show the error "incomplete_number: Your card number is incomplete."
   - Fix: Count the digits on the front of your card: most cards have 16, Amex has 15. Retype the number from the start.
   - Field: #card-number
5. IF the card number fails the Luhn_Check, THEN THE Checkout SHALL show the error "invalid_number: Your card number is invalid."
   - Fix: One digit is off, so read the number on your card again, left to right, and retype it. To try a test card, tap one in the list below.
   - Field: #card-number

### Requirement 5: Expiry validation

<!-- familiar: anchor="#card-fields" title="Expiry date" tour="off" -->

**User Story:** As a customer, I want my expiry date checked as I type, so that I do not lose time on a failed payment.

#### Acceptance Criteria

1. WHEN the customer leaves the expiry field, THE Card_Validator SHALL check that the value matches MM/YY with a month from 01 to 12.
2. WHEN the customer leaves the expiry field with a value in MM/YY format, THE Card_Validator SHALL check that the last day of the expiry month is not earlier than the current date.
3. IF the expiry field is empty or not in MM/YY format, THEN THE Checkout SHALL show the error "invalid_expiry: Your card's expiry date is invalid."
   - Fix: Type the month and year as 4 digits, like 08/28 for August 2028. The date is on the front of your card, under the number.
   - Field: #card-expiry
4. IF the expiry month and year are in the past, THEN THE Checkout SHALL show the error "expired_date: Your card's expiry date is in the past."
   - Fix: That date has already passed, so check the date on your card or try another card. For a test card, any future date such as 12/34 works.
   - Field: #card-expiry

### Requirement 6: Security code validation

<!-- familiar: anchor="#card-fields" title="Security code" tour="off" -->

**User Story:** As a customer, I want to know how many digits the security code needs, so that I enter the right ones.

#### Acceptance Criteria

1. WHILE the card number starts with 34 or 37, THE Card_Validator SHALL require a CVC of exactly 4 digits.
2. WHILE the card number does not start with 34 or 37, THE Card_Validator SHALL require a CVC of exactly 3 digits.
3. THE Payment_Step SHALL accept only digits in the security code field.
4. IF the CVC length does not match the card type, THEN THE Checkout SHALL show the error "invalid_cvc: Your card's security code is incomplete."
   - Fix: Type the 3 digits on the back of your card, next to the signature strip. Amex cards have 4 digits on the front instead.
   - Field: #card-cvc
5. WHEN the customer changes the card number so that the required CVC length changes, THE Card_Validator SHALL re-check the security code field.

### Requirement 7: Name on card validation

<!-- familiar: anchor="#card-fields" title="Name on card" tour="off" -->

**User Story:** As a customer, I want to be told when the name box is empty, so that I can finish the form.

#### Acceptance Criteria

1. IF the name on card field is empty or contains only spaces, THEN THE Checkout SHALL show the error "name_required: Enter the name on your card."
   - Fix: Type your name exactly as it is printed on the card, like A. Wickham.
   - Field: #card-name

### Requirement 8: Accessible error display

<!-- familiar: anchor="#card-fields" title="Fixing mistakes" tour="off" -->

**User Story:** As a customer who uses a screen reader, I want errors announced next to the field, so that I can find and fix them.

#### Acceptance Criteria

1. THE Payment_Step SHALL render each error as a Field_Error with a unique id.
2. WHEN a Field_Error is shown, THE Payment_Step SHALL set `aria-describedby` on the related input to the id of that Field_Error and set `aria-invalid` to "true" on that input.
3. WHEN a Field_Error is shown, THE Payment_Step SHALL announce the error text through a live region.
4. WHEN the customer activates the Pay_Button with one or more invalid Card_Fields, THE Payment_Step SHALL move keyboard focus to the first invalid Card_Field.
5. WHEN the customer corrects a Card_Field, THE Payment_Step SHALL remove its Field_Error and set `aria-invalid` to "false".
6. THE Payment_Step SHALL show the error text in colour `#a8321e` on background `#fbeae4` together with text, so that colour is not the only signal.

### Requirement 9: Paying with a test card

<!-- familiar: anchor="#step-payment" title="Paying" tour="off" -->

**User Story:** As a customer, I want my payment to go through when my card is fine, so that I get my order confirmed.

#### Acceptance Criteria

1. WHEN the customer activates the Pay_Button and all Card_Fields are valid, THE Test_Processor SHALL process the payment for the order total.
2. WHILE the Test_Processor is processing a payment, THE Payment_Step SHALL disable the Pay_Button and show a processing status.
3. WHEN the Test_Processor returns success for card 4242 4242 4242 4242, THE Checkout SHALL move to step 4 and show an order number.
4. WHEN the Test_Processor accepts a payment, THE Checkout SHALL clear the card number, expiry and security code from memory and from `sessionStorage`.
5. THE Test_Processor SHALL return the result for each test card number listed in the Test_Card_List.
6. THE Test_Processor SHALL return a result for any other valid card number that matches the success outcome.
7. WHILE a payment is processing, THE Payment_Step SHALL ignore further activations of the Pay_Button.

### Requirement 10: 3-D Secure bank check

<!-- familiar: anchor="#step-payment" title="Bank check" tour="off" when="you pay with a card that needs a bank check" -->

**User Story:** As a customer whose bank asks for an extra check, I want a clear dialog, so that I can finish the payment.

#### Acceptance Criteria

1. WHEN the Test_Processor receives card 4000 0027 6000 3184, THE Payment_Step SHALL open the Bank_Check_Dialog.
2. THE Bank_Check_Dialog SHALL explain that the bank asks for an extra check, such as a code sent to the customer's phone.
3. THE Bank_Check_Dialog SHALL offer a "Complete check" button and a "Cancel" button.
4. WHILE the Bank_Check_Dialog is open, THE Payment_Step SHALL keep keyboard focus inside the dialog and mark the rest of the page inert.
5. WHEN the customer activates the "Complete check" button, THE Test_Processor SHALL return success and THE Checkout SHALL move to step 4.
6. WHEN the Bank_Check_Dialog closes, THE Payment_Step SHALL return keyboard focus to the Pay_Button.
7. WHEN the customer presses the Escape key in the Bank_Check_Dialog, THE Payment_Step SHALL treat the action as "Cancel".
8. IF the customer cancels the Bank_Check_Dialog, THEN THE Checkout SHALL show the error "authentication_failed: We are unable to authenticate your payment method."
   - Fix: Tap Pay again and then Complete check in your bank's window. Nothing was charged, and your card details are still here.
   - Field: #card-number
9. WHILE the viewport is 390px wide, THE Bank_Check_Dialog SHALL fit within the viewport without horizontal scrolling.

### Requirement 11: Generic decline

<!-- familiar: anchor="#step-payment" title="Card declined" tour="off" -->

**User Story:** As a customer whose card is declined, I want to know what to try next, so that my purchase does not end there.

#### Acceptance Criteria

1. IF the Test_Processor returns the result for card 4000 0000 0000 0002, THEN THE Checkout SHALL show the error "card_declined: Your card was declined. (do_not_honor)"
   - Fix: Your bank said no without a reason, so try another card or ring the number on the back of your card. Your basket is safe and nothing was charged.
   - Field: #card-number
2. WHEN a processor error is shown, THE Payment_Step SHALL keep the values of all Card_Fields except the security code.
3. WHEN a processor error is shown, THE Payment_Step SHALL enable the Pay_Button and keep the customer on step 3.
4. WHEN a processor error is shown, THE Payment_Step SHALL move keyboard focus to the Field named in the error.

### Requirement 12: Insufficient funds

<!-- familiar: anchor="#step-payment" title="Not enough on the card" tour="off" -->

**User Story:** As a customer whose card cannot cover the order, I want a kind message and a next step, so that I can try another card.

#### Acceptance Criteria

1. IF the Test_Processor returns the result for card 4000 0000 0000 9995, THEN THE Checkout SHALL show the error "card_declined: insufficient_funds"
   - Fix: This card can't cover the total right now, so nothing was charged. Try a different card in the same boxes, or choose Click and collect on step 2 to look at the delivery cost again.
   - Field: #card-number

### Requirement 13: Expired card

<!-- familiar: anchor="#step-payment" title="Card has expired" tour="off" -->

**User Story:** As a customer with an expired card, I want to know which field to change, so that I can correct it.

#### Acceptance Criteria

1. IF the Test_Processor returns the result for card 4000 0000 0000 0069, THEN THE Checkout SHALL show the error "expired_card: The card has expired."
   - Fix: The processor says this card's date has passed, and nothing was charged. Check the expiry on the front of your card and retype it as MM/YY, or use another card.
   - Field: #card-expiry

### Requirement 14: Incorrect security code

<!-- familiar: anchor="#step-payment" title="Security code rejected" tour="off" -->

**User Story:** As a customer who mistyped the security code, I want to be pointed to that field, so that I can retype it.

#### Acceptance Criteria

1. IF the Test_Processor returns the result for card 4000 0000 0000 0127, THEN THE Checkout SHALL show the error "incorrect_cvc: The card's security code is incorrect."
   - Fix: Nothing was charged. Turn your card over and retype the 3 digits next to the signature strip, or the 4 on the front of an Amex.
   - Field: #card-cvc
2. WHEN the Test_Processor returns the result for card 4000 0000 0000 0127, THE Payment_Step SHALL clear the security code field.

### Requirement 15: Tone and wording of messages

<!-- familiar: anchor="#step-payment" title="Wick's messages" tour="off" -->

**User Story:** As a nervous first-time customer, I want messages that are calm and specific, so that I trust the shop with my payment.

#### Acceptance Criteria

1. WHEN a coded error is shown, THE Payment_Step SHALL show Wick's fix text as the main message and the original coded string behind an "original" button.
2. THE Payment_Step SHALL write each fix as a literal instruction that names the digits, format or button to use.
3. THE Payment_Step SHALL keep each fix to 2 sentences or fewer.
4. THE Payment_Step SHALL exclude any statement that blames the customer or mentions fraud in each fix.
5. THE Payment_Step SHALL exclude the processor decline code as the main message in each fix.
6. THE Payment_Step SHALL state in each processor-error fix that nothing was charged.

### Requirement 16: Storage and privacy of card data

<!-- familiar: anchor="#card-fields" title="Your card details stay here" tour="off" -->

**User Story:** As a customer, I want my card details kept off storage, so that they cannot be read later.

#### Acceptance Criteria

1. THE Payment_Step SHALL keep the card number, expiry and security code in memory only.
2. THE Payment_Step SHALL set `autocomplete` values `cc-number`, `cc-exp`, `cc-csc` and `cc-name` on the matching Card_Fields.
3. IF `sessionStorage` is unavailable, THEN THE Checkout SHALL continue the payment using in-memory state.

### Requirement 17: Responsive layout and motion

<!-- familiar: anchor="#step-payment" title="Comfortable on a phone" tour="off" -->

**User Story:** As a customer on a phone, I want the step to work at 390px, so that I can pay from an Instagram link.

#### Acceptance Criteria

1. THE Payment_Step SHALL lay out without horizontal scrolling at a viewport width of 390px.
2. THE Payment_Step SHALL show a focus ring of 3px in colour `#c2552d` with a 2px offset on each interactive element.
3. WHERE the customer has set prefers-reduced-motion, THE Payment_Step SHALL show the Bank_Check_Dialog and the processing status without animation.
4. THE Payment_Step SHALL keep text and interactive elements at WCAG 2.2 AA contrast.
