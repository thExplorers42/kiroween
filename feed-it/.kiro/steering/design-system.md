---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.css", "src/**/*.tsx", "src/copy.ts", "index.html", "design/**/*"]
---

# Design system: bright, playful, product first

These rules come from the owner's design review of 2 December 2026 (DESIGN_RESET.md). They replace the
candlelit felt-horror direction in `design.md`, which is kept for history only. The look target is one of
the variants in `design/variants/` once the owner picks it; references are in `design/references.md`.

## The bar
- **It must look like a real, well-funded app a customer would download.** Judge every screen as a paying
  customer: would a normal person enjoy this and keep using it? Spooky is seasoning (a moment, a character,
  a transition), never the reason a screen is hard to use.
  Why: the owner found the live app "dummy-looking, intimidating, forced, text-heavy".
- **Cute first, mischievous second, never dread.** The pet is playful Halloween mischief; peckish is a
  mood, never a punishment, and nibbled photos always come back.
  Why: "horror should be playful Halloween mischief, never off-putting."

## First screen
- Product name, a headline of 8 words or fewer, one supporting line of 20 words or fewer, one primary
  action that goes straight into the experience, and a visual of the product working. Nothing else above
  the fold.
- No "lie to it" or guilt framing up front. Positive tone.

## Copy
- Cut copy by at least half everywhere. If a sentence explains the concept, show it instead.
- **No disclaimers anywhere in the product UI, not even a footer line.** No "demo", "simulated",
  "sample analysis", "Kiroween entry", privacy essays or "not medical" badges.
  Why: owner rule 4, tightened on 2 December 2026.
- Developer and Kiro material lives in the repo docs, never in the customer flow.
- Plain, global names. At most one character name, only if it truly adds charm; the default is no
  name ("your pet"). No invented or forced cultural names.

## Legibility and colour
- Body text 16px or larger. Text and buttons meet WCAG AA contrast. Bright enough to read on a phone in
  daylight. No dark or muddy backgrounds, no brown-on-black, no faded grey body text.
- Buttons look like buttons: tall (52-58px), one saturated primary per screen, a visible pressed state.

## Layout
- Mobile first, and desktop is designed too: use the width (a pet stage or room beside today's log, the
  photo beside the item list). Never a lone phone column in empty space.
- No cheap pixel or CRT fonts.

## Safety (unchanged, still binding)
- Never praise eating less, no calorie budgets, "remaining", red or "over" states, no streaks. Calories
  are neutral facts on item rows. Hide numbers still removes every number.
