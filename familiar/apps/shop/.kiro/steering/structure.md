---
inclusion: always
---

# Structure

```
apps/shop/
  .kiro/
    specs/            cart, delivery, payment (+ bugfix specs from QA)
    steering/         product, tech, structure, ghost-voice, design, test-cards
    hooks/            recompile Wick on spec save, audit error copy, check after tasks
  public/
    index.html        the four-step checkout
    shop.js           cart, delivery, step navigation
    pay.js            card validation and the test-mode processor
    styles.css        Tallow & Wick design tokens
    familiar.js, familiar.manifest.json   generated
  api/familiar.js     rewrite endpoint; api/_familiar/ is generated
```

Section ids used as ghost anchors: `#step-cart`, `#cart-items`, `#cart-empty`, `#gift-note`, `#discount`, `#step-delivery`, `#delivery-address`, `#delivery-method`, `#step-payment`, `#card-fields`, `#test-cards`, `#order-summary`.

Delivery step control ids: `#delivery-email`, `#delivery-name`, `#delivery-line1`, `#delivery-town`, `#delivery-postcode`, `#method-tracked48`, `#method-nextday`, `#method-collect`, `#delivery-back`, `#delivery-continue`.
