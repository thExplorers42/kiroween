---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.css", "src/**/*.tsx", "src/copy.ts", "index.html", "design/**/*"]
---

# Design system: bright, playful, product first

These rules come from the owner's design review of 2 December 2026 (DESIGN_RESET.md). They replace the
candlelit felt-horror direction in `design.md`, which is kept for history only. The owner's pick (3 December
2026) is Round 2 #5 "Camera line" (`design/r2/b-camera.html`), keeping Round 1 #3 "Room"'s character (the
clothesline, the speech bubble) and Round 1 #2 "Clean"'s calm white panels. Tokens live in
`src/styles/tokens.css`.

## Camera line, as built
- Screen one is the camera viewfinder with one big dark shutter. No onboarding wall. If the camera is
  blocked or missing, the viewfinder says so in one line and offers "Choose a photo" and three borrowable
  plates; it never dead-ends.
- Today's photos hang on a sagging string with wooden pegs, as polaroids with a handwritten time
  (Gochi Hand). Unfed plates carry a "Not fed" tag; bitten ones show the bite.
- Morsel is a clay creature in six poses (`public/morsel/*.webp`: content, open, chewing, hungry,
  sleepy, peckish). Generate new poses only through `scripts/art/` from the character sheet, then cut out
  and review them by eye; never ship a raw generated image as the hero.
- One accent, `--bite` (red-orange), means only a bite, hunger or an unfed plate. The primary action is
  dark ink (`--ink`). Paper grain on a cream "door" background.
- Fonts: Rubik (headings, buttons), Nunito (body), Gochi Hand (polaroid captions only).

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
