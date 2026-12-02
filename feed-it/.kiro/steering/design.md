---
inclusion: manual
---

> **Superseded on 2 December 2026 by `design-system.md`.** The owner rejected this dim felt-horror
> direction. Kept for history; do not build to it.

# Design: candlelit and creepy-cute

The costume serves the function: spooky styling must make the tracker easier to read and use, never harder.

## Tokens (`src/styles/tokens.css`)

The live file is the source of truth: #[[file:src/styles/tokens.css]]

How the tokens are used:

- Surfaces: `--bg` (page), `--bg-2`, `--surface` (cards), `--surface-2`, `--surface-3`. Dark only (`color-scheme: dark`).
- Text: `--ink` (primary), `--ink-dim`, `--ink-faint`, `--bone` (headings and bone-coloured details). Lines: `--line`, `--line-strong`.
- `--ember`, `--ember-deep`, `--ember-glow`: primary accent (buttons, fuel bar fill, focus ring). Totals below, inside and above the daily target all use the same fill.
- `--leaf` (veg, healed), `--grain`, `--sky`, `--plum` (Morsel's body), `--rose` (a muted pink, not red). `--rose` marks things that need a look: error text, `.danger` links, the unlogged-photo outline, the offline source chip, the low-confidence chip and the tab badge. It is never used for a total.
- Radii: `--radius` 20px (cards), `--radius-sm` 12px. Spacing: `--pad` 16px gutter, `--tabbar-h` 72px.
- Fonts: `--font-display` Fraunces (titles, Morsel's lines), `--font-body` Manrope (everything functional), both loaded from Google Fonts in `index.html`.
- Easing: `--ease-out`, `--ease-spring`. There are no duration tokens.

Rules:

- No red anywhere in the palette. Totals above the daily target use the same fill as inside it.
- Text contrast at least 4.5:1 on `--bg` and on card surfaces; check `--ink-faint` before using it for anything essential.

## Layout

- Phone first, a centred column of at most 480 px on larger screens. `--pad` side gutters. No horizontal scroll.
- Navigation is a bottom tab bar (Morsel, Larder, History, Settings) with a centre "Feed" button, respecting `env(safe-area-inset-bottom)`. Review and the Feed sheet open over it.
- Buttons and rows aim for at least 44 px (`min-height` 44-48 px on `.btn`, rows and chips; a few secondary controls are 40 px, which is a known shortfall).
- Focus: `:focus-visible` draws a 2 px `--ember` outline with 2 px offset.

## Motion

- `motion` drives the eat animation only. Bites, spit-back, blinking and chewing are CSS keyframes and a small timer in `Morsel.tsx`.
- Reduced motion comes from `settings.reducedMotion` or the system preference. App.tsx toggles `html.reduce-motion`, and `EatAnimation` receives `reduced`: it shortens the stagger and replaces the arc with a straight 0.3 s fade-and-move to the mouth. `app.css` also has a `@media (prefers-reduced-motion: reduce)` block.
- Eat animation: the plate drops in, then each item (at most 8) arcs into the mouth, 0.55 s apart (0.15 s reduced).
- Morsel's blink runs every 2.4-5.6 s. Animate transform and opacity only.

## Morsel

- One inline SVG with `role="img"` and `aria-label` (`label` prop, default `Morsel, <mood>`).
- States are the `Mood` union: `content`, `full`, `peckish`, `hungry`, `ravenous`, `sleepy`, plus the `chewing` and `mouthOpen` props. There are no `hungry1-3`, `eating` or `spitting` states in the component: the hunger level maps to `hungry` (level 1) or `ravenous` (2+), and the heal moment is a `.spitting` class on the Today hero for 1.4 s.
- Balance traits come from the `balance` prop: sprouts (0-3, from the veg axis), horns (grow with protein), coat sheen (fibre), belly spots (one per core group present, up to six). Traits add detail to a fixed body path. See `creature-rules.md`.
- Hungry reads as wistful and mischievous (smaller pupils, eyes turn toward the Larder), never angry.

## Bites (BittenThumb)

- SVG `<mask>` over the thumbnail. Stage 1 cuts one bite, stage 2 two, stage 3 four, each a main circle with tooth scallops on a random edge seeded from the photo id.
- Stage 3 dims the photo to 18% opacity, adds crumbs and an "Eaten" label with the hint "Log the missing meal to get it back".
- Bitten thumbnails stay tappable (they open Review) and have an accessible label with the stage.
- Bite holes show the page background with a faint dark-red tooth edge (`rgba(120,40,30,.55)`), not gore.

## Accessibility

- Interactive elements are real `<button>`, `<input>`, `<a>`.
- Item boxes are not drawn over the Review photo. Each item shows a circular crop of its bbox beside its name, and confidence is a word ("Sure", "Fairly sure", "Guessing", "Placeholder") plus a small bar, so colour is never the only signal.
- The toast ("Morsel spat your photos back out.") and the Review hint use `role="status"`. The Today hero is `aria-live="polite"`. The eat animation layer is `aria-hidden`; there is no "Morsel ate N items" announcement yet.
