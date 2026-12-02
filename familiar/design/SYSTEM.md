# Familiar design system (3 Dec 2026, final pick)

Base: Round 1 #3 **C · Bold** (`picked/familiar--c-bold-landing.jpg`, `picked/familiar--c-bold-app.jpg`).
Borrowed from Round 2 #4 **Cut-out** (`picked/familiar--r2-1-cutout-1440.jpg`, `picked/familiar--r2-app-cutout-390.jpg`):
the photographed paper ghost cut out of its background, peeking from behind the form; the error note that looks
taped on; the phone checkout's clean summary rows.

## Shared rules
- Product first. Spooky is one moment: the paper ghost stepping in when something goes wrong.
- Body text 16px or more, AA contrast, real buttons (filled, 48px tall on phones, radius 14-16px).
- No disclaimers, no "demo", "test mode", "fictional" labels anywhere a customer looks.
- Developer and Kiro material only on the landing page's developer sections, never inside the demo apps.
- One ghost character everywhere: **Wisp**, the paper cut-out (`kit/src/ghost.webp`, bigger cut-outs in
  `site/public/img/`). Never draw the ghost in CSS.
- Motion: springy pop for the ghost (≤ 600ms), 150-250ms ease-out for UI, all off under reduced motion.

## Tokens: the Familiar brand (landing page)
- Page `#f6f2fb` (lavender), card `#ffffff`, border `#e3dcef`
- Ink `#1d1430`, secondary text `#5d5470`
- Purple `#7023b8` (primary), deep purple `#4b1580` (button shadow), green `#2f7a06` text on `#eaf8df`,
  orange `#da4014`, error `#c8331f` on `#fdecea`
- Type: Bricolage Grotesque 800 for display (tight tracking -0.04em), Inter 400/500/600 for UI and body
- Buttons: filled purple, radius 18px, 6px solid shadow below (`0 6px 0 #4b1580`), press = scale .97

## Demo app brands (they must look like real, different products that share the ghost)
- **Rentwise** (the form, kiroween-familiar-form): help with rent and council tax. Calm and trustworthy:
  page `#f4f6f3`, card `#fff`, ink `#16231f`, brand green `#0f6b52`, accent mint `#dff3ea`, error `#c8331f`.
  Bricolage Grotesque 700 headings, Inter body. Rounded cards (20px), clear step progress.
- **Wick & Co.** (the shop, kiroween-familiar-shop): candle shop checkout. Warm: page `#fdf3e6`, card `#fff`,
  ink `#1d1430`, pay button orange `#da4014` with `0 5px 0 #9c2c0b`, chips black `#1d1430`. Product photos
  `apps/shop/public/img/candle-*.webp`.

## The ghost runtime look (`<familiar-ghost>`)
- The corner ghost is the paper cut-out photo with a soft drop shadow, not an SVG.
- The balloon is a paper note taped to the page: off-white `#fffdf8`, 1px warm border, a translucent tape strip
  across the top, tilted -0.6deg, Inter 16px, buttons in normal case.
- A rewritten error keeps the page's own error box. Inside it: the quip (bold), the fix (plain, high contrast),
  a small "original" toggle, and the cut-out ghost peeking over the box's top-right corner.
