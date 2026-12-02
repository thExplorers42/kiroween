/* Wick & Co. checkout: the "Try with mistakes" button.
 * Fills every field of the step on screen with a common, realistic mistake and presses that step's main
 * button, the way a customer would. It only types into the page and clicks; the steps validate as usual. */
(function (root) {
  'use strict';
  var doc = root.document;
  if (!doc) return;

  function $(id) { return doc.getElementById(id); }
  function visible(id) { var el = $(id); return el && !el.hidden; }

  function fire(el, type) {
    el.dispatchEvent(new root.Event(type, { bubbles: true }));
  }

  function fill(id, value, events) {
    var el = $(id);
    if (!el) return;
    el.value = value;
    (events || ['input']).forEach(function (t) { fire(el, t); });
  }

  var GIFT_NOTE = 'Happy birthday Maya! I hope this one makes the flat smell like that little cabin we stayed in last winter. ' +
    'Light it on a rainy Sunday, put the kettle on and think of us. Lots of love, Sam xx';

  function cartMistakes() {
    // bring back any candle that was removed, so every quantity box is on screen
    if (doc.querySelector('.cart-item[hidden]')) $('cart-restore').click();
    fill('qty-fig-cedar', '7', ['input', 'change']);        // over the 6-per-candle limit
    fill('qty-pepper-amber', '2', ['input', 'change']);     // fine
    fill('qty-winter-pear', '5', ['input', 'change']);      // only 4 in stock
    fill('gift-note-input', GIFT_NOTE);                      // over 150 characters
    fill('discount-code', 'HAUNT1O');                        // letter O instead of a zero
    $('discount-apply').click();
    $('cart-continue').click();
  }

  function deliveryMistakes() {
    if ($('method-collect').checked) $('method-tracked48').click();
    fill('delivery-email', 'sam@example');                   // no ".com"
    fill('delivery-name', 'Sam Taylor');
    fill('delivery-line1', '14 Garden Row');
    fill('delivery-town', 'London');
    fill('delivery-postcode', 'SW1A 1A');                    // one letter short
    $('delivery-continue').click();
  }

  function paymentMistakes() {
    fill('card-number', '4242 4242 4242');                   // last block missing
    fill('card-expiry', '0824');                             // already passed
    fill('card-cvc', '12');                                  // one digit short
    fill('card-name', 'Sam Taylor');
    $('pay-button').click();
  }

  function run() {
    if (visible('step-cart')) cartMistakes();
    else if (visible('step-delivery')) deliveryMistakes();
    else if (visible('step-payment')) paymentMistakes();
  }

  function init() {
    var btn = $('try-mistakes');
    if (!btn) return;
    btn.addEventListener('click', run);
    // nothing to get wrong once the order is placed
    var done = $('step-confirmation');
    var sync = function () { btn.hidden = !done.hidden; };
    sync();
    if (root.MutationObserver) new root.MutationObserver(sync).observe(done, { attributes: true, attributeFilter: ['hidden'] });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
