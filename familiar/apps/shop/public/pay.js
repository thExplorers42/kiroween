/* Wick & Co. checkout, step 3: card formatting, validation, the simulated processor and the payment step wiring.
 *
 * Pure logic (formatters, validators, processor lookup) has no DOM access and is exported through a guarded
 * module.exports so Node tests can import it. DOM wiring starts in initPaymentStep() and only runs in a browser.
 * Card number, expiry and security code live in memory only. No network call is made: the processor is a table. */
(function (root) {
  'use strict';

  // ---------- data tables ----------

  // Coded strings are word for word from .kiro/specs/payment/requirements.md. Fix copy lives in the `- Fix:` lines of the same file: Familiar shows it, the shop does not.
  var ERRORS = {
    card_number_required: {
      message: "card_number_required: Enter a card number.",
      field: '#card-number'
    },
    incomplete_number: {
      message: "incomplete_number: Your card number is incomplete.",
      field: '#card-number'
    },
    invalid_number: {
      message: "invalid_number: Your card number is invalid.",
      field: '#card-number'
    },
    invalid_expiry: {
      message: "invalid_expiry: Your card's expiry date is invalid.",
      field: '#card-expiry'
    },
    expired_date: {
      message: "expired_date: Your card's expiry date is in the past.",
      field: '#card-expiry'
    },
    invalid_cvc: {
      message: "invalid_cvc: Your card's security code is incomplete.",
      field: '#card-cvc'
    },
    name_required: {
      message: "name_required: Enter the name on your card.",
      field: '#card-name'
    },
    authentication_failed: {
      message: "authentication_failed: We are unable to authenticate your payment method.",
      field: '#card-number'
    },
    card_declined: {
      message: "card_declined: Your card was declined. (do_not_honor)",
      field: '#card-number'
    },
    insufficient_funds: {
      message: "card_declined: insufficient_funds",
      field: '#card-number'
    },
    expired_card: {
      message: "expired_card: The card has expired.",
      field: '#card-expiry'
    },
    incorrect_cvc: {
      message: "incorrect_cvc: The card's security code is incorrect.",
      field: '#card-cvc'
    }
  };

  var FIELD_ORDER = ['#card-number', '#card-expiry', '#card-cvc', '#card-name'];

  // The simulated processor. Keyed by digits-only card number.
  var TEST_CARD_TABLE = {
    '4242424242424242': { kind: 'success' },
    '4000000000000002': { kind: 'declined', code: 'card_declined', error: 'card_declined' },
    '4000000000009995': { kind: 'declined', code: 'card_declined', error: 'insufficient_funds' },
    '4000000000000069': { kind: 'declined', code: 'expired_card', error: 'expired_card' },
    '4000000000000127': { kind: 'declined', code: 'incorrect_cvc', error: 'incorrect_cvc' },
    '4000002760003184': { kind: 'needs_3ds' }
  };

  // What the processor itself says when it faults. These raw messages are not specced: the page shows them as
  // they are and Familiar's live rewrite turns them into something friendly.
  var PROCESSOR_FAULTS = {
    '4000000000000119': 'processing_error: An error occurred while processing the card. (ref 0x7F3A)'
  };

  var TEST_CARDS = [
    { number: '4242 4242 4242 4242', outcome: 'Success' },
    { number: '4000 0000 0000 0002', outcome: 'Generic decline' },
    { number: '4000 0000 0000 9995', outcome: 'Insufficient funds' },
    { number: '4000 0000 0000 0069', outcome: 'Expired card' },
    { number: '4000 0000 0000 0127', outcome: 'Wrong security code' },
    { number: '4000 0027 6000 3184', outcome: 'Needs 3-D Secure, then success' }
  ];

  var DEFAULT_DELAY_MS = 900;

  // ---------- formatting ----------

  function digitsOnly(raw) {
    return String(raw == null ? '' : raw).replace(/\D/g, '');
  }

  function formatCardNumber(raw) {
    var digits = digitsOnly(raw);
    var groups = [];
    for (var i = 0; i < digits.length; i += 4) groups.push(digits.slice(i, i + 4));
    return groups.join(' ');
  }

  function formatExpiry(raw) {
    var digits = digitsOnly(raw).slice(0, 4);
    return digits.length >= 2 ? digits.slice(0, 2) + '/' + digits.slice(2) : digits;
  }

  // ---------- validation ----------

  function fail(code) {
    return { valid: false, code: code, field: ERRORS[code].field };
  }

  function luhnValid(digits) {
    var sum = 0;
    var double = false;
    for (var i = digits.length - 1; i >= 0; i--) {
      var d = digits.charCodeAt(i) - 48;
      if (double) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
      double = !double;
    }
    return sum % 10 === 0;
  }

  function validateCardNumber(raw) {
    var digits = digitsOnly(raw);
    if (digits.length === 0) return fail('card_number_required');
    if (digits.length < 13 || digits.length > 19) return fail('incomplete_number');
    if (!luhnValid(digits)) return fail('invalid_number');
    return { valid: true };
  }

  /** Last day of the expiry month is not earlier than today's date, compared by calendar day. */
  function validateExpiry(raw, now) {
    var m = /^(\d{2})\/(\d{2})$/.exec(String(raw == null ? '' : raw));
    if (!m) return fail('invalid_expiry');
    var month = Number(m[1]);
    if (month < 1 || month > 12) return fail('invalid_expiry');
    var year = 2000 + Number(m[2]);
    var today = now || new Date();
    var lastDay = new Date(year, month, 0).getDate();
    var expiryKey = year * 10000 + month * 100 + lastDay;
    var todayKey = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
    return expiryKey < todayKey ? fail('expired_date') : { valid: true };
  }

  function cvcLength(cardNumber) {
    var digits = digitsOnly(cardNumber);
    return /^3[47]/.test(digits) ? 4 : 3;
  }

  function validateCvc(raw, cardNumber) {
    var value = String(raw == null ? '' : raw);
    if (!/^\d+$/.test(value) || value.length !== cvcLength(cardNumber)) return fail('invalid_cvc');
    return { valid: true };
  }

  function validateName(raw) {
    return String(raw == null ? '' : raw).trim() === '' ? fail('name_required') : { valid: true };
  }

  /** Results in field order: number, expiry, security code, name. */
  function validateCardFields(fields, now) {
    return [
      validateCardNumber(fields.cardNumber),
      validateExpiry(fields.expiry, now),
      validateCvc(fields.cvc, fields.cardNumber),
      validateName(fields.name)
    ];
  }

  // ---------- test processor ----------

  /** Table first, then success for any other number. */
  function lookupProcessorResult(cardNumber) {
    var digits = digitsOnly(cardNumber);
    return Object.prototype.hasOwnProperty.call(TEST_CARD_TABLE, digits) ? TEST_CARD_TABLE[digits] : { kind: 'success' };
  }

  /** Resolves after a short simulated delay. Makes no network call. */
  function processPayment(fields, totalPence, opts) {
    var delay = opts && typeof opts.delay === 'number' ? opts.delay : DEFAULT_DELAY_MS;
    var digits = digitsOnly(fields && fields.cardNumber);
    var result = Object.prototype.hasOwnProperty.call(PROCESSOR_FAULTS, digits)
      ? { kind: 'error', raw: PROCESSOR_FAULTS[digits] }
      : lookupProcessorResult(digits);
    return new Promise(function (resolve) { setTimeout(function () { resolve(result); }, delay); });
  }

  // ---------- card data handling ----------

  /** Removes any sessionStorage entry that holds the given secrets. Pay.js never writes card data, this is a guard. */
  function scrubStorage(store, secrets) {
    try {
      if (!store || typeof store.key !== 'function') return;
      var wanted = secrets.filter(Boolean);
      var doomed = [];
      for (var i = 0; i < store.length; i++) {
        var k = store.key(i);
        var v = store.getItem(k) || '';
        if (wanted.some(function (s) { return v.indexOf(s) !== -1; })) doomed.push(k);
      }
      doomed.forEach(function (k) { store.removeItem(k); });
    } catch (e) { /* storage unavailable: nothing to scrub */ }
  }

  function newOrderNumber() {
    var n;
    try {
      var buf = new Uint32Array(1);
      root.crypto.getRandomValues(buf);
      n = buf[0] % 900000;
    } catch (e) { n = Math.floor(Math.random() * 900000); }
    return 'WC-' + String(100000 + n);
  }

  // ---------- DOM layer ----------

  var doc = null;
  var clock = function () { return new Date(); };
  var delayMs = DEFAULT_DELAY_MS;
  var card = { cardNumber: '', expiry: '', cvc: '', name: '' };
  var shown = {}; // fieldId -> error key currently shown
  var processing = false;
  var prevExpiry = '';
  var lastCvcLength = 3;
  var dialogReturn = null;
  var inertNodes = [];

  function $(id) { return doc.getElementById(id); }
  function bare(fieldId) { return fieldId.charAt(0) === '#' ? fieldId.slice(1) : fieldId; }
  function errorIdFor(fieldId) { return bare(fieldId) + '-error'; }

  function announce(text) {
    var live = $('pay-live');
    if (!live) return;
    live.textContent = '';
    live.textContent = text;
  }

  function tokens(input) { return (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean); }
  function setTokens(input, list) {
    if (list.length) input.setAttribute('aria-describedby', list.join(' '));
    else input.removeAttribute('aria-describedby');
  }

  function buildError(fieldId, text) {
    var el = doc.createElement('p');
    el.className = 'field-error';
    el.id = errorIdFor(fieldId);
    el.textContent = text;
    return el;
  }

  function placeError(fieldId, el, tag) {
    var input = $(bare(fieldId));
    clearFieldError(fieldId, true);
    var slot = doc.querySelector('[data-error-slot="' + bare(fieldId) + '"]');
    if (slot) slot.appendChild(el);
    else input.insertAdjacentElement('afterend', el);
    var list = tokens(input).filter(function (t) { return t !== el.id; });
    list.push(el.id);
    setTokens(input, list);
    input.setAttribute('aria-invalid', 'true');
    shown[fieldId] = tag;
  }

  /** Shows the Field_Error for a code from ERRORS: the coded string, as plain text. Familiar rewrites it. */
  function renderFieldError(fieldId, key) {
    var entry = ERRORS[key];
    if (!entry || !$(bare(fieldId))) return null;
    var el = buildError(fieldId, entry.message);
    placeError(fieldId, el, key);
    announce(entry.message);
    return el;
  }

  /** Shows a processor message that no spec covers, exactly as the processor sent it. */
  function renderRawError(fieldId, raw) {
    if (!$(bare(fieldId))) return null;
    var el = buildError(fieldId, raw);
    placeError(fieldId, el, 'raw');
    announce(raw);
    return el;
  }

  function clearFieldError(fieldId, keepAria) {
    var input = $(bare(fieldId));
    var id = errorIdFor(fieldId);
    var el = doc.getElementById(id);
    if (el) el.remove();
    delete shown[fieldId];
    delete fromProcessor[fieldId];
    if (input && !keepAria) {
      setTokens(input, tokens(input).filter(function (t) { return t !== id; }));
      input.setAttribute('aria-invalid', 'false');
    }
  }

  function readFields() {
    return {
      cardNumber: digitsOnly($('card-number').value),
      expiry: $('card-expiry').value.trim(),
      cvc: $('card-cvc').value,
      name: $('card-name').value
    };
  }

  function validateOne(fieldId, fields) {
    var f = fields || readFields();
    if (fieldId === '#card-number') return validateCardNumber(f.cardNumber);
    if (fieldId === '#card-expiry') return validateExpiry(f.expiry, clock());
    if (fieldId === '#card-cvc') return validateCvc(f.cvc, f.cardNumber);
    return validateName(f.name);
  }

  // Errors the processor sent (a decline) stay until the customer changes the field: a well-formed card number
  // is still a declined one, so leaving the field must not wipe the explanation.
  var fromProcessor = {};

  function checkField(fieldId) {
    var r = validateOne(fieldId);
    if (r.valid) { if (!fromProcessor[fieldId]) clearFieldError(fieldId); }
    else renderFieldError(fieldId, r.code);
    return r;
  }

  function onFieldInput(fieldId) {
    if (shown[fieldId] && validateOne(fieldId).valid) clearFieldError(fieldId);
  }

  function totalLabel() {
    var shop = root.shop;
    var pence = shop && shop.getOrderTotal ? shop.getOrderTotal() : 0;
    return 'Pay ' + (shop && shop.formatMoney ? shop.formatMoney(pence) : '£' + (pence / 100).toFixed(2));
  }

  function refreshPayButton() {
    var btn = $('pay-button');
    if (btn) btn.textContent = totalLabel();
  }

  function setProcessing(on) {
    processing = on;
    var btn = $('pay-button');
    btn.setAttribute('aria-disabled', on ? 'true' : 'false');
    btn.classList.toggle('is-processing', on);
    var status = $('pay-status');
    status.hidden = !on;
  }

  function clearSecrets() {
    var secrets = [card.cardNumber, card.expiry, card.cvc];
    var secretsFromInputs = [digitsOnly($('card-number').value), $('card-expiry').value, $('card-cvc').value];
    card.cardNumber = ''; card.expiry = ''; card.cvc = '';
    $('card-number').value = ''; $('card-expiry').value = ''; $('card-cvc').value = '';
    prevExpiry = '';
    var store = null;
    try { store = root.sessionStorage; } catch (e) { store = null; }
    scrubStorage(store, secrets.concat(secretsFromInputs));
  }

  function succeed() {
    var order = newOrderNumber();
    clearSecrets();
    setProcessing(false);
    clearAllErrors();
    if (root.shop && root.shop.advanceToConfirmation) root.shop.advanceToConfirmation(order);
    return order;
  }

  function clearAllErrors() {
    FIELD_ORDER.forEach(function (f) { clearFieldError(f); });
  }

  /** Keeps every field except the security code, enables Pay, stays on step 3 and focuses the named field. */
  function showProcessorError(fieldId, render) {
    $('card-cvc').value = '';
    card.cvc = '';
    if (shown['#card-cvc']) clearFieldError('#card-cvc');
    setProcessing(false);
    render();
    fromProcessor[fieldId] = true;
    var target = $(bare(fieldId));
    if (target) target.focus();
  }

  function handleResult(result) {
    if (result.kind === 'success') return succeed();
    if (result.kind === 'needs_3ds') { openBankCheck(); return null; }
    if (result.kind === 'declined') {
      var entry = ERRORS[result.error];
      showProcessorError(entry.field, function () { renderFieldError(entry.field, result.error); });
      return null;
    }
    // Any other processor message is shown as the processor sent it.
    showProcessorError('#card-number', function () { renderRawError('#card-number', result.raw || 'The processor did not answer.'); });
    return null;
  }

  /** The Pay_Button flow. Returns a promise that settles when the attempt has been handled. */
  function submit() {
    if (processing) return Promise.resolve(null);
    var fields = readFields();
    var results = validateCardFields(fields, clock());
    var firstInvalid = null;
    results.forEach(function (r, i) {
      var fieldId = FIELD_ORDER[i];
      if (r.valid) { clearFieldError(fieldId); return; }
      renderFieldError(fieldId, r.code);
      if (!firstInvalid) firstInvalid = fieldId;
    });
    if (firstInvalid) {
      $(bare(firstInvalid)).focus();
      return Promise.resolve(null);
    }
    card.cardNumber = fields.cardNumber; card.expiry = fields.expiry; card.cvc = fields.cvc; card.name = fields.name;
    setProcessing(true);
    var total = root.shop && root.shop.getOrderTotal ? root.shop.getOrderTotal() : 0;
    return processPayment(fields, total, { delay: delayMs }).then(handleResult);
  }

  // ---------- bank check dialog ----------

  function focusables(container) {
    return Array.prototype.slice.call(container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
      .filter(function (el) { return !el.disabled && !el.hidden; });
  }

  function setPageInert(on) {
    if (on) {
      var dlg = $('bank-check');
      inertNodes = Array.prototype.slice.call(doc.body.children).filter(function (n) {
        return n !== dlg && n.tagName !== 'SCRIPT';
      });
      inertNodes.forEach(function (n) { n.setAttribute('inert', ''); n.setAttribute('aria-hidden', 'true'); });
    } else {
      inertNodes.forEach(function (n) { n.removeAttribute('inert'); n.removeAttribute('aria-hidden'); });
      inertNodes = [];
    }
  }

  function onDialogKey(e) {
    var dlg = $('bank-check');
    if (e.key === 'Escape') { e.preventDefault(); cancelBankCheck(); return; }
    if (e.key !== 'Tab') return;
    var list = focusables(dlg);
    if (!list.length) { e.preventDefault(); return; }
    var first = list[0];
    var last = list[list.length - 1];
    if (e.shiftKey && (doc.activeElement === first || !dlg.contains(doc.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (doc.activeElement === last || !dlg.contains(doc.activeElement))) { e.preventDefault(); first.focus(); }
  }

  function openBankCheck() {
    var dlg = $('bank-check');
    dialogReturn = $('pay-button');
    $('pay-status').hidden = true;
    dlg.hidden = false;
    setPageInert(true);
    doc.addEventListener('keydown', onDialogKey, true);
    $('bank-check-complete').focus();
  }

  function closeBankCheck() {
    var dlg = $('bank-check');
    doc.removeEventListener('keydown', onDialogKey, true);
    dlg.hidden = true;
    setPageInert(false);
    if (dialogReturn) dialogReturn.focus();
  }

  function cancelBankCheck() {
    if ($('bank-check').hidden) return;
    closeBankCheck();
    $('card-cvc').value = '';
    card.cvc = '';
    setProcessing(false);
    renderFieldError('#card-number', 'authentication_failed');
  }

  function completeBankCheck() {
    if ($('bank-check').hidden) return Promise.resolve(null);
    closeBankCheck();
    $('pay-status').hidden = false;
    return new Promise(function (resolve) { setTimeout(resolve, delayMs); }).then(function () { return succeed(); });
  }

  // ---------- wiring ----------

  function onCardNumberInput() {
    var input = $('card-number');
    var formatted = formatCardNumber(input.value);
    if (formatted !== input.value) input.value = formatted;
    onFieldInput('#card-number');
    var len = cvcLength(input.value);
    if (len !== lastCvcLength) {
      lastCvcLength = len;
      if ($('card-cvc').value !== '' || shown['#card-cvc']) checkField('#card-cvc');
    }
  }

  function onExpiryInput(e) {
    var input = $('card-expiry');
    var deleting = e && typeof e.inputType === 'string' && e.inputType.indexOf('delete') === 0;
    var digits = digitsOnly(input.value);
    // Backspacing over the slash drops the second digit too, otherwise the slash would come straight back.
    if (deleting && digits.length === 2 && /\/$/.test(prevExpiry)) digits = digits.slice(0, 1);
    var formatted = formatExpiry(digits);
    if (formatted !== input.value) input.value = formatted;
    prevExpiry = formatted;
    onFieldInput('#card-expiry');
  }

  function onCvcInput() {
    var input = $('card-cvc');
    var cleaned = digitsOnly(input.value);
    if (cleaned !== input.value) input.value = cleaned;
    onFieldInput('#card-cvc');
  }

  function useTestCard(number) {
    var input = $('card-number');
    input.value = formatCardNumber(number);
    onCardNumberInput();
    announce('Test card ' + input.value + ' copied into the card number box.');
    input.focus();
  }

  function renderTestCards() {
    var list = $('test-card-list');
    TEST_CARDS.forEach(function (c) {
      var li = doc.createElement('li');
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'test-card';
      btn.setAttribute('data-card', c.number);
      var num = doc.createElement('span');
      num.className = 'test-card__number';
      num.textContent = c.number;
      var out = doc.createElement('span');
      out.className = 'test-card__outcome';
      out.textContent = c.outcome;
      btn.appendChild(num);
      btn.appendChild(out);
      btn.setAttribute('aria-label', 'Use test card ' + c.number + ', ' + c.outcome);
      btn.addEventListener('click', function () { useTestCard(c.number); });
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function initPaymentStep() {
    doc = root.document;
    if (!doc.getElementById('step-payment') || !doc.getElementById('pay-button')) return;
    renderTestCards();
    $('card-number').addEventListener('input', onCardNumberInput);
    $('card-expiry').addEventListener('input', onExpiryInput);
    $('card-cvc').addEventListener('input', onCvcInput);
    $('card-name').addEventListener('input', function () { onFieldInput('#card-name'); });
    FIELD_ORDER.forEach(function (f) {
      $(bare(f)).addEventListener('blur', function () { checkField(f); });
    });
    $('pay-button').addEventListener('click', function () { submit(); });
    $('bank-check-complete').addEventListener('click', function () { completeBankCheck(); });
    $('bank-check-cancel').addEventListener('click', cancelBankCheck);
    doc.addEventListener('tw:payment-open', refreshPayButton);
    refreshPayButton();
  }

  // ---------- exports ----------

  var api = {
    ERRORS: ERRORS, TEST_CARD_TABLE: TEST_CARD_TABLE, TEST_CARDS: TEST_CARDS, FIELD_ORDER: FIELD_ORDER,
    digitsOnly: digitsOnly, formatCardNumber: formatCardNumber, formatExpiry: formatExpiry,
    luhnValid: luhnValid, validateCardNumber: validateCardNumber, validateExpiry: validateExpiry,
    cvcLength: cvcLength, validateCvc: validateCvc, validateName: validateName, validateCardFields: validateCardFields,
    lookupProcessorResult: lookupProcessorResult, processPayment: processPayment, scrubStorage: scrubStorage
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (typeof document !== 'undefined') {
    root.pay = Object.assign({}, api, {
      initPaymentStep: initPaymentStep, submit: submit, renderFieldError: renderFieldError, clearFieldError: clearFieldError,
      completeBankCheck: completeBankCheck, cancelBankCheck: cancelBankCheck,
      setClock: function (fn) { clock = fn; },
      setProcessorDelay: function (ms) { delayMs = ms; },
      isProcessing: function () { return processing; },
      getCardState: function () { return Object.assign({}, card); }
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPaymentStep);
    else initPaymentStep();
  }
})(typeof window !== 'undefined' ? window : globalThis);
