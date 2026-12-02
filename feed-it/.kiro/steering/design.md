---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.css", "src/components/**/*"]
---

# Design: candlelit and creepy-cute

The costume serves the function: spooky styling must make the tracker easier to read and use, never harder.

## Tokens (`src/styles/tokens.css`)

The live file is the source of truth once it exists: #[[file:src/styles/tokens.css]]

Starting values:

```css
:root {
  --bg: #140c14;          /* near-black plum */
  --bg-raised: #1f1420;
  --bg-sunk: #0d070d;
  --line: #3a2a38;
  --text: #ece2cf;        /* bone */
  --text-muted: #b3a48c;  /* parchment */
  --ember: #e8833a;       /* primary accent, buttons, fuel range fill */
  --ember-glow: #ffb36b;
  --moss: #8fae7a;        /* secondary, healed/content */
  --bruise: #7b5a8c;      /* hunger tint, never alarm */
  --font-display: "Fraunces", "Georgia", serif;
  --font-body: "Inter", system-ui, sans-serif;
  --radius-s: 8px; --radius-m: 14px; --radius-l: 24px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-6: 24px; --space-8: 32px;
  --dur-fast: 140ms; --dur-med: 260ms; --dur-slow: 600ms;
  --ease-out: cubic-bezier(.2,.8,.2,1);
}
```

- No red anywhere in the palette. Totals above the fuel range use the same `--ember` as inside it.
- Text contrast at least 4.5:1 on `--bg` (bone on plum passes; check muted text on raised surfaces).
- Display serif for Morsel's speech, screen titles, and big numbers. Sans for everything functional.

## Layout

- Design at 390 px wide first, then scale up to a centered column (max ~480 px) on desktop.
- 16 px side gutters. No horizontal scroll.
- Primary action (capture / "Feed it") is a bottom-anchored button within thumb reach, respecting `env(safe-area-inset-bottom)`.
- Touch targets at least 44 x 44 px, including item editor steppers and gallery thumbnails.

## Motion

- Use `motion` for Morsel states, the eat animation, bites, and spit-back.
- Respect `prefers-reduced-motion: reduce`: replace flight paths and wobble with short opacity fades (≤ 150 ms). Bite stages still change, without the chomp animation. Use `useReducedMotion()` from `motion/react` and a CSS media query for CSS transitions.
- Eat animation: crops fly in a slight arc, staggered ~120 ms, total under 1.8 s. Never block input for longer than that.
- Idle loops are subtle (breathing scale ≤ 1.03, blink every 4-7 s). No flashing faster than 3 per second.
- Animate transform and opacity only.

## Morsel

- One inline SVG, states via props: `idle | peckish | hungry1 | hungry2 | hungry3 | eating | spitting | content`.
- Balance traits are separate props layered on the base body: `sprouts` (head), `gloss` (coat sheen), `horns`, `belly` (pattern), each 0-2. Traits add detail; the body outline and size never change. See `creature-rules.md`.
- Hungry states read as wistful and mischievous (bigger eyes, drool drop, looking at the gallery), never angry or scary.
- Morsel has `role="img"` and an `aria-label` from `copy.ts` describing its current state.

## Bites (BittenThumb)

- SVG `<mask>` over the thumbnail with 1-3 bite circles along the top-right edge; stage 3 covers the image with a crumbs illustration.
- Bitten thumbnails stay tappable and show why they're bitten and how to heal them.
- Bite marks are `--bg` holes with a faint `--line` tooth edge, not gore.

## Accessibility

- All interactive elements are real `<button>`/`<input>`/`<a>` with visible focus rings (`--ember-glow`, 2 px).
- Bbox overlays on Review have text labels; color is never the only signal.
- Live region announces "Morsel ate N items" after logging.
