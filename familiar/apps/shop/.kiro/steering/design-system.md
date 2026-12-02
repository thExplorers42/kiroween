---
inclusion: fileMatch
fileMatchPattern: ["public/**/*.css", "public/**/*.html"]
---

# Design system: Tallow & Wick

The shop is a real, calm, slightly plain small-business checkout. The only haunted thing on the page is Wick, the ghost from the Familiar kit. Apply `../../../.kiro/skills/haunted-ui/SKILL.md` layers: nothing in the checkout's content layer is spooky.

- Palette: warm paper `#f6efe4` background, ink `#2a211b`, tallow `#e9d8b8`, ember accent `#c2552d` for primary actions, sage `#5f7a61` for success. Errors use `#a8321e` on `#fbeae4`.
- Type: Fraunces (display, product names, totals) and DM Sans (everything else). Body 16px minimum, 17px on inputs to stop iOS zoom.
- One primary action per step, full width on phones, bottom of the step.
- Product photos are CSS-drawn candles (no stock images): a jar, a label, a flame that respects reduced motion.
- The order summary is always one tap away on phones (collapsible bar at the top) and a sticky column on desktop.
- Tap targets at least 44px. Focus ring: 3px ember with 2px offset.

- Motion in the shop is minimal: step changes crossfade in 200ms (`cubic-bezier(0.23,1,0.32,1)`), buttons press to `scale(0.97)` in 120ms, hover effects only under `@media (hover: hover) and (pointer: fine)`, and nothing moves under `prefers-reduced-motion`.
- Ghost accent for Wick: `--familiar-accent: #f0b26b` on `--familiar-ink: #2a211b`.
- Run `node ../../kit/bin/ui-check.mjs public` after UI changes. A hook does this on save.
