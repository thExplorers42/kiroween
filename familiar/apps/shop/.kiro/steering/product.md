---
inclusion: always
---

# Wick & Co. checkout

Buy hand-poured candles from Wick & Co., a small candle workshop in Bristol, and pay in under two minutes on your phone.

Wick & Co. is the second app built with the Familiar kit, and its ghost guide is Wisp. The shop looks and reads like a real small business: no "demo" or "test mode" notices anywhere a customer looks. Payments go through a simulated card processor in `public/pay.js`, so no real card is ever charged; the test card numbers sit in a small collapsed "Test cards" list under the card fields.

## Who uses it

- People buying one or two candles as a gift, usually on a phone, often from an Instagram link.
- First-time customers who have never seen the shop's delivery options and are nervous about paying a small shop they do not know.

## What success looks like

- Cart to paid in under two minutes.
- A declined card or a mistyped postcode never ends the purchase: the customer knows what to try next.
- The customer always knows the total, including delivery, before they pay.

## The flow

1. Cart: candles, quantity, gift note, discount code.
2. Delivery: email, name, address with UK postcode, delivery method.
3. Payment: card number, expiry, security code, name on card.
4. Confirmation: order number, what happens next.

A compact "Try with mistakes" button in the header fills the step on screen with common mistakes, so anyone can see Wisp explain each error.

## Glossary

- **CVC**: the 3-digit security code on the back of your card. Amex cards have 4 digits on the front.
- **3-D Secure**: an extra check by your bank, like a code sent to your phone, before a payment goes through.
- **Tracked 48**: Royal Mail delivery in 2 to 3 working days, with tracking.
- **Click and collect**: pick your order up from our workshop in Bristol for free.
- **Postcode**: the UK postal code for your address, like SW1A 1AA. Wick & Co. only delivers in the UK.
- **Burn time**: roughly how many hours a candle lasts if you burn it 2 to 3 hours at a time.
