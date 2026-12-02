---
inclusion: fileMatch
fileMatchPattern: ["public/**/*.css", "public/**/*.html"]
---

# Design system: Wick & Co.

The shop is a real, calm, slightly plain small-business checkout. The only haunted thing on the page is Wisp, the ghost from the Familiar kit. Apply `../../../.kiro/skills/haunted-ui/SKILL.md` layers: nothing in the checkout's content layer is spooky.

- Palette (see `public/styles.css` `:root` and `familiar/design/SYSTEM.md`): page `#fdf3e6`, cards `#ffffff`, ink `#1d1430`, secondary text `#5d5470`, pay button orange `#da4014` with a `0 5px 0 #9c2c0b` shadow, black chips `#1d1430`, success `#2f7a06` on `#eaf8df`.
- Type: Bricolage Grotesque (display, product names, totals) and Inter (everything else). Body 16px minimum, 17px on inputs to stop iOS zoom.
- One primary action per step, full width on phones, bottom of the step.
- Product photos are the three candle images in `public/img/candle-*.webp`.
- The order summary is always one tap away on phones (collapsible bar at the top) and a sticky column on desktop.
- Tap targets at least 44px. Focus ring: 3px ember with 2px offset.

- Motion in the shop is minimal: step changes crossfade in 200ms (`cubic-bezier(0.23,1,0.32,1)`), buttons press to `scale(0.97)` in 120ms, hover effects only under `@media (hover: hover) and (pointer: fine)`, and nothing moves under `prefers-reduced-motion`.
- Ghost accent for Wisp: `--familiar-accent: #f0b26b` on `--familiar-ink: #2a211b`.
- Run `node ../../kit/bin/ui-check.mjs public` after UI changes. A hook does this on save.
