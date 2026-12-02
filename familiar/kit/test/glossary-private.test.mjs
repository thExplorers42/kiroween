import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRequirements, isPrivateGlossary } from '../src/compile.mjs';

test('spec glossary terms written for the coding agent never reach users', () => {
  const spec = parseRequirements(`# Requirements Document

## Glossary

- **CVC**: The 3-digit security code on the back of your card.
- **Checkout**: The single-page checkout in \`public/\`.
- **Catalogue**: The candles in the Cart_Step, listed in #cart-items.
- **HAUNT10**: The valid discount code. <!-- familiar: private -->
- **Runtime**: Lives in familiar.js next to the page.
- **Cart_Item**: One row of the catalogue.
- **Delivery**: Tracked and/or signed for, 24/7 support.

## Requirements
`);
  assert.deepEqual(spec.glossary.map((g) => g.term), ['CVC', 'Delivery']);
});

test('isPrivateGlossary keeps plain language', () => {
  assert.equal(isPrivateGlossary('Royal Mail delivery in 2 to 3 working days, with tracking.'), false);
  assert.equal(isPrivateGlossary('Things the council leaves out, like your home and/or car.'), false);
  assert.equal(isPrivateGlossary('Card #1 in the list.'), false);
});
