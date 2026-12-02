/* Wick & Co. checkout: cart, step navigation and order accessors.
 *
 * Pure logic (catalogue, quantity, gift note, discount, pricing, persistence) has no DOM access and is
 * exported through a guarded module.exports so Node tests can import it. DOM wiring starts in initCartStep()
 * and only runs in a browser. Money is integer pence internally and formatted only at render time.
 * No network call is made. */
(function (root) {
  'use strict';

  // ---------- data tables ----------

  var MAX_QUANTITY = 6;
  var GIFT_NOTE_MAX = 150;
  var DISCOUNT_RATE = 0.1;
  var STORAGE_KEY = 'tw.cart.v1';

  var CATALOGUE = [
    { id: 'fig-cedar', name: 'Fig and Cedar', scentNotes: 'Fig leaf, cedar and warm musk', burnHours: 40, pricePence: 1800, stock: 10, qtyInputId: '#qty-fig-cedar' },
    { id: 'pepper-amber', name: 'Pepper and Amber', scentNotes: 'Black pepper, amber and smoked vanilla', burnHours: 55, pricePence: 2200, stock: 6, qtyInputId: '#qty-pepper-amber' },
    { id: 'winter-pear', name: 'Winter Pear', scentNotes: 'Ripe pear, clove and white tea', burnHours: 35, pricePence: 1650, stock: 4, qtyInputId: '#qty-winter-pear' }
  ];

  var KNOWN_CODES = { haunt10: 'active', waxoff15: 'expired' };
  var APPLIED_CODE = 'HAUNT10';

  // Delivery step (step 2) data tables.
  var DELIVERY_STORAGE_KEY = 'tw.delivery.v1';
  // The order number of a checkout that has been paid for, so a refresh on the thank-you page keeps it.
  var PLACED_KEY = 'tw.placed.v1';
  function placedOrder() {
    try { return (root.sessionStorage && root.sessionStorage.getItem(PLACED_KEY)) || ''; } catch (e) { return ''; }
  }
  var DeliveryMethod = { TRACKED_48: 'tracked48', NEXT_DAY: 'nextday', COLLECT: 'collect' };
  var DELIVERY_PRICE_PENCE = { tracked48: 395, nextday: 650, collect: 0 };
  var CUT_OFF_HOUR = 14;
  var UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/;
  var NON_UK_POSTCODE_RE = /^(\d{4}|\d{5}|\d{5}-\d{4}|[A-Z]\d[A-Z]\d[A-Z]\d)$/;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+$/;
  var DELIVERY_FIELD_ORDER = ['#delivery-email', '#delivery-name', '#delivery-line1', '#delivery-town', '#delivery-postcode', '#method-tracked48'];

  // Coded strings are word for word from .kiro/specs/cart/requirements.md. Fix copy lives in the `- Fix:` lines of the same file: Familiar shows it, the shop does not.
  var ERRORS = {
    quantity_limit: {
      message: "quantity_limit: You can order up to 6 of each candle."
    },
    out_of_stock: {
      message: "out_of_stock: Only 4 of Winter Pear are in stock."
    },
    invalid_quantity: {
      message: "invalid_quantity: Enter a whole number of candles."
    },
    gift_note_too_long: {
      message: "gift_note_too_long: Your gift note is over 150 characters."
    },
    code_required: {
      message: "code_required: Enter a discount code."
    },
    invalid_code: {
      message: "invalid_code: This discount code is not valid."
    },
    code_expired: {
      message: "code_expired: This discount code expired on 31 October 2026."
    },
    empty_cart: {
      message: "empty_cart: Your cart has no candles in it."
    },
    // Step 2. Coded strings are word for word from .kiro/specs/delivery/requirements.md.
    email_required: {
      message: "email_required: Enter your email address.",
      live: 'delivery-live'
    },
    invalid_email: {
      message: "invalid_email: Your email address is not valid.",
      live: 'delivery-live'
    },
    delivery_name_required: {
      message: "delivery_name_required: Enter your full name.",
      live: 'delivery-live'
    },
    address_required: {
      message: "address_required: Enter the first line of your address.",
      live: 'delivery-live'
    },
    town_required: {
      message: "town_required: Enter your town or city.",
      live: 'delivery-live'
    },
    postcode_required: {
      message: "postcode_required: Enter your postcode.",
      live: 'delivery-live'
    },
    invalid_postcode: {
      message: "invalid_postcode: This postcode is not valid.",
      live: 'delivery-live'
    },
    non_uk_postcode: {
      message: "non_uk_postcode: We only deliver in the UK.",
      live: 'delivery-live'
    },
    delivery_method_required: {
      message: "delivery_method_required: Choose a delivery method.",
      live: 'delivery-live'
    },
    next_day_cutoff_passed: {
      message: "next_day_cutoff_passed: Next-day delivery is closed for today.",
      live: 'delivery-live'
    }
  };

  // ---------- formatters and catalogue ----------

  function getCatalogue() {
    return CATALOGUE.map(function (c) { return Object.assign({}, c); });
  }

  function findCandle(id) {
    for (var i = 0; i < CATALOGUE.length; i++) if (CATALOGUE[i].id === id) return CATALOGUE[i];
    return null;
  }

  function formatBurnTime(hours) {
    return hours + ' hours';
  }

  function formatMoney(pence) {
    var sign = pence < 0 ? '-' : '';
    var abs = Math.abs(Math.round(pence));
    var pounds = Math.floor(abs / 100);
    var rest = abs % 100;
    return sign + '\u00a3' + pounds + '.' + (rest < 10 ? '0' : '') + rest;
  }

  function lineTotal(item, quantity) {
    return item.pricePence * quantity;
  }

  // ---------- quantity ----------

  function maxFor(stock) {
    return Math.min(MAX_QUANTITY, stock);
  }

  /** Clamp to 1..min(6, stock). Used for live edits and for values restored from storage. */
  function clampQuantity(requested, stock) {
    var bound = maxFor(stock);
    if (typeof requested !== 'number' || requested !== requested) return { quantity: 1 };
    if (requested > bound) {
      if (stock < MAX_QUANTITY) return { quantity: stock, code: 'out_of_stock' };
      return { quantity: MAX_QUANTITY, code: 'quantity_limit' };
    }
    if (requested < 1) return { quantity: 1 };
    return { quantity: Math.floor(requested) };
  }

  /** Raw text from a quantity box: valid only for a whole number of 1 or more. */
  function parseQuantityInput(raw) {
    var text = String(raw == null ? '' : raw).trim();
    if (!/^[+-]?\d+$/.test(text)) return { valid: false, code: 'invalid_quantity' };
    var n = Number(text);
    if (n < 1) return { valid: false, code: 'invalid_quantity' };
    return { valid: true, quantity: n };
  }

  // ---------- gift note ----------

  function validateGiftNote(raw) {
    var text = raw == null ? '' : String(raw);
    if (text.length > GIFT_NOTE_MAX) return { valid: false, code: 'gift_note_too_long' };
    return { valid: true };
  }

  function giftNoteCounterText(raw) {
    var text = raw == null ? '' : String(raw);
    return text.length + ' / ' + GIFT_NOTE_MAX;
  }

  // ---------- discount ----------

  function normalizeCode(raw) {
    return String(raw == null ? '' : raw).trim().toLowerCase();
  }

  function matchDiscountCode(raw) {
    var code = normalizeCode(raw);
    if (code === '') return { kind: 'code_required', code: 'code_required' };
    var status = Object.prototype.hasOwnProperty.call(KNOWN_CODES, code) ? KNOWN_CODES[code] : null;
    if (status === 'active') return { kind: 'applied' };
    if (status === 'expired') return { kind: 'code_expired', code: 'code_expired' };
    return { kind: 'invalid_code', code: 'invalid_code' };
  }

  // ---------- pricing (integer pence) ----------

  function computeSubtotal(items) {
    var sum = 0;
    for (var i = 0; i < items.length; i++) {
      var candle = findCandle(items[i].id);
      if (candle) sum += lineTotal(candle, items[i].quantity);
    }
    return sum;
  }

  function computeDiscountAmount(subtotalPence, discountApplied) {
    if (!discountApplied) return 0;
    return Math.floor(subtotalPence * DISCOUNT_RATE + 0.5);
  }

  function computeTotal(subtotalPence, discountAmountPence) {
    return subtotalPence - discountAmountPence;
  }

  // ---------- cart state (immutable helpers) ----------

  function defaultCartState() {
    return {
      items: CATALOGUE.map(function (c) { return { id: c.id, quantity: 1 }; }),
      giftNote: '',
      discountCode: null
    };
  }

  function copyState(state, patch) {
    return Object.assign({ items: state.items, giftNote: state.giftNote, discountCode: state.discountCode }, patch);
  }

  /** An invalid or over-limit edit returns the same state plus the error code. */
  function setQuantity(state, id, raw) {
    var candle = findCandle(id);
    var has = state.items.some(function (it) { return it.id === id; });
    if (!candle || !has) return { state: state, code: 'invalid_quantity' };
    var parsed = parseQuantityInput(raw);
    if (!parsed.valid) return { state: state, code: parsed.code };
    var clamped = clampQuantity(parsed.quantity, candle.stock);
    if (clamped.code) return { state: state, code: clamped.code };
    return {
      state: copyState(state, {
        items: state.items.map(function (it) { return it.id === id ? { id: id, quantity: clamped.quantity } : it; })
      })
    };
  }

  function removeItem(state, id) {
    return copyState(state, { items: state.items.filter(function (it) { return it.id !== id; }) });
  }

  function restoreDefaultItems(state) {
    return copyState(state, { items: defaultCartState().items });
  }

  function applyDiscount(state, raw) {
    var result = matchDiscountCode(raw);
    if (result.kind !== 'applied') return { state: state, result: result };
    return { state: copyState(state, { discountCode: APPLIED_CODE }), result: result };
  }

  function removeDiscount(state) {
    return copyState(state, { discountCode: null });
  }

  function isMinusDisabled(quantity) {
    return quantity === 1;
  }

  function isContinueDisabled(state) {
    return state.items.length === 0;
  }

  /**
   * Navigation guard. `state.invalid` optionally lists fields the screen shows as invalid:
   * { quantity: ['qty-fig-cedar'], giftNote: boolean, discount: boolean }.
   * First invalid field order: quantity, gift note, discount; an empty cart points at #cart-continue.
   */
  function canContinue(state) {
    var invalid = state.invalid || {};
    var quantityIds = (invalid.quantity || []).filter(function (id) {
      return state.items.some(function (it) { return '#' + id === findQtySelector(it.id); });
    });
    if (quantityIds.length) return { allowed: false, firstInvalidFieldId: '#' + quantityIds[0] };
    if (invalid.giftNote || !validateGiftNote(state.giftNote).valid) return { allowed: false, firstInvalidFieldId: '#gift-note-input' };
    if (invalid.discount) return { allowed: false, firstInvalidFieldId: '#discount-code' };
    if (state.items.length === 0) return { allowed: false, firstInvalidFieldId: '#cart-continue' };
    return { allowed: true };
  }

  function findQtySelector(id) {
    var c = findCandle(id);
    return c ? c.qtyInputId : '';
  }

  // ---------- persistence ----------

  function serializeCartState(state) {
    return JSON.stringify({ v: 1, items: state.items, giftNote: state.giftNote, discountCode: state.discountCode });
  }

  /** Returns a CartState, or null when the text cannot be parsed or required fields are missing. */
  function deserializeCartState(raw) {
    var data;
    try { data = JSON.parse(raw); } catch (e) { return null; }
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) return null;
    if (typeof data.giftNote !== 'string') return null;
    if (data.discountCode !== null && data.discountCode !== APPLIED_CODE) return null;
    var seen = {};
    var items = [];
    for (var i = 0; i < data.items.length; i++) {
      var it = data.items[i];
      if (!it || typeof it !== 'object' || typeof it.id !== 'string') return null;
      var candle = findCandle(it.id);
      if (!candle || seen[it.id]) continue;
      seen[it.id] = true;
      items.push({ id: it.id, quantity: clampQuantity(Number(it.quantity), candle.stock).quantity });
    }
    return { items: items, giftNote: data.giftNote, discountCode: data.discountCode };
  }

  function defaultStorage() {
    try { return root.sessionStorage || null; } catch (e) { return null; }
  }

  /** Never throws. Returns true when the write went through. */
  function saveCartState(state, storage) {
    try {
      var store = storage === undefined ? defaultStorage() : storage;
      if (!store) return false;
      store.setItem(STORAGE_KEY, serializeCartState(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  /** Never throws. Falls back to the default cart when nothing usable is saved. */
  function loadCartState(storage) {
    try {
      var store = storage === undefined ? defaultStorage() : storage;
      if (!store) return defaultCartState();
      var raw = store.getItem(STORAGE_KEY);
      if (raw == null) return defaultCartState();
      return deserializeCartState(raw) || defaultCartState();
    } catch (e) {
      return defaultCartState();
    }
  }

  // ---------- delivery: contact and address validation (pure) ----------

  function isBlank(raw) {
    return String(raw == null ? '' : raw).trim() === '';
  }

  function validateEmail(raw) {
    var text = String(raw == null ? '' : raw).trim();
    if (text === '') return { valid: false, code: 'email_required' };
    if (!EMAIL_RE.test(text)) return { valid: false, code: 'invalid_email' };
    var domain = text.slice(text.indexOf('@') + 1);
    // the domain needs a "." with characters on both sides
    for (var i = 1; i < domain.length - 1; i++) if (domain.charAt(i) === '.') return { valid: true };
    return { valid: false, code: 'invalid_email' };
  }

  function validateFullName(raw) {
    return isBlank(raw) ? { valid: false, code: 'delivery_name_required' } : { valid: true };
  }

  function validateAddressLine1(raw) {
    return isBlank(raw) ? { valid: false, code: 'address_required' } : { valid: true };
  }

  function validateTown(raw) {
    return isBlank(raw) ? { valid: false, code: 'town_required' } : { valid: true };
  }

  // ---------- delivery: postcode (pure, format check only) ----------

  function normalisePostcode(raw) {
    return String(raw == null ? '' : raw).replace(/\s+/g, '').toUpperCase();
  }

  function classifyPostcode(raw) {
    var code = normalisePostcode(raw);
    if (UK_POSTCODE_RE.test(code)) return 'uk';
    if (NON_UK_POSTCODE_RE.test(code)) return 'non_uk';
    return 'invalid';
  }

  function formatDisplayedPostcode(raw) {
    var code = normalisePostcode(raw);
    return code.slice(0, -3) + ' ' + code.slice(-3);
  }

  function validatePostcode(raw) {
    if (isBlank(raw)) return { valid: false, code: 'postcode_required' };
    var kind = classifyPostcode(raw);
    if (kind === 'uk') return { valid: true };
    return { valid: false, code: kind === 'non_uk' ? 'non_uk_postcode' : 'invalid_postcode' };
  }

  // ---------- delivery: methods, pricing and the Europe/London cut-off (pure) ----------

  function isDeliveryMethod(method) {
    return method === 'tracked48' || method === 'nextday' || method === 'collect';
  }

  function deliveryPricePence(method) {
    return DELIVERY_PRICE_PENCE[method];
  }

  function fieldsForMethod(method) {
    return { contact: true, address: method !== 'collect' };
  }

  var ukClock = null;

  /** Wall-clock hour, minute and second in Europe/London. The IANA tz data handles the clock changes. */
  function getUkTimeParts(now) {
    if (!ukClock) {
      ukClock = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London', hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric'
      });
    }
    var out = { hour: NaN, minute: NaN, second: NaN };
    ukClock.formatToParts(now).forEach(function (part) {
      if (part.type === 'hour') out.hour = Number(part.value) % 24;
      else if (part.type === 'minute') out.minute = Number(part.value);
      else if (part.type === 'second') out.second = Number(part.value);
    });
    return out;
  }

  /** True only while UK time is strictly before 14:00:00. */
  function isNextDayAvailable(now) {
    var t = getUkTimeParts(now);
    return t.hour < CUT_OFF_HOUR;
  }

  function restoreMethod(saved, now) {
    if (saved === 'nextday' && !isNextDayAvailable(now)) return 'tracked48';
    return saved;
  }

  function computeDeliveryTotal(subtotalPence, discountPence, deliveryPence) {
    return subtotalPence - discountPence + deliveryPence;
  }

  function defaultDeliveryDetails() {
    return { email: '', fullName: '', line1: '', town: '', postcode: '', method: 'tracked48' };
  }

  // ---------- delivery: whole-step validation and method switching (pure) ----------

  /** Every invalid displayed field, in page order: [{ fieldId, code }]. Hidden address fields are never evaluated. */
  function collectDeliveryErrors(details, now) {
    var found = [];
    function check(fieldId, result) { if (!result.valid) found.push({ fieldId: fieldId, code: result.code }); }
    check('#delivery-email', validateEmail(details.email));
    check('#delivery-name', validateFullName(details.fullName));
    if (fieldsForMethod(details.method).address) {
      check('#delivery-line1', validateAddressLine1(details.line1));
      check('#delivery-town', validateTown(details.town));
      check('#delivery-postcode', validatePostcode(details.postcode));
    }
    if (!isDeliveryMethod(details.method)) found.push({ fieldId: '#method-tracked48', code: 'delivery_method_required' });
    else if (details.method === 'nextday' && !isNextDayAvailable(now)) found.push({ fieldId: '#method-nextday', code: 'next_day_cutoff_passed' });
    return found;
  }

  function validateDelivery(details, now) {
    var found = collectDeliveryErrors(details, now);
    if (!found.length) return { allowed: true };
    return { allowed: false, firstInvalidFieldId: found[0].fieldId, code: found[0].code, errors: found };
  }

  /** The new details, or the unchanged details plus the error code when the choice is refused. Address values are never touched. */
  function selectDeliveryMethod(details, method, now) {
    if (!isDeliveryMethod(method)) return { details: details, code: 'delivery_method_required' };
    if (method === 'nextday' && !isNextDayAvailable(now)) return { details: details, code: 'next_day_cutoff_passed' };
    return { details: Object.assign({}, details, { method: method }) };
  }

  // ---------- delivery: persistence ----------

  function serializeDeliveryDetails(details) {
    return JSON.stringify({
      v: 1, email: details.email, fullName: details.fullName, line1: details.line1,
      town: details.town, postcode: details.postcode, method: details.method
    });
  }

  /** Returns Delivery_Details, or null when the text cannot be parsed or a field is missing. */
  function deserializeDeliveryDetails(raw) {
    var data;
    try { data = JSON.parse(raw); } catch (e) { return null; }
    if (!data || typeof data !== 'object') return null;
    var keys = ['email', 'fullName', 'line1', 'town', 'postcode'];
    for (var i = 0; i < keys.length; i++) if (typeof data[keys[i]] !== 'string') return null;
    if (!isDeliveryMethod(data.method)) return null;
    return { email: data.email, fullName: data.fullName, line1: data.line1, town: data.town, postcode: data.postcode, method: data.method };
  }

  /** Never throws. Returns true when the write went through. */
  function saveDeliveryDetails(details, storage) {
    try {
      var store = storage === undefined ? defaultStorage() : storage;
      if (!store) return false;
      store.setItem(DELIVERY_STORAGE_KEY, serializeDeliveryDetails(details));
      return true;
    } catch (e) {
      return false;
    }
  }

  /** Never throws. Falls back to the default details; a saved Next_Day past the cut-off becomes Tracked_48. */
  function loadDeliveryDetails(storage, now) {
    try {
      var store = storage === undefined ? defaultStorage() : storage;
      if (!store) return defaultDeliveryDetails();
      var raw = store.getItem(DELIVERY_STORAGE_KEY);
      if (raw == null) return defaultDeliveryDetails();
      var details = deserializeDeliveryDetails(raw);
      if (!details) return defaultDeliveryDetails();
      details.method = restoreMethod(details.method, now || new Date());
      return details;
    } catch (e) {
      return defaultDeliveryDetails();
    }
  }

  // ---------- announcer ----------

  /** Calls announce(text) at most once per interval; the latest text wins and is sent when the interval ends. */
  function createThrottledAnnouncer(announce, interval, now, setTimer) {
    var last = -Infinity;
    var pending = null;
    var timer = null;
    return function (text) {
      var t = now();
      if (t - last >= interval) {
        last = t;
        announce(text);
        return;
      }
      pending = text;
      if (timer === null) {
        timer = setTimer(function () {
          timer = null;
          last = now();
          var next = pending;
          pending = null;
          if (next !== null) announce(next);
        }, interval - (t - last));
      }
    };
  }

  // ---------- order summary accessors (shared with steps 2 and 3) ----------

  var cart = defaultCartState();
  var deliveryPence = null;
  var errors = {};

  function getOrderSummary() {
    var subtotal = computeSubtotal(cart.items);
    var discount = computeDiscountAmount(subtotal, cart.discountCode === APPLIED_CODE);
    var total = computeTotal(subtotal, discount) + (deliveryPence == null ? 0 : deliveryPence);
    return { subtotal: subtotal, discount: discount, delivery: deliveryPence, total: total };
  }

  function getOrderTotal() {
    return getOrderSummary().total;
  }

  function getCartState() {
    return copyState(cart, {});
  }

  /** Called by step 2 when a delivery method is chosen; null puts the placeholder back. */
  function setDeliveryCost(pence) {
    deliveryPence = pence == null ? null : pence;
    if (typeof document !== 'undefined') renderOrderSummary();
  }

  // ---------- DOM layer ----------

  var doc = null;
  var announceGift = null;

  function $(id) { return doc.getElementById(id); }

  function inputById(fieldId) { return $(fieldId); }

  function errorIdFor(fieldId) { return fieldId + '-error'; }

  function announce(text, liveId) {
    var live = $(liveId || 'cart-live');
    if (!live) return;
    live.textContent = '';
    live.textContent = text;
  }

  function describedByTokens(input) {
    return (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  }

  function setDescribedBy(input, tokens) {
    if (tokens.length) input.setAttribute('aria-describedby', tokens.join(' '));
    else input.removeAttribute('aria-describedby');
  }

  /** Shows a Field_Error for `code` next to the input with id `fieldId`. */
  function renderFieldError(fieldId, code) {
    var input = inputById(fieldId);
    var entry = ERRORS[code];
    if (!input || !entry) return null;
    clearFieldError(fieldId, true);
    var id = errorIdFor(fieldId);
    var el = doc.createElement('p');
    el.className = 'field-error';
    el.id = id;
    el.setAttribute('data-code', code);

    el.textContent = entry.message;

    var slot = doc.querySelector('[data-error-slot="' + fieldId + '"]');
    if (slot) slot.appendChild(el);
    else input.insertAdjacentElement('afterend', el);

    var tokens = describedByTokens(input).filter(function (t) { return t !== id; });
    tokens.push(id);
    setDescribedBy(input, tokens);
    if (input.tagName !== 'BUTTON') input.setAttribute('aria-invalid', 'true');
    errors[fieldId] = code;
    announce(entry.message, entry.live);
    return el;
  }

  function clearFieldError(fieldId, keepAria) {
    var input = inputById(fieldId);
    var id = errorIdFor(fieldId);
    var el = doc.getElementById(id);
    if (el) el.remove();
    delete errors[fieldId];
    if (input && !keepAria) {
      setDescribedBy(input, describedByTokens(input).filter(function (t) { return t !== id; }));
      if (input.tagName !== 'BUTTON') input.setAttribute('aria-invalid', 'false');
    }
  }

  function renderOrderSummary() {
    if (!doc) return;
    var s = getOrderSummary();
    $('sum-subtotal').textContent = formatMoney(s.subtotal);
    $('sum-discount').textContent = s.discount > 0 ? '\u2212' + formatMoney(s.discount) : formatMoney(0);
    $('sum-delivery').textContent = s.delivery == null ? 'Calculated in step 2' : (s.delivery === 0 ? 'Free' : formatMoney(s.delivery));
    $('sum-total-label').textContent = s.delivery == null ? 'Total before delivery' : 'Total';
    $('sum-total').textContent = formatMoney(s.total);
    $('summary-bar-total').textContent = formatMoney(s.total);
    $('summary-bar-label').textContent = s.delivery == null ? 'Total before delivery' : 'Total';
    renderSummaryItems();
  }

  var PHOTOS = { 'fig-cedar': 'img/candle-fig.webp', 'pepper-amber': 'img/candle-pepper.webp', 'winter-pear': 'img/candle-pear.webp' };

  /** The candles in the summary card: photo, name, quantity and line total. */
  function renderSummaryItems() {
    var list = $('summary-items');
    var count = 0;
    cart.items.forEach(function (it) { count += it.quantity; });
    var countEl = $('summary-bar-count');
    if (countEl) countEl.textContent = count === 1 ? '1 candle' : count + ' candles';
    if (!list) return;
    list.textContent = '';
    cart.items.forEach(function (it) {
      var candle = findCandle(it.id);
      if (!candle) return;
      var li = doc.createElement('li');
      var img = doc.createElement('img');
      img.src = PHOTOS[it.id];
      img.alt = '';
      img.width = 48;
      img.height = 48;
      img.decoding = 'async';
      var name = doc.createElement('span');
      name.className = 's-name';
      name.textContent = candle.name;
      var qty = doc.createElement('span');
      qty.className = 's-qty';
      qty.textContent = 'Qty ' + it.quantity;
      name.appendChild(qty);
      var price = doc.createElement('span');
      price.className = 's-price';
      price.textContent = formatMoney(lineTotal(candle, it.quantity));
      li.appendChild(img);
      li.appendChild(name);
      li.appendChild(price);
      list.appendChild(li);
    });
  }

  function renderCart() {
    CATALOGUE.forEach(function (candle) {
      var li = doc.querySelector('[data-item="' + candle.id + '"]');
      var entry = cart.items.filter(function (it) { return it.id === candle.id; })[0];
      li.hidden = !entry;
      if (!entry) return;
      var input = $(candle.qtyInputId.slice(1));
      if (!errors[input.id]) input.value = String(entry.quantity);
      $('line-' + candle.id).textContent = formatMoney(lineTotal(candle, entry.quantity));
      var minus = li.querySelector('[data-action="minus"]');
      var plus = li.querySelector('[data-action="plus"]');
      minus.setAttribute('aria-disabled', isMinusDisabled(entry.quantity) ? 'true' : 'false');
      plus.setAttribute('aria-disabled', entry.quantity >= maxFor(candle.stock) ? 'true' : 'false');
    });
    var empty = cart.items.length === 0;
    $('cart-empty').hidden = !empty;
    $('cart-list').hidden = empty;
    $('cart-continue').setAttribute('aria-disabled', isContinueDisabled(cart) ? 'true' : 'false');
    if (!empty && errors['cart-continue']) clearFieldError('cart-continue');

    var applied = cart.discountCode === APPLIED_CODE;
    $('discount-applied').hidden = !applied;
    $('discount-applied-code').textContent = cart.discountCode || '';
    $('gift-note-count').textContent = giftNoteCounterText(cart.giftNote);
    renderOrderSummary();
  }

  function persist() {
    saveCartState(cart);
  }

  function update() {
    renderCart();
    persist();
  }

  function visibleQtyIds() {
    return cart.items.map(function (it) { return findCandle(it.id).qtyInputId.slice(1); });
  }

  function commitQuantity(candleId, raw) {
    var candle = findCandle(candleId);
    var fieldId = candle.qtyInputId.slice(1);
    var res = setQuantity(cart, candleId, raw);
    if (res.code) {
      cart = res.state;
      renderFieldError(fieldId, res.code);
      renderCart();
      persist();
      return false;
    }
    clearFieldError(fieldId);
    cart = res.state;
    update();
    return true;
  }

  function currentQuantity(candleId) {
    var it = cart.items.filter(function (x) { return x.id === candleId; })[0];
    return it ? it.quantity : 1;
  }

  function onStepperClick(candle, action) {
    var q = currentQuantity(candle.id);
    if (action === 'plus') {
      if (q >= maxFor(candle.stock)) return;
      commitQuantity(candle.id, q + 1);
    } else if (q > 1) {
      commitQuantity(candle.id, q - 1);
    }
  }

  function removeCandle(candleId) {
    var order = cart.items.map(function (it) { return it.id; });
    var index = order.indexOf(candleId);
    var fieldId = findCandle(candleId).qtyInputId.slice(1);
    clearFieldError(fieldId);
    cart = removeItem(cart, candleId);
    update();
    var target;
    if (cart.items.length === 0) target = $('cart-empty-heading');
    else {
      var nextId = (cart.items[index] || cart.items[cart.items.length - 1]).id;
      target = doc.querySelector('[data-item="' + nextId + '"]');
    }
    if (target) target.focus();
  }

  function checkGiftNote() {
    var res = validateGiftNote(cart.giftNote);
    if (!res.valid) {
      if (errors['gift-note-input'] !== res.code) renderFieldError('gift-note-input', res.code);
    } else if (errors['gift-note-input']) {
      clearFieldError('gift-note-input');
    }
    return res.valid;
  }

  function applyCode() {
    var input = $('discount-code');
    var res = applyDiscount(cart, input.value);
    if (res.result.kind !== 'applied') {
      renderFieldError('discount-code', res.result.code);
      return;
    }
    clearFieldError('discount-code');
    cart = res.state;
    input.value = '';
    update();
    var live = $('discount-live');
    live.textContent = '';
    live.textContent = 'Discount applied';
  }

  var STEPS = ['cart', 'delivery', 'payment', 'confirmation'];

  function hashStep() {
    try {
      var h = String(root.location.hash || '').replace('#', '');
      return STEPS.indexOf(h) >= 0 ? h : null;
    } catch (e) { return null; }
  }

  /** Keeps the address bar in step with the checkout, so refresh and the browser's back button land on a real step. */
  function syncHistory(name, replace) {
    try {
      var current = hashStep() || 'cart';
      if (current === name) return;
      var url = name === 'cart' ? root.location.pathname + root.location.search : '#' + name;
      root.history[replace ? 'replaceState' : 'pushState']({ step: name }, '', url);
    } catch (e) { /* no history API: the checkout still works on one URL */ }
  }

  /** The furthest step the saved cart and delivery details allow. */
  function allowedStep(name) {
    if (name === 'confirmation') return 'cart';
    if ((name === 'delivery' || name === 'payment') && cart.items.length === 0) return 'cart';
    if (name === 'payment' && collectDeliveryErrors(delivery, clock()).length) return 'delivery';
    return name;
  }

  function showStep(name, opts) {
    opts = opts || {};
    var emptyGuard = (name === 'delivery' || (opts.restore && name === 'payment')) && cart.items.length === 0;
    if (emptyGuard) name = 'cart';
    else if (opts.restore) name = allowedStep(name);
    if (!opts.skipHistory) syncHistory(name, opts.restore);
    STEPS.forEach(function (n) {
      var section = $('step-' + n);
      if (section) section.hidden = n !== name;
    });
    var items = doc.querySelectorAll('[data-step-item]');
    for (var i = 0; i < items.length; i++) {
      var on = items[i].getAttribute('data-step-item') === name;
      if (on) items[i].setAttribute('aria-current', 'step');
      else items[i].removeAttribute('aria-current');
    }
    if (name === 'cart') setDeliveryCost(null);
    if (name === 'delivery') openDeliveryStep();
    if (name === 'payment') { applyDeliveryCost(); renderRecap(); }
    if (name === 'payment' && root.CustomEvent) doc.dispatchEvent(new root.CustomEvent('tw:payment-open'));
    var heading = emptyGuard ? $('cart-empty-heading') : $('step-' + name + '-heading');
    if (heading) {
      heading.focus();
      if (root.scrollTo) { try { root.scrollTo(0, 0); } catch (e) { /* jsdom has no layout */ } }
    }
  }

  var NEXT_STEPS = {
    tracked48: 'We pour and pack your candles at the workshop, then post them with Royal Mail Tracked 48. They arrive in 2 to 3 working days, with tracking.',
    nextday: 'We pour and pack your candles at the workshop and send them for next-day delivery.',
    collect: 'We email you when your order is ready to collect from our workshop in Bristol. Collecting is free.'
  };

  /** Moves the checkout to step 4 and fills in the order number and what happens next. */
  function advanceToConfirmation(orderNumber) {
    $('confirm-order-number').textContent = orderNumber;
    var s = getOrderSummary();
    $('confirm-total').textContent = formatMoney(s.total);
    var list = $('confirm-next');
    list.textContent = '';
    var lines = [];
    if (delivery.email) lines.push('We email your order confirmation to ' + delivery.email + '.');
    lines.push(NEXT_STEPS[delivery.method] || NEXT_STEPS.tracked48);
    lines.forEach(function (text) {
      var li = doc.createElement('li');
      li.textContent = text;
      list.appendChild(li);
    });
    showStep('confirmation');
    try { if (root.sessionStorage) root.sessionStorage.setItem(PLACED_KEY, orderNumber); } catch (e) { /* storage blocked */ }
  }

  function onContinue() {
    var invalidQuantity = [];
    cart.items.forEach(function (it) {
      var id = findCandle(it.id).qtyInputId.slice(1);
      var raw = $(id).value;
      if (String(raw).trim() !== String(it.quantity)) commitQuantity(it.id, raw);
    });
    checkGiftNote();
    visibleQtyIds().forEach(function (id) { if (errors[id]) invalidQuantity.push(id); });
    var verdict = canContinue(Object.assign(copyState(cart, {}), {
      invalid: { quantity: invalidQuantity, giftNote: !!errors['gift-note-input'], discount: !!errors['discount-code'] }
    }));
    if (verdict.allowed) {
      persist();
      showStep('delivery');
      return;
    }
    if (verdict.firstInvalidFieldId === '#cart-continue') {
      renderFieldError('cart-continue', 'empty_cart');
      return;
    }
    var target = doc.querySelector(verdict.firstInvalidFieldId);
    if (target) target.focus();
  }

  function initCartStep() {
    doc = root.document;
    // A paid order that is not being looked at any more: the next visit starts a fresh basket.
    if (placedOrder() && hashStep() !== 'confirmation') {
      try { [STORAGE_KEY, DELIVERY_STORAGE_KEY, PLACED_KEY].forEach(function (k) { root.sessionStorage.removeItem(k); }); } catch (e) { /* storage blocked */ }
    }
    cart = loadCartState();

    CATALOGUE.forEach(function (candle) {
      var li = doc.querySelector('[data-item="' + candle.id + '"]');
      var input = $(candle.qtyInputId.slice(1));
      var minus = li.querySelector('[data-action="minus"]');
      var plus = li.querySelector('[data-action="plus"]');
      minus.addEventListener('click', function () { onStepperClick(candle, 'minus'); });
      plus.addEventListener('click', function () { onStepperClick(candle, 'plus'); });
      input.addEventListener('change', function () { commitQuantity(candle.id, input.value); });
      input.addEventListener('input', function () {
        if (errors[input.id] && setQuantity(cart, candle.id, input.value).code === undefined) commitQuantity(candle.id, input.value);
      });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); commitQuantity(candle.id, input.value); }
      });
      li.querySelector('[data-action="remove"]').addEventListener('click', function () { removeCandle(candle.id); });
    });

    $('cart-restore').addEventListener('click', function () {
      cart = restoreDefaultItems(cart);
      clearFieldError('cart-continue');
      update();
      var first = doc.querySelector('[data-item="' + cart.items[0].id + '"]');
      if (first) first.focus();
    });

    var note = $('gift-note-input');
    note.value = cart.giftNote;
    announceGift = createThrottledAnnouncer(function (text) { $('gift-note-live').textContent = text; }, 1000,
      function () { return Date.now(); }, function (fn, ms) { return root.setTimeout(fn, ms); });
    note.addEventListener('input', function () {
      cart = copyState(cart, { giftNote: note.value });
      checkGiftNote();
      update();
      announceGift(giftNoteCounterText(note.value).replace(' / ', ' of ') + ' characters');
    });

    $('discount-apply').addEventListener('click', applyCode);
    $('discount-code').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); applyCode(); }
    });
    $('discount-code').addEventListener('input', function () { if (errors['discount-code']) clearFieldError('discount-code'); });
    $('discount-remove').addEventListener('click', function () {
      cart = removeDiscount(cart);
      update();
      $('discount-code').focus();
    });

    var bar = $('summary-toggle');
    bar.addEventListener('click', function () {
      var open = bar.getAttribute('aria-expanded') !== 'true';
      bar.setAttribute('aria-expanded', open ? 'true' : 'false');
      $('order-summary').classList.toggle('is-open', open);
    });

    $('cart-continue').addEventListener('click', onContinue);
    // A finished order starts a fresh basket: clear the saved checkout and go back to the cart.
    var again = $('shop-again');
    if (again) again.addEventListener('click', function () {
      try { root.sessionStorage.clear(); } catch (e) { /* storage blocked */ }
      if (root.Familiar && root.Familiar.reset) root.Familiar.reset();
      root.location.href = root.location.pathname;
    });
    initDeliveryStep();

    renderCart();
    checkGiftNote();
    $('step-cart').hidden = false;

    // refresh mid-flow and the browser's back and forward buttons
    var start = hashStep();
    if (start === 'confirmation' && placedOrder()) advanceToConfirmation(placedOrder());
    else if (start && start !== 'cart') showStep(start, { restore: true });
    if (root.addEventListener) {
      root.addEventListener('popstate', function () {
        var target = hashStep() || 'cart';
        var shown = STEPS.filter(function (n) { var s = $('step-' + n); return s && !s.hidden; })[0];
        if (shown === 'confirmation' && target !== 'confirmation') { syncHistory('confirmation', true); return; }
        if (target !== shown) showStep(target, { restore: true });
      });
    }
  }

  // ---------- delivery step: DOM wiring ----------

  var delivery = defaultDeliveryDetails();
  var clock = function () { return new Date(); };

  var DELIVERY_INPUTS = {
    email: 'delivery-email', fullName: 'delivery-name', line1: 'delivery-line1', town: 'delivery-town', postcode: 'delivery-postcode'
  };
  var ADDRESS_FIELD_IDS = ['delivery-line1', 'delivery-town', 'delivery-postcode'];
  var METHOD_RADIO = { tracked48: 'method-tracked48', nextday: 'method-nextday', collect: 'method-collect' };
  var VALIDATORS = {
    'delivery-email': validateEmail, 'delivery-name': validateFullName, 'delivery-line1': validateAddressLine1,
    'delivery-town': validateTown, 'delivery-postcode': validatePostcode
  };
  var FIELD_KEY = { 'delivery-email': 'email', 'delivery-name': 'fullName', 'delivery-line1': 'line1', 'delivery-town': 'town', 'delivery-postcode': 'postcode' };

  function setClock(fn) { clock = fn; }

  function persistDelivery() { saveDeliveryDetails(delivery); }

  function liveSay(id, text) {
    var live = $(id);
    if (!live) return;
    live.textContent = '';
    live.textContent = text;
  }

  /** Reads UK time and updates the Cut_Off_Flag and aria-disabled on the Next_Day radio. */
  function refreshCutOff() {
    var open = isNextDayAvailable(clock());
    $('method-nextday').setAttribute('aria-disabled', open ? 'false' : 'true');
    $('nextday-flag').hidden = open;
    return open;
  }

  function showMethodInUi() {
    Object.keys(METHOD_RADIO).forEach(function (m) { $(METHOD_RADIO[m]).checked = delivery.method === m; });
    var collect = delivery.method === 'collect';
    $('delivery-address').hidden = collect;
    $('collect-message').hidden = !collect;
  }

  function applyDeliveryCost() {
    setDeliveryCost(isDeliveryMethod(delivery.method) ? deliveryPricePence(delivery.method) : null);
  }

  function showDeliveryField(fieldId, result) {
    if (result.valid) clearFieldError(fieldId);
    else if (errors[fieldId] !== result.code) renderFieldError(fieldId, result.code);
  }

  function checkDeliveryField(fieldId) {
    var input = $(fieldId);
    if (fieldId === 'delivery-postcode') {
      var shown = validatePostcode(input.value);
      if (classifyPostcode(input.value) === 'uk') {
        input.value = formatDisplayedPostcode(input.value);
        delivery = Object.assign({}, delivery, { postcode: input.value });
        persistDelivery();
      }
      showDeliveryField(fieldId, shown);
      return shown.valid;
    }
    var res = VALIDATORS[fieldId](input.value);
    showDeliveryField(fieldId, res);
    return res.valid;
  }

  function onDeliveryInput(fieldId) {
    var input = $(fieldId);
    var patch = {};
    patch[FIELD_KEY[fieldId]] = input.value;
    delivery = Object.assign({}, delivery, patch);
    persistDelivery();
    // correcting a field removes its error as soon as the value is valid
    if (errors[fieldId] && VALIDATORS[fieldId](input.value).valid) clearFieldError(fieldId);
  }

  function clearMethodErrors() {
    clearFieldError('method-tracked48');
    clearFieldError('method-nextday');
  }

  function onMethodChange(method) {
    var res = selectDeliveryMethod(delivery, method, clock());
    refreshCutOff();
    if (res.code) {
      // refused: keep the previous method and cost
      showMethodInUi();
      if (res.code === 'next_day_cutoff_passed') {
        clearFieldError('method-tracked48');
        renderFieldError('method-nextday', res.code);
      }
      return;
    }
    var wasCollect = delivery.method === 'collect';
    delivery = res.details;
    clearMethodErrors();
    showMethodInUi();
    var nowCollect = method === 'collect';
    if (nowCollect) {
      ADDRESS_FIELD_IDS.forEach(function (id) { clearFieldError(id); });
      liveSay('address-live', 'Address fields hidden');
    } else if (wasCollect) {
      liveSay('address-live', 'Address fields shown');
      $(METHOD_RADIO[method]).focus();
    }
    applyDeliveryCost();
    persistDelivery();
  }

  var METHOD_LABEL = { tracked48: 'Tracked 48, 2 to 3 working days', nextday: 'Next day', collect: 'Click and collect, free' };

  /** The contact, address and delivery rows at the top of the payment step. */
  function renderRecap() {
    if (!$('pay-recap')) return;
    var collect = delivery.method === 'collect';
    $('recap-contact').textContent = delivery.email;
    $('recap-ship-label').textContent = collect ? 'Collect' : 'Ship to';
    $('recap-ship').textContent = collect ? 'Our workshop in Bristol'
      : [delivery.line1, delivery.town, delivery.postcode].filter(function (x) { return String(x).trim(); }).join(', ');
    $('recap-method').textContent = METHOD_LABEL[delivery.method] || '';
  }

  function openDeliveryStep() {
    refreshCutOff();
    Object.keys(DELIVERY_INPUTS).forEach(function (k) { $(DELIVERY_INPUTS[k]).value = delivery[k]; });
    showMethodInUi();
    applyDeliveryCost();
  }

  function onDeliveryContinue() {
    var open = refreshCutOff();
    var found = collectDeliveryErrors(delivery, clock());
    // clear stale errors for fields that are now fine
    Object.keys(VALIDATORS).forEach(function (id) {
      if (errors[id] && !found.some(function (f) { return f.fieldId === '#' + id; })) clearFieldError(id);
    });
    if (!found.length) {
      persistDelivery();
      showStep('payment');
      return;
    }
    found.forEach(function (f) {
      var id = f.fieldId.slice(1);
      if (errors[id] !== f.code) renderFieldError(id, f.code);
    });
    if (open) clearFieldError('method-nextday');
    var first = $(found[0].fieldId.slice(1));
    if (first) first.focus();
  }

  function initDeliveryStep() {
    delivery = loadDeliveryDetails(undefined, clock());
    Object.keys(DELIVERY_INPUTS).forEach(function (k) { $(DELIVERY_INPUTS[k]).value = delivery[k]; });
    showMethodInUi();
    refreshCutOff();

    Object.keys(VALIDATORS).forEach(function (fieldId) {
      var input = $(fieldId);
      input.addEventListener('input', function () { onDeliveryInput(fieldId); });
      input.addEventListener('blur', function () { checkDeliveryField(fieldId); });
    });
    Object.keys(METHOD_RADIO).forEach(function (m) {
      $(METHOD_RADIO[m]).addEventListener('change', function () { onMethodChange(m); });
    });
    $('delivery-continue').addEventListener('click', onDeliveryContinue);
    $('delivery-back').addEventListener('click', function () { showStep('cart'); });
    $('payment-back').addEventListener('click', function () { showStep('delivery'); });
    var changes = doc.querySelectorAll('[data-change]');
    for (var i = 0; i < changes.length; i++) {
      changes[i].addEventListener('click', function (e) {
        var target = e.currentTarget.getAttribute('data-change');
        showStep('delivery');
        var field = $(target);
        if (field && !field.closest('[hidden]')) field.focus();
      });
    }
  }

  // ---------- exports ----------

  var api = {
    MAX_QUANTITY: MAX_QUANTITY, GIFT_NOTE_MAX: GIFT_NOTE_MAX, DISCOUNT_RATE: DISCOUNT_RATE, KNOWN_CODES: KNOWN_CODES,
    STORAGE_KEY: STORAGE_KEY, ERRORS: ERRORS,
    getCatalogue: getCatalogue, formatBurnTime: formatBurnTime, formatMoney: formatMoney, lineTotal: lineTotal,
    clampQuantity: clampQuantity, parseQuantityInput: parseQuantityInput,
    validateGiftNote: validateGiftNote, giftNoteCounterText: giftNoteCounterText,
    normalizeCode: normalizeCode, matchDiscountCode: matchDiscountCode,
    computeSubtotal: computeSubtotal, computeDiscountAmount: computeDiscountAmount, computeTotal: computeTotal,
    defaultCartState: defaultCartState, setQuantity: setQuantity, removeItem: removeItem,
    restoreDefaultItems: restoreDefaultItems, applyDiscount: applyDiscount, removeDiscount: removeDiscount,
    isMinusDisabled: isMinusDisabled, isContinueDisabled: isContinueDisabled, canContinue: canContinue,
    serializeCartState: serializeCartState, deserializeCartState: deserializeCartState,
    saveCartState: saveCartState, loadCartState: loadCartState, createThrottledAnnouncer: createThrottledAnnouncer,
    DELIVERY_STORAGE_KEY: DELIVERY_STORAGE_KEY, DELIVERY_PRICE_PENCE: DELIVERY_PRICE_PENCE, CUT_OFF_HOUR: CUT_OFF_HOUR,
    UK_POSTCODE_RE: UK_POSTCODE_RE, NON_UK_POSTCODE_RE: NON_UK_POSTCODE_RE, DELIVERY_FIELD_ORDER: DELIVERY_FIELD_ORDER,
    DeliveryMethod: DeliveryMethod,
    validateEmail: validateEmail, validateFullName: validateFullName, validateAddressLine1: validateAddressLine1,
    validateTown: validateTown, normalisePostcode: normalisePostcode, classifyPostcode: classifyPostcode,
    formatDisplayedPostcode: formatDisplayedPostcode, validatePostcode: validatePostcode,
    deliveryPricePence: deliveryPricePence, fieldsForMethod: fieldsForMethod, getUkTimeParts: getUkTimeParts,
    isNextDayAvailable: isNextDayAvailable, restoreMethod: restoreMethod, computeDeliveryTotal: computeDeliveryTotal,
    defaultDeliveryDetails: defaultDeliveryDetails, validateDelivery: validateDelivery, selectDeliveryMethod: selectDeliveryMethod,
    serializeDeliveryDetails: serializeDeliveryDetails, deserializeDeliveryDetails: deserializeDeliveryDetails,
    saveDeliveryDetails: saveDeliveryDetails, loadDeliveryDetails: loadDeliveryDetails,
    getOrderSummary: getOrderSummary, getOrderTotal: getOrderTotal, setDeliveryCost: setDeliveryCost
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (typeof document !== 'undefined') {
    root.shop = Object.assign({}, api, {
      getOrderTotal: getOrderTotal, getOrderSummary: getOrderSummary, getCartState: getCartState,
      setDeliveryCost: setDeliveryCost, advanceToConfirmation: advanceToConfirmation, renderFieldError: renderFieldError, clearFieldError: clearFieldError,
      renderOrderSummary: renderOrderSummary, initCartStep: initCartStep, showStep: showStep,
      initDeliveryStep: initDeliveryStep, setClock: setClock, getDeliveryDetails: function () { return Object.assign({}, delivery); }
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCartStep);
    else initCartStep();
  }
})(typeof window !== 'undefined' ? window : globalThis);
