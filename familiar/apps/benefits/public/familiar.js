/*! Familiar v0.1.0 | a mischievous ghost guide compiled from your Kiro specs | MIT */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.customElements?.get('familiar-ghost')) return;

  // ---------- small utilities ----------
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };
  const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '');
  const sentence = (s) => { const t = String(s || '').trim().replace(/\s+/g, ' '); if (!t) return ''; const c = t[0].toUpperCase() + t.slice(1); return /[.!?]$/.test(c) ? c : c + '.'; };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const isVisible = (el) => !!el && el.isConnected && !el.closest('[hidden]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const DEFAULT_QUIPS = ['Boo. Small problem.', 'Even ghosts misfill forms.', 'A tiny haunting in this field.', 'Spooky, but fixable.'];

  function matchError(manifest, message) {
    const n = norm(message);
    const list = manifest?.errors || [];
    for (const e of list) if (e.match?.exact === n) return e;
    for (const e of list) if (e.match?.regex) { try { if (new RegExp(e.match.regex, 'i').test(String(message).trim())) return e; } catch {} }
    const code = /^([A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+):/.exec(String(message).trim())?.[1];
    if (code) for (const e of list) if (e.code === code) return e;
    return null;
  }

  function genericFix(message) {
    const l = String(message).replace(/^\s*(?:error\s*)?[A-Z0-9_x-]{3,}\s*[:\-]\s*/i, '').toLowerCase();
    if (/required|mandatory|not populated|missing|empty|blank/.test(l)) return 'Fill in this field, then continue.';
    if (/declin|insufficient/.test(l)) return 'Try a different card, or ask your bank to allow the payment.';
    if (/expir/.test(l)) return 'Check the expiry date, or use a card that has not expired.';
    if (/postcode|zip|postal/.test(l)) return 'Enter the full postcode, like SW1A 1AA.';
    if (/email/.test(l)) return 'Check the email address has an @ and a domain.';
    if (/timeout|network|unavailable|server|0x/.test(l)) return 'Wait a few seconds and try again. Nothing you typed is lost.';
    if (/invalid|format|not recogni[sz]ed|incorrect/.test(l)) return 'Check the format of this field and try again.';
    return sentence(String(message).replace(/^\s*[A-Z0-9_x-]{3,}\s*[:\-]\s*/, '')) || 'Check this field and try again.';
  }

  // ---------- light DOM styles for rewritten errors and the spotlight ----------
  const LIGHT_CSS = `
.familiar-rw{display:inline;font:inherit;color:inherit}
.familiar-rw-quip{font-style:italic;font-weight:500;opacity:.9}
.familiar-rw-quip::after{content:" "}
.familiar-rw-glyph{display:inline-block;width:1.05em;height:1.05em;vertical-align:-.16em;margin-right:.3em}
.familiar-rw-fix{font-weight:600}
.familiar-rw-orig{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:.25em;margin-left:.4em;padding:.05em .45em;border-radius:999px;font-size:.78em;line-height:1.5;font-weight:500;letter-spacing:.01em;color:inherit;opacity:.72;border:1px solid currentColor;vertical-align:.08em;white-space:nowrap}
.familiar-rw-orig:hover,.familiar-rw-orig:focus-visible{opacity:1}
.familiar-rw-orig:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.familiar-rw-original{display:block;margin-top:.3em;font-size:.88em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;opacity:.8}
.familiar-rw-original[hidden]{display:none}
.familiar-rw[data-possess]{position:relative}
html[data-familiar-haunt="full"] .familiar-rw[data-possess] .familiar-rw-quip,html[data-familiar-haunt="calm"] .familiar-rw[data-possess] .familiar-rw-quip{animation:familiar-fade 320ms cubic-bezier(0.23,1,0.32,1) both}
html[data-familiar-haunt="full"] .familiar-rw[data-possess] .familiar-rw-glyph{animation:familiar-possess 700ms cubic-bezier(0.23,1,0.32,1) both}
@keyframes familiar-fade{from{opacity:0}to{opacity:1}}
@keyframes familiar-possess{0%{opacity:0;transform:translateY(4px) scale(.9)}60%{opacity:1;transform:translateY(-2px)}100%{opacity:1;transform:none}}
`;
  function injectLightCss() {
    if (document.getElementById('familiar-light-css')) return;
    const s = document.createElement('style');
    s.id = 'familiar-light-css';
    s.textContent = LIGHT_CSS;
    document.head.appendChild(s);
  }

  // ---------- the ghost ----------
  const GHOST_SVG = `
<svg class="g" viewBox="0 0 120 140" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="fg-body" cx="45%" cy="30%" r="75%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".7" stop-color="var(--familiar-ghost, #f3efff)"/>
      <stop offset="1" stop-color="var(--familiar-ghost-edge, #d9d0f5)"/>
    </radialGradient>
  </defs>
  <g class="g-float">
    <path class="g-body" fill="url(#fg-body)" d="M18 72C18 36 38 14 60 14s42 22 42 58v46c-5 9-11 9-15 1-4-8-9-8-13 0s-10 8-14 0-9-8-13 0-10 8-14 0-9-8-13-1c-1 1-2 1-2 0Z"/>
    <path class="g-arm g-arm-l" d="M19 80c-8 2-12 8-11 14 5-2 9-6 11-9Z" fill="var(--familiar-ghost-edge, #d9d0f5)"/>
    <path class="g-arm g-arm-r" d="M101 80c8 2 12 8 11 14-5-2-9-6-11-9Z" fill="var(--familiar-ghost-edge, #d9d0f5)"/>
    <g class="g-face">
      <g class="g-look"><g class="g-eyes">
        <ellipse class="g-eye g-eye-l" cx="46" cy="60" rx="6.5" ry="8.5" fill="#1b1530"/>
        <ellipse class="g-eye g-eye-r" cx="74" cy="60" rx="6.5" ry="8.5" fill="#1b1530"/>
        <circle cx="48" cy="57" r="2.2" fill="#fff"/>
        <circle cx="76" cy="57" r="2.2" fill="#fff"/>
      </g></g>
      <ellipse cx="38" cy="74" rx="5" ry="3" fill="#ff9fc4" opacity=".55"/>
      <ellipse cx="82" cy="74" rx="5" ry="3" fill="#ff9fc4" opacity=".55"/>
      <path class="g-mouth" d="M52 77c4 5 13 5 18-1" fill="none" stroke="#1b1530" stroke-width="3.2" stroke-linecap="round"/>
      <path class="g-mouth-o" d="M57 76c0-3 7-3 7 0 0 5-7 5-7 0Z" fill="#1b1530"/>
    </g>
  </g>
</svg>`;

  const SHADOW_CSS = `
:host{all:initial;position:fixed;z-index:2147483000;inset:auto 0 0 auto;font-family:var(--familiar-font, ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif);
  --ink:var(--familiar-ink,#17131f);--paper:var(--familiar-paper,#fbf8f1);--accent:var(--familiar-accent,#8ff0c6);--muted:var(--familiar-muted,#a79fbd);
  --ease-out:cubic-bezier(0.23,1,0.32,1);--ease-in-out:cubic-bezier(0.77,0,0.175,1);color:var(--paper)}
:host([position="bottom-left"]){inset:auto auto 0 0}
*{box-sizing:border-box}
.wrap{position:relative;padding:0 16px 16px;display:flex;flex-direction:column;align-items:flex-end;gap:10px;pointer-events:none}
:host([position="bottom-left"]) .wrap{align-items:flex-start}
.ghost{all:unset;pointer-events:auto;cursor:pointer;width:68px;height:78px;display:grid;place-items:center;border-radius:40%;position:relative;-webkit-tap-highlight-color:transparent;transition:transform 400ms var(--ease-out),opacity 200ms ease}
.ghost:focus-visible{outline:3px solid var(--accent);outline-offset:4px}
.g{width:100%;height:100%;overflow:visible;filter:drop-shadow(0 6px 14px rgba(40,20,90,.28)) drop-shadow(0 0 18px rgba(200,190,255,.45))}
.g-float{transform-origin:60px 80px}
.g-look{transition:transform 120ms linear}
.g-eyes{transform-origin:60px 60px}
.g-mouth-o{opacity:0}
.ghost[data-mood="wink"] .g-eye-r{transform:scaleY(.15);transform-origin:74px 60px}
.ghost[data-mood="talk"] .g-mouth{opacity:0}
.ghost[data-mood="talk"] .g-mouth-o{opacity:1}
.ghost[data-mood="alert"] .g-eye{transform:scale(1.15);transform-box:fill-box;transform-origin:center}
.ghost.napping{transform:translateY(46px) rotate(-12deg);opacity:.85}
.ghost.napping .g-eyes{transform:scaleY(.12)}
.zzz{position:absolute;top:-4px;right:2px;font:600 12px/1 ui-monospace,monospace;color:var(--muted);opacity:0;pointer-events:none}
.ghost.napping .zzz{opacity:1}
.badge{position:absolute;top:6px;right:4px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--accent);color:var(--ink);font:700 11px/18px ui-sans-serif,system-ui;text-align:center;box-shadow:0 0 0 2px var(--ink)}
.badge[hidden]{display:none}

/* Haunt tier: full. Ambient float under 1px/frame, blink, talking mouth, state reactions. */
:host([data-haunt="full"]) .g-float{animation:float 3.6s ease-in-out infinite}
:host([data-haunt="full"]) .g-eyes{animation:blink 5.2s infinite}
:host([data-haunt="full"]) .ghost[data-mood="talk"] .g-mouth-o{animation:talk 320ms ease-in-out infinite alternate;transform-origin:60px 77px}
:host([data-haunt="full"]) .ghost[data-mood="alert"] .g-float{animation:hop 520ms var(--ease-out) 2}
:host([data-haunt="full"]) .ghost[data-mood="cheer"] .g-float{animation:cheer 460ms var(--ease-out)}
:host([data-haunt="full"]) .ghost[data-mood="spin"] .g-float{animation:spin 900ms var(--ease-in-out)}
:host([data-haunt="full"]) .ghost[data-mood="peek"] .g-float{animation:peek 1400ms var(--ease-in-out)}
:host([data-haunt="full"]) .ghost[data-entering]{animation:rise 700ms var(--ease-out) both}
:host([data-haunt="full"]) .ghost.napping .zzz{animation:zzz 2.4s ease-in-out infinite}
@media (hover:hover) and (pointer:fine){
  :host([data-haunt="full"]) .ghost:hover .g-eye-r{transform:scaleY(.15);transform-origin:74px 60px}
  :host([data-haunt="full"]) .ghost:hover{transform:translateY(-3px)}
  :host([data-haunt="full"]) .ghost.napping:hover{transform:translateY(40px) rotate(-8deg)}
}

.bubble{pointer-events:auto;width:min(360px,calc(100vw - 32px));max-height:min(70vh,560px);overflow:auto;overscroll-behavior:contain;background:var(--ink);color:var(--paper);border-radius:18px 18px 6px 18px;
  box-shadow:0 18px 50px -12px rgba(20,10,50,.55),0 0 0 1px rgba(255,255,255,.07) inset;padding:16px 16px 14px;transform-origin:bottom right}
:host([position="bottom-left"]) .bubble{border-radius:18px 18px 18px 6px;transform-origin:bottom left}
.bubble[hidden]{display:none}
.bubble.enter{animation:fade-in 150ms ease-out both}
:host([data-haunt="full"]) .bubble.enter,:host([data-haunt="calm"]) .bubble.enter{animation:pop 220ms var(--ease-out) both}
:host([data-haunt="calm"]) .bubble.enter{animation-name:fade-in}
.bubble.leave{animation:fade-out 140ms ease-out both}
.bubble.instant{animation:none!important}
.content.swap{animation:fade-in 160ms ease-out both}
:host([data-haunt="off"]) .content.swap{animation:none}
.head{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.name{font:700 12px/1 ui-sans-serif,system-ui;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}
.meta{font:500 12px/1 ui-sans-serif,system-ui;color:var(--muted);font-variant-numeric:tabular-nums}
.x{all:unset;cursor:pointer;margin-left:auto;width:40px;height:40px;margin-right:-10px;margin-top:-10px;display:grid;place-items:center;border-radius:12px;color:var(--muted);font-size:22px;line-height:1;transition:color 150ms ease,background-color 150ms ease}
.x:hover{color:var(--paper);background:rgba(255,255,255,.08)}
.x:focus-visible{outline:2px solid var(--accent)}
h2{all:unset;display:block;font:650 17px/1.3 ui-sans-serif,system-ui;letter-spacing:-.01em;margin:2px 0 6px;outline:none;text-wrap:balance}
p{margin:0 0 8px;font:400 14.5px/1.5 ui-sans-serif,system-ui;color:var(--paper);text-wrap:pretty}
p.why{color:#d9d3ea;font-size:13.5px}
p.cond{font-size:13px;color:var(--ink);background:var(--accent);border-radius:10px;padding:8px 10px}
ul{margin:4px 0 10px;padding:0 0 0 18px;font:400 13.5px/1.5 ui-sans-serif,system-ui;color:#e9e4f4}
li{margin:3px 0}
li::marker{color:var(--accent)}
dl{margin:4px 0 10px;font:400 13.5px/1.45 ui-sans-serif,system-ui}
dt{font-weight:650;color:var(--accent);margin-top:8px}
dd{margin:2px 0 0;color:#e9e4f4}
.src{display:flex;align-items:center;gap:6px;margin:10px 0 0;font:500 11.5px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted)}
.src::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--accent);flex:none}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center}
.btn{all:unset;cursor:pointer;font:600 14px/1 ui-sans-serif,system-ui;padding:13px 14px;border-radius:12px;background:rgba(255,255,255,.08);color:var(--paper);min-height:18px;transition:background-color 150ms ease,transform 120ms var(--ease-out)}
.btn:hover{background:rgba(255,255,255,.14)}
.btn:active{transform:scale(.97)}
.btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.btn.primary{background:var(--accent);color:var(--ink)}
.btn.primary:hover{background:color-mix(in srgb,var(--accent) 88%,white)}
.btn.ghosty{background:none;color:var(--muted);padding-left:8px;padding-right:8px}
.btn.ghosty:hover{color:var(--paper)}
.dots{display:flex;gap:4px;margin-left:auto;align-self:center}
.dot{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.18)}
.dot.on{background:var(--accent)}
.haunt{display:flex;align-items:center;gap:8px;margin-top:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08);font:500 12.5px/1 ui-sans-serif,system-ui;color:var(--muted)}
.seg{display:inline-flex;padding:3px;border-radius:999px;background:rgba(255,255,255,.07);margin-left:auto}
.seg button{all:unset;cursor:pointer;padding:8px 11px;border-radius:999px;font:600 12.5px/1 ui-sans-serif,system-ui;color:var(--muted);transition:background-color 150ms ease,color 150ms ease}
.seg button[aria-pressed="true"]{background:var(--paper);color:var(--ink)}
.seg button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.spot{position:fixed;left:0;top:0;pointer-events:none;border-radius:14px;box-shadow:0 0 0 3px var(--accent),0 0 0 9999px rgba(14,10,28,.32);opacity:0;z-index:-1;transition:opacity 200ms ease}
.spot.on{opacity:1}
.spot.moving{transition:opacity 200ms ease,transform 300ms var(--ease-in-out),width 300ms var(--ease-in-out),height 300ms var(--ease-in-out)}
:host([data-haunt="off"]) .spot.moving{transition:opacity 200ms ease}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@keyframes float{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-6px) rotate(2deg)}}
@keyframes blink{0%,46%,50%,100%{transform:scaleY(1)}48%{transform:scaleY(.1)}}
@keyframes talk{from{transform:scaleY(.6)}to{transform:scaleY(1.15)}}
@keyframes hop{0%{transform:translateY(0)}40%{transform:translateY(-14px) rotate(-6deg)}100%{transform:translateY(0)}}
@keyframes cheer{0%{transform:none}35%{transform:translateY(-8px) scale(1.04,.97)}70%{transform:translateY(0) scale(.98,1.03)}100%{transform:none}}
@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@keyframes peek{0%,100%{transform:none}30%,70%{transform:translateX(-6px) rotate(-10deg)}}
@keyframes rise{from{transform:translateY(24px) scale(.94);opacity:0}to{transform:none;opacity:1}}
@keyframes pop{from{transform:scale(.96) translateY(6px);opacity:0}to{transform:none;opacity:1}}
@keyframes fade-in{from{opacity:0}to{opacity:1}}
@keyframes fade-out{from{opacity:1}to{opacity:0}}
@keyframes zzz{0%{transform:translate(0,0);opacity:0}30%{opacity:1}100%{transform:translate(8px,-14px);opacity:0}}
@media (max-width:480px){.wrap{padding:0 12px 12px}.ghost{width:58px;height:66px}.bubble{width:calc(100vw - 24px)}}
@media (forced-colors:active){.bubble{border:2px solid CanvasText}.spot{box-shadow:none;outline:3px solid Highlight}.seg button[aria-pressed="true"]{outline:2px solid Highlight}}
`;

  class FamiliarGhost extends HTMLElement {
    static get observedAttributes() { return ['manifest']; }

    constructor() {
      super();
      this.manifest = null;
      this.steps = [];
      this.stepIndex = -1;
      this.mode = 'idle'; // idle | tour | offer | menu
      this.errState = new WeakMap();
      this.errCounts = new Map();
      this.offered = new Set();
      this.rewriteCache = new Map();
      this.lastField = null;
      this.lastActivity = Date.now();
      this.root = this.attachShadow({ mode: 'open' });
      this.root.innerHTML = `<style>${SHADOW_CSS}</style>
<div class="spot" part="spotlight"></div>
<div class="wrap">
  <section class="bubble" part="bubble" role="dialog" aria-modal="false" aria-labelledby="fam-title" hidden>
    <div class="head"><span class="name"></span><span class="meta"></span><button class="x" type="button" aria-label="Dismiss the ghost">×</button></div>
    <div class="content"></div>
    <div class="actions"></div>
    <div class="footer"></div>
  </section>
  <button class="ghost" part="ghost" type="button" aria-haspopup="dialog" aria-expanded="false">${GHOST_SVG}<span class="zzz" aria-hidden="true">z z</span><span class="badge" aria-hidden="true" hidden></span></button>
</div>
<div class="sr" role="status" aria-live="polite"></div>`;
      this.$ = (s) => this.root.querySelector(s);
      this.ghostBtn = this.$('.ghost');
      this.bubble = this.$('.bubble');
      this.spot = this.$('.spot');
      this.live = this.$('.sr');
    }

    get appKey() { return 'familiar:' + (this.manifest?.app?.name || location.host).toLowerCase().replace(/\W+/g, '-'); }
    get personaName() { return this.manifest?.persona?.name || 'Wisp'; }
    get muted() { return store.get(this.appKey + ':muted') === '1'; }
    get plainErrors() { return store.get(this.appKey + ':plain') === '1'; }
    /** Haunt tier (haunted-ui): full | calm | off. Viewer choice > reduced motion/contrast > attribute > device. */
    resolveHaunt() {
      const saved = store.get('familiar:haunt');
      const mm = (q) => window.matchMedia?.(q).matches;
      let tier = this.getAttribute('haunt') || 'full';
      if ((navigator.hardwareConcurrency || 8) <= 4 && !this.hasAttribute('haunt')) tier = 'calm';
      if (mm('(prefers-reduced-motion: reduce)') || mm('(prefers-contrast: more)')) tier = 'off';
      if (saved && ['full', 'calm', 'off'].includes(saved)) tier = saved;
      this.haunt = tier;
      this.setAttribute('data-haunt', tier);
      document.documentElement.setAttribute('data-familiar-haunt', tier);
      return tier;
    }

    setHaunt(tier) {
      store.set('familiar:haunt', tier);
      this.resolveHaunt();
      this.say(`Haunt level ${tier}.`);
      this.root.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tier === tier)));
    }

    get idleMs() {
      const q = new URLSearchParams(location.search).get('familiar-idle');
      return 1000 * Number(q || this.getAttribute('idle') || 20);
    }

    async connectedCallback() {
      injectLightCss();
      this.resolveHaunt();
      for (const q of ['(prefers-reduced-motion: reduce)', '(prefers-contrast: more)']) window.matchMedia?.(q).addEventListener?.('change', () => this.resolveHaunt());
      this.ghostBtn.setAttribute('aria-label', 'Ask the ghost guide for help');
      this.ghostBtn.addEventListener('click', () => this.onGhostClick());
      this.$('.x').addEventListener('click', () => this.dismiss());
      this.root.addEventListener('keydown', (e) => this.onKey(e));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !this.bubble.hidden) { this.dismiss(); }
        if (e.altKey && e.shiftKey && (e.key === 'G' || e.key === 'g' || e.code === 'KeyG')) { e.preventDefault(); this.instantNext = true; this.openMenu(true); }
      });
      if (!this.manifest) await this.loadManifest();
      this.start();
    }

    attributeChangedCallback(name, oldV, newV) {
      if (name === 'manifest' && oldV && newV && oldV !== newV) this.loadManifest().then(() => this.start());
    }

    async loadManifest() {
      const src = this.getAttribute('manifest') || '/familiar.manifest.json';
      try {
        const res = await fetch(src, { cache: 'no-cache' });
        this.manifest = await res.json();
      } catch (e) {
        console.warn('[familiar] could not load manifest', src, e);
        this.manifest = { app: { name: document.title }, persona: { name: 'Wisp', quips: DEFAULT_QUIPS }, steps: [], errors: [], glossary: [] };
      }
    }

    /** Full tier only: the ghost's eyes trail the pointer, slightly late, and it peeks now and then. */
    watchPointer() {
      const look = this.$('.g-look');
      let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
      const step = () => {
        x += (tx - x) * 0.12; y += (ty - y) * 0.12;
        look.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
        raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.05 ? requestAnimationFrame(step) : 0;
      };
      document.addEventListener('pointermove', (e) => {
        if (this.haunt !== 'full' || this.lookingAt || e.pointerType === 'touch') return;
        const g = this.ghostBtn.getBoundingClientRect();
        const dx = e.clientX - (g.left + g.width / 2), dy = e.clientY - (g.top + g.height / 2);
        const d = Math.hypot(dx, dy) || 1;
        tx = (dx / d) * Math.min(4.5, d / 60); ty = (dy / d) * Math.min(3.5, d / 60);
        if (!raf) raf = requestAnimationFrame(step);
      }, { passive: true });
      // A rare attention loop: first after 40s, then every 70s, never while the user is busy.
      setInterval(() => {
        if (this.haunt !== 'full' || this.muted || this.mode !== 'idle' || document.hidden) return;
        if (Date.now() - this.lastActivity < 8000) return;
        this.react('peek', 1400);
      }, 70000);
    }

    react(mood, ms = 900) {
      if (this.haunt === 'off' || !this.bubble.hidden) return;
      this.setMood(mood);
      clearTimeout(this.moodTimer);
      this.moodTimer = setTimeout(() => this.setMood(''), ms);
    }

    start() {
      if (this.started) return;
      this.started = true;
      this.watchPointer();
      this.$('.name').textContent = this.personaName;
      this.ghostBtn.setAttribute('aria-label', `Ask ${this.personaName}, the ghost guide, for help`);
      this.steps = this.manifest.steps || [];
      this.observeErrors();
      this.watchIdle();
      if (this.muted) this.ghostBtn.classList.add('napping');
      this.ghostBtn.setAttribute('data-entering', '');
      setTimeout(() => this.ghostBtn.removeAttribute('data-entering'), 800);
      this.dispatchEvent(new CustomEvent('familiar:ready', { bubbles: true, detail: { manifest: this.manifest } }));
      const autostart = this.getAttribute('intro') !== 'off' && !store.get(this.appKey + ':seen') && !this.muted;
      if (autostart) setTimeout(() => { if (this.mode === 'idle') this.intro(); }, 1100);
    }

    // ---------- bubble rendering ----------
    show({ title = '', html = '', meta = '', actions = [], focus = false, mood = 'talk', announce = '', footer = '' }) {
      this.$('.meta').textContent = meta;
      this.$('.footer').innerHTML = footer;
      this.$('.content').innerHTML = (title ? `<h2 id="fam-title" tabindex="-1">${esc(title)}</h2>` : `<h2 id="fam-title" class="sr">${esc(this.personaName)}</h2>`) + html;
      const box = this.$('.actions');
      box.innerHTML = '';
      for (const a of actions) {
        if (a.dots) { const d = document.createElement('div'); d.className = 'dots'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = a.dots.map((on) => `<span class="dot${on ? ' on' : ''}"></span>`).join(''); box.appendChild(d); continue; }
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + (a.kind || '');
        b.textContent = a.label;
        if (a.aria) b.setAttribute('aria-label', a.aria);
        b.addEventListener('click', a.onClick);
        box.appendChild(b);
      }
      const wasHidden = this.bubble.hidden || this.bubble.classList.contains('leave');
      clearTimeout(this.leaveTimer);
      this.bubble.classList.remove('leave', 'enter', 'instant');
      this.bubble.hidden = false;
      const content = this.$('.content');
      content.classList.remove('swap');
      void this.bubble.offsetWidth;
      if (wasHidden) this.bubble.classList.add(this.instantNext ? 'instant' : 'enter');
      else content.classList.add('swap');
      this.instantNext = false;
      this.ghostBtn.setAttribute('aria-expanded', 'true');
      this.setMood(mood);
      clearTimeout(this.moodTimer);
      this.moodTimer = setTimeout(() => this.setMood(''), 1600);
      if (announce) this.say(announce);
      if (focus) {
        const target = typeof focus === 'string' ? this.$(focus) : (box.querySelector('.btn.primary') || this.$('h2'));
        requestAnimationFrame(() => target?.focus({ preventScroll: true }));
      }
    }

    hide() {
      if (!this.bubble.hidden && this.haunt !== 'off') {
        this.bubble.classList.remove('enter', 'instant');
        this.bubble.classList.add('leave');
        clearTimeout(this.leaveTimer);
        this.leaveTimer = setTimeout(() => { this.bubble.hidden = true; this.bubble.classList.remove('leave'); }, 140);
      } else this.bubble.hidden = true;
      this.ghostBtn.setAttribute('aria-expanded', 'false');
      this.mode = 'idle';
      this.clearSpot();
      this.setMood('');
    }

    say(text) { this.live.textContent = ''; setTimeout(() => { this.live.textContent = text; }, 30); }
    setMood(m) { if (m) this.ghostBtn.dataset.mood = m; else delete this.ghostBtn.dataset.mood; }
    setBadge(n) { const b = this.$('.badge'); b.hidden = !n; b.textContent = n || ''; }

    dismiss() {
      const hadFocus = this.root.activeElement != null;
      if (this.mode === 'tour') this.endTour(false);
      this.hide();
      store.set(this.appKey + ':seen', '1');
      if (hadFocus) this.ghostBtn.focus({ preventScroll: true });
    }

    onKey(e) {
      if (this.mode !== 'tour') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
    }

    onGhostClick() {
      this.clickCount = (this.clickCount || 0) + 1;
      clearTimeout(this.clickTimer);
      this.clickTimer = setTimeout(() => (this.clickCount = 0), 900);
      if (this.clickCount >= 4) { this.clickCount = 0; this.setMood('spin'); this.show({ title: 'Wheee.', html: `<p>Okay, I'm dizzy now. Was there something you needed?</p>`, actions: this.menuActions(), mood: 'spin' }); return; }
      if (!this.bubble.hidden) { this.dismiss(); return; }
      this.openMenu(true);
    }

    // ---------- intro and menu ----------
    intro() {
      this.mode = 'offer';
      const p = this.manifest.persona || {};
      const n = this.visibleStepCount();
      const greeting = p.greeting || `Boo! I'm ${this.personaName}. I read this app's specs so you don't have to.`;
      this.show({
        title: greeting,
        html: `${p.tagline ? `<p class="why">${esc(p.tagline)}</p>` : ''}<p>I can walk you through this in ${n} short stop${n === 1 ? '' : 's'}, decode the jargon, and translate the scary error messages.</p>`,
        actions: [
          { label: 'Show me around', kind: 'primary', onClick: () => this.startTour(0) },
          { label: 'I’ll explore alone', onClick: () => { this.dismiss(); this.say(`${this.personaName} will wait in the corner. Press Alt Shift G to call ${this.personaName}.`); } },
        ],
        announce: `${this.personaName}, a ghost guide, offers a tour.`,
      });
    }

    menuActions() {
      const acts = [{ label: `Take the tour`, kind: 'primary', onClick: () => this.startTour(0) }];
      if (this.manifest.glossary?.length) acts.push({ label: 'Decode the jargon', onClick: () => this.showGlossary() });
      acts.push({ label: this.muted ? 'Wake up' : 'Nap', kind: 'ghosty', aria: this.muted ? 'Wake the ghost up and allow tips' : 'Put the ghost to sleep. It stops offering tips.', onClick: () => this.toggleMute() });
      acts.push({ label: this.plainErrors ? 'Funny errors' : 'Plain errors', kind: 'ghosty', aria: this.plainErrors ? 'Turn funny error messages back on' : 'Show the original error messages only', onClick: () => this.togglePlain() });
      return acts;
    }

    openMenu(focus) {
      this.mode = 'menu';
      this.setBadge(0);
      const field = this.contextField();
      const hint = field ? this.fieldHint(field) : null;
      const html = hint
        ? `<p>You're on <strong>${esc(hint.label)}</strong>.</p>${hint.html}`
        : `<p>${esc(this.manifest.app?.name || 'This app')} has ${this.visibleStepCount()} things worth knowing. I can show you, or decode a word that makes no sense.</p>`;
      const tiers = ['full', 'calm', 'off'];
      const haunt = `<div class="haunt"><span id="fam-haunt-l">Haunt</span><div class="seg" role="group" aria-labelledby="fam-haunt-l">${tiers.map((t) => `<button type="button" data-tier="${t}" aria-pressed="${t === this.haunt}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div>`;
      this.show({ title: this.muted ? 'Mmm? I was napping.' : 'Need a hand? I have two.', html, footer: haunt, actions: this.menuActions(), focus, meta: '' });
      this.root.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => this.setHaunt(b.dataset.tier)));
    }

    showGlossary() {
      this.mode = 'menu';
      const g = this.manifest.glossary || [];
      this.show({
        title: 'Words this app assumes you know',
        html: `<dl>${g.map((t) => `<dt>${esc(t.term)}</dt><dd>${esc(t.definition)}</dd>`).join('')}</dl><p class="src">from .kiro/steering</p>`,
        actions: [{ label: 'Got it', kind: 'primary', onClick: () => this.dismiss() }, { label: 'Take the tour', onClick: () => this.startTour(0) }],
        focus: true,
      });
    }

    toggleMute() {
      if (this.muted) { store.del(this.appKey + ':muted'); this.ghostBtn.classList.remove('napping'); this.say(`${this.personaName} is awake.`); this.openMenu(true); }
      else { store.set(this.appKey + ':muted', '1'); this.ghostBtn.classList.add('napping'); this.hide(); this.say(`${this.personaName} is napping and will not offer tips. Select the ghost to wake ${this.personaName}.`); this.ghostBtn.focus(); }
    }

    togglePlain() {
      if (this.plainErrors) store.del(this.appKey + ':plain'); else store.set(this.appKey + ':plain', '1');
      this.refreshErrors(true);
      this.say(this.plainErrors ? 'Error messages are shown as written.' : 'Error messages are rewritten by the ghost.');
      this.openMenu(true);
    }

    // ---------- tour ----------
    visibleStepCount() { return this.steps.filter((s) => this.stepAvailable(s)).length; }
    stepAvailable(s) { if (s.tour === false) return false; const el = this.anchorEl(s); return (el && isVisible(el)) || !!s.condition; }
    anchorEl(s) { try { return s.anchor ? document.querySelector(s.anchor) : null; } catch { return null; } }

    startTour(i = 0) {
      store.set(this.appKey + ':seen', '1');
      this.mode = 'tour';
      this.stepIndex = i - 1;
      this.next(true);
      this.dispatchEvent(new CustomEvent('familiar:tour-start', { bubbles: true }));
    }

    next(focus = true) {
      let i = this.stepIndex + 1;
      while (i < this.steps.length && !this.stepAvailable(this.steps[i])) i++;
      if (i >= this.steps.length) return this.endTour(true);
      this.renderStep(i, focus);
    }

    prev() {
      let i = this.stepIndex - 1;
      while (i >= 0 && !this.stepAvailable(this.steps[i])) i--;
      if (i < 0) return;
      this.renderStep(i, true);
    }

    renderStep(i, focus) {
      this.stepIndex = i;
      const s = this.steps[i];
      const el = this.anchorEl(s);
      const visible = el && isVisible(el);
      const avail = this.steps.map((x, j) => ({ j, ok: this.stepAvailable(x) })).filter((x) => x.ok);
      const pos = avail.findIndex((x) => x.j === i);
      const glossary = this.termsIn(el ? el.textContent : '').slice(0, 1);
      const html = [
        s.body && `<p>${esc(s.body)}</p>`,
        s.why && `<p class="why">${esc(s.why)}</p>`,
        !visible && s.condition && `<p class="cond">${esc(s.condition)}</p>`,
        s.tips?.length && `<ul>${s.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`,
        glossary.length && `<dl>${glossary.map((t) => `<dt>${esc(t.term)}</dt><dd>${esc(t.definition)}</dd>`).join('')}</dl>`,
        `<p class="src">from .kiro/specs/${esc(s.spec)} · requirement ${esc(s.requirement)}</p>`,
      ].filter(Boolean).join('');
      const last = !avail.some((x) => x.j > i);
      this.show({
        title: s.title,
        meta: `${pos + 1} of ${avail.length}`,
        html,
        actions: [
          { label: last ? 'Done' : 'Next', kind: 'primary', onClick: () => this.next(true) },
          ...(pos > 0 ? [{ label: 'Back', onClick: () => this.prev() }] : []),
          { label: 'Skip', kind: 'ghosty', aria: 'Skip the tour', onClick: () => this.endTour(false) },
          { dots: avail.map((x) => x.j === i) },
        ],
        focus: focus ? true : false,
        announce: `Step ${pos + 1} of ${avail.length}: ${s.title}`,
      });
      if (visible) this.spotlight(el); else this.clearSpot();
      this.lookAt(visible ? el : null);
      this.dispatchEvent(new CustomEvent('familiar:step', { bubbles: true, detail: { step: s, index: pos } }));
    }

    endTour(completed) {
      this.clearSpot();
      this.lookAt(null);
      this.dispatchEvent(new CustomEvent('familiar:tour-end', { bubbles: true, detail: { completed } }));
      if (completed) {
        this.mode = 'offer';
        this.show({
          title: 'That’s the whole haunted house.',
          html: `<p>I'll stay in the corner. If you sit on a field for a while or an error keeps coming back, I'll float over with a hint.</p>`,
          actions: [{ label: 'Thanks, ghost', kind: 'primary', onClick: () => this.dismiss() }],
          focus: true, mood: 'wink',
        });
      } else this.hide();
    }

    spotlight(el) {
      this.spotEl = el;
      const behavior = this.haunt === 'off' || reducedMotion() ? 'auto' : 'smooth';
      // Put the stop near the top of the viewport so the bubble (docked bottom corner) never covers it.
      const top = el.getBoundingClientRect().top + window.scrollY - Math.min(96, window.innerHeight * 0.1);
      window.scrollTo({ top: Math.max(0, top), behavior });
      const tick = () => {
        if (!this.spotEl) return;
        const r = this.spotEl.getBoundingClientRect();
        const pad = 8;
        this.spot.style.transform = `translate3d(${Math.round(r.left - pad)}px, ${Math.round(r.top - pad)}px, 0)`;
        this.spot.style.width = Math.round(r.width + pad * 2) + 'px';
        this.spot.style.height = Math.round(r.height + pad * 2) + 'px';
        this.spot.classList.add('on');
        this.spotRaf = requestAnimationFrame(tick);
      };
      cancelAnimationFrame(this.spotRaf);
      // Spatial consistency: glide to the next stop, then track scroll without lag.
      if (this.spot.classList.contains('on')) {
        this.spot.classList.add('moving');
        clearTimeout(this.spotMoveTimer);
        this.spotMoveTimer = setTimeout(() => this.spot.classList.remove('moving'), 320);
      }
      tick();
    }

    clearSpot() { this.spotEl = null; cancelAnimationFrame(this.spotRaf); this.spot.classList.remove('on'); }

    lookAt(el) {
      const eyes = this.$('.g-look');
      this.lookingAt = el || null;
      if (!el) { eyes.style.transform = ''; return; }
      const r = el.getBoundingClientRect();
      const g = this.ghostBtn.getBoundingClientRect();
      const dx = r.left + r.width / 2 - (g.left + g.width / 2);
      const dy = r.top + r.height / 2 - (g.top + g.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      eyes.style.transform = `translate(${(dx / d) * 5}px, ${(dy / d) * 4}px)`;
    }

    // ---------- glossary + field hints ----------
    termsIn(text) {
      const t = String(text || '').toLowerCase();
      return (this.manifest.glossary || []).filter((g) => t.includes(g.term.toLowerCase()));
    }

    labelFor(field) {
      const id = field.id;
      const lab = (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) || field.closest('label');
      const txt = lab?.textContent || field.getAttribute('aria-label') || field.name || 'this field';
      return txt.replace(/\s+/g, ' ').replace(/\*|\(required\)|\(optional\)/gi, '').trim();
    }

    stepFor(field) {
      let best = null;
      for (let i = 0; i < this.steps.length; i++) {
        const el = this.anchorEl(this.steps[i]);
        if (el && el.contains(field)) { if (!best || this.anchorEl(this.steps[best.i]).contains(el)) best = { i, s: this.steps[i] }; }
      }
      return best;
    }

    fieldHint(field) {
      const label = this.labelFor(field);
      const desc = (field.getAttribute('aria-describedby') || '').split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ');
      const terms = this.termsIn(label + ' ' + desc).slice(0, 2);
      const errs = (this.manifest.errors || []).filter((e) => { try { return e.field && field.matches(e.field); } catch { return false; } });
      const step = this.stepFor(field);
      const parts = [];
      for (const t of terms) parts.push(`<dl><dt>${esc(t.term)}</dt><dd>${esc(t.definition)}</dd></dl>`);
      const rules = [...new Set(errs.map((e) => e.fix).filter(Boolean))].slice(0, 3);
      if (rules.length) parts.push(`<p class="why">What this field wants:</p><ul>${rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`);
      if (!parts.length && step?.s.tips?.length) parts.push(`<ul>${step.s.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`);
      if (!parts.length && step?.s.body) parts.push(`<p>${esc(step.s.body)}</p>`);
      return { label, html: parts.join(''), step, has: parts.length > 0 };
    }

    contextField() {
      const a = document.activeElement;
      if (a && a.matches?.('input,select,textarea') && !this.contains(a)) return a;
      return this.lastField && this.lastField.isConnected ? this.lastField : null;
    }

    // ---------- stuck detection ----------
    watchIdle() {
      const bump = () => { this.lastActivity = Date.now(); };
      document.addEventListener('focusin', (e) => {
        const t = e.target;
        if (t?.matches?.('input,select,textarea') && !t.closest('familiar-ghost')) { this.lastField = t; bump(); }
      });
      ['input', 'keydown', 'pointerdown', 'change'].forEach((ev) => document.addEventListener(ev, bump, { passive: true, capture: true }));
      // An unrequested offer gets out of the way as soon as the user starts working on the page.
      document.addEventListener('input', (e) => {
        if (this.mode === 'offer' && !this.contains(e.target) && !this.bubble.hidden) { store.set(this.appKey + ':seen', '1'); this.hide(); }
      }, true);
      setInterval(() => {
        if (this.muted || this.mode !== 'idle' || document.hidden) return;
        const f = this.lastField;
        if (!f || !f.isConnected || document.activeElement !== f) return;
        if (Date.now() - this.lastActivity < this.idleMs) return;
        const key = 'idle:' + (f.id || f.name);
        if (this.offered.has(key)) return;
        const filled = f.type === 'checkbox' || f.type === 'radio' ? f.checked : String(f.value || '').trim().length > 0;
        if (filled && f.checkValidity?.()) return;
        const hint = this.fieldHint(f);
        if (!hint.has) return;
        this.offered.add(key);
        this.offerHint(f, hint, 'idle');
      }, 1000);
    }

    offerHint(field, hint, why, extra = '') {
      this.mode = 'offer';
      const quips = {
        idle: [`You've been staring at “${hint.label}” for a while. So have I.`, `“${hint.label}” giving you the chills?`],
        repeat: [`“${hint.label}” is fighting back. Let me help.`, `Same error twice? That's my job, not yours.`],
      }[why];
      const title = quips[hash(hint.label) % quips.length];
      const actions = [];
      if (hint.step) actions.push({ label: 'Explain this section', kind: 'primary', onClick: () => this.startTour(hint.step.i) });
      actions.push({ label: 'Back to the field', kind: hint.step ? '' : 'primary', onClick: () => { this.hide(); field.focus(); } });
      actions.push({ label: 'Nap', kind: 'ghosty', aria: 'Stop offering tips', onClick: () => this.toggleMute() });
      this.show({ title, html: extra + hint.html, actions, mood: 'alert', announce: `${this.personaName} has a hint about ${hint.label}. Press Alt Shift G to open it.` });
      this.dispatchEvent(new CustomEvent('familiar:stuck', { bubbles: true, detail: { field, reason: why } }));
    }

    // ---------- error rewriting ----------
    errorSelector() { return this.getAttribute('errors') || '[data-familiar-error], .field-error, .error-message, [role="alert"]'; }

    observeErrors() {
      if (this.getAttribute('rewrite') === 'off') return;
      let queued = false;
      const run = () => { queued = false; this.refreshErrors(false); };
      this.mo = new MutationObserver(() => { if (!queued) { queued = true; queueMicrotask(run); } });
      this.mo.observe(document.body, { childList: true, subtree: true, characterData: true });
      run();
    }

    refreshErrors(force) {
      let els;
      try { els = document.querySelectorAll(this.errorSelector()); } catch { return; }
      for (const el of els) {
        if (el.closest('[data-familiar-ignore]') || this.contains(el)) continue;
        const st = this.errState.get(el) || {};
        const text = el.textContent.replace(/\s+/g, ' ').trim();
        if (!text) {
          if (st.original) { this.errState.set(el, {}); if (st.rendered && !st.plain) this.react('cheer', 480); }
          continue;
        }
        if (!force && st.rendered && text === st.rendered) continue;
        const isNew = !force && text !== st.original && !(st.rendered && text === st.rendered);
        const original = force && st.original ? st.original : text;
        const fresh = { original, rendered: null, n: (st.n || 0) + (isNew ? 1 : 0) };
        this.errState.set(el, fresh);
        if (isNew) this.countError(el, original);
        this.renderError(el, fresh);
      }
    }

    fieldForError(el) {
      if (el.dataset.familiarFor) return document.querySelector(el.dataset.familiarFor);
      if (el.id) { const f = document.querySelector(`[aria-describedby~="${CSS.escape(el.id)}"], [aria-errormessage="${CSS.escape(el.id)}"]`); if (f) return f; }
      const wrap = el.closest('.field, .form-group, fieldset, label, [data-field]');
      return wrap?.querySelector('input,select,textarea') || null;
    }

    countError(el, message) {
      const field = this.fieldForError(el);
      const key = field ? field.id || field.name : 'err:' + (el.id || norm(message).slice(0, 40));
      const n = (this.errCounts.get(key) || 0) + 1;
      this.errCounts.set(key, n);
      if (this.muted || n < 2 || this.offered.has('repeat:' + key + ':' + (n >= 4 ? 4 : 2))) return;
      if (n !== 2 && n !== 4) return;
      this.offered.add('repeat:' + key + ':' + n);
      const entry = matchError(this.manifest, message);
      const fix = entry?.fix || entry?.rewrite?.fix || genericFix(message);
      const hint = field ? this.fieldHint(field) : { label: 'this', html: '', step: null, has: true };
      const extra = `<p>${n >= 4 ? `Attempt ${n}. ` : ''}<strong>${esc(fix)}</strong></p>${entry?.cause ? `<p class="why">Why: ${esc(entry.cause)}</p>` : ''}`;
      setTimeout(() => { if (this.mode === 'idle' || this.mode === 'offer') this.offerHint(field || el, hint, 'repeat', extra); }, 350);
    }

    async renderError(el, st) {
      if (this.plainErrors) { this.paint(el, st, null); return; }
      const entry = matchError(this.manifest, st.original);
      let rw = entry?.rewrite || this.rewriteCache.get(norm(st.original));
      if (!rw) {
        const fb = this.localRewrite(st.original, entry);
        this.paint(el, st, fb); // instant, deterministic
        rw = await this.fetchRewrite(st.original);
        if (!rw || this.errState.get(el) !== st) return;
      }
      this.paint(el, st, rw);
    }

    localRewrite(message, entry) {
      const q = this.manifest.persona?.quips?.length ? this.manifest.persona.quips : DEFAULT_QUIPS;
      return { quip: q[hash(norm(message)) % q.length], fix: entry?.fix || genericFix(message), source: 'offline' };
    }

    async fetchRewrite(message) {
      const key = norm(message);
      if (this.rewriteCache.has(key)) return this.rewriteCache.get(key);
      const endpoint = this.getAttribute('endpoint');
      if (!endpoint) return null;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), Number(this.getAttribute('timeout') || 7000));
      try {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message }), signal: ctrl.signal });
        const data = await res.json();
        if (!data?.quip || !data?.fix) return null;
        const rw = { quip: data.quip, fix: data.fix, source: data.source };
        this.rewriteCache.set(key, rw);
        return rw;
      } catch { return null; } finally { clearTimeout(t); }
    }

    paint(el, st, rw) {
      if (!rw) {
        if (st.rendered) { el.textContent = st.original; st.rendered = st.original; }
        return;
      }
      const id = 'fam-o-' + (hash(st.original + Math.random()) % 1e8).toString(36);
      el.innerHTML = `<span class="familiar-rw" data-familiar-rw data-possess data-source="${esc(rw.source || 'manifest')}"><svg class="familiar-rw-glyph" viewBox="0 0 24 26" aria-hidden="true" focusable="false"><path d="M3 12C3 6 7 2 12 2s9 4 9 10v11c-1.4 1.8-2.6 1.8-3.6.2-1-1.6-2.3-1.6-3.2 0-.9 1.6-2.3 1.6-3.2 0-.9-1.6-2.2-1.6-3.2 0C6.6 24.8 4.4 24.8 3 23Z" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="11" r="1.6" fill="currentColor"/><circle cx="15" cy="11" r="1.6" fill="currentColor"/></svg><span class="familiar-rw-quip">${esc(rw.quip)}</span><span class="familiar-rw-fix">${esc(rw.fix)}</span><button type="button" class="familiar-rw-orig" aria-expanded="false" aria-controls="${id}" title="Original message: ${esc(st.original)}">original</button><span class="familiar-rw-original" id="${id}" hidden>Original message: ${esc(st.original)}</span></span>`;
      const btn = el.querySelector('.familiar-rw-orig');
      btn.setAttribute('aria-label', 'Show the original error message');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const box = el.querySelector('.familiar-rw-original');
        const open = box.hidden;
        box.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? 'hide original' : 'original';
        btn.setAttribute('aria-label', open ? 'Hide the original error message' : 'Show the original error message');
        st.rendered = el.textContent.replace(/\s+/g, ' ').trim();
      });
      st.rendered = el.textContent.replace(/\s+/g, ' ').trim();
      el.setAttribute('data-familiar-original', st.original);
      if (!this.bubble.hidden || this.muted) return;
      this.setMood('wink');
      clearTimeout(this.moodTimer);
      this.moodTimer = setTimeout(() => this.setMood(''), 1200);
    }

    // ---------- public API ----------
    async rewrite(message) {
      const entry = matchError(this.manifest, message);
      return entry?.rewrite || (await this.fetchRewrite(message)) || this.localRewrite(message, entry);
    }
    tour(i = 0) { this.startTour(i); }
    tell(title, text) { this.mode = 'offer'; this.show({ title, html: text ? `<p>${esc(text)}</p>` : '', actions: [{ label: 'OK', kind: 'primary', onClick: () => this.dismiss() }], announce: title }); }
  }

  customElements.define('familiar-ghost', FamiliarGhost);

  window.Familiar = {
    version: '0.1.0',
    get el() { return document.querySelector('familiar-ghost'); },
    mount(opts = {}) {
      let el = document.querySelector('familiar-ghost');
      if (!el) {
        el = document.createElement('familiar-ghost');
        for (const [k, v] of Object.entries(opts)) if (typeof v === 'string') el.setAttribute(k, v);
        if (opts.manifestData) el.manifest = opts.manifestData;
        document.body.appendChild(el);
      }
      return el;
    },
    tour(i) { this.el?.tour(i); },
    rewrite(m) { return this.el ? this.el.rewrite(m) : Promise.resolve({ quip: '', fix: genericFix(m) }); },
    tell(t, x) { this.el?.tell(t, x); },
    plain(on) {
      const el = this.el;
      if (!el || Boolean(on) === el.plainErrors) return;
      if (on) store.set(el.appKey + ':plain', '1'); else store.del(el.appKey + ':plain');
      el.refreshErrors(true);
    },
    isPlain() { return Boolean(this.el?.plainErrors); },
    reset() { const el = this.el; if (!el) return; for (const s of [':seen', ':muted', ':plain']) store.del(el.appKey + s); },
  };

  // <script src="familiar.js" data-manifest="/familiar.manifest.json" data-endpoint="/api/familiar"></script>
  const cs = document.currentScript;
  if (cs?.dataset.manifest) {
    const go = () => window.Familiar.mount({ manifest: cs.dataset.manifest, ...(cs.dataset.endpoint ? { endpoint: cs.dataset.endpoint } : {}) });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})();
