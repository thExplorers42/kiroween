---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.css", "src/**/*.tsx", "src/copy.ts", "index.html", "design/**/*"]
---

# Design system: before midnight (3 December 2026, evening)

The owner tested the bright "Camera line" build and said: no Halloween or scary touch, way too cute,
boring, and no reason to come back. The direction since then is **"Feed it before midnight"**
(Gremlins' after-midnight rule, hungry-ghost offerings, Audrey II's "feed me"). The camera-first logging
flow, the clothesline and the review sheet are kept as they were; the look, the creature, the hungry state
and the return loop changed. Tokens live in `src/styles/tokens.css`.

## What it looks like
- A cellar larder after dark: warm near-black (`--door`), dark oak cards (`--sheet`), parchment text
  (`--ink`). One candle (`--candle`) is the light you act by: primary buttons, the shutter, the craving.
  A soft candle glow sits behind the clothesline and flickers at 12 fps (stepped, like stop motion).
- One accent, `--bite` (ember), still means only a bite, hunger, or a plate Morsel never got.
- Morsel is a stitched felt-and-clay puppet with a pumpkin stem, crooked horns and mismatched amber
  slit-pupil eyes, in six poses (`public/morsel/*.webp`, prompts in `scripts/art/night/`). Hungry is the
  scary pose: eyes glowing, a too-wide grin, one of your photos in its hands.
- Polaroids stay parchment-white so photos read; captions in Gochi Hand. Jar labels and the reveal's
  eyebrow use IM Fell English (period larder labels). Rubik for headings and buttons, Nunito for body.

## The escalation ladder (haunted-ui)
1. Normal: a dark, calm camera and the line.
2. Off: a pill "Hungry at 4:45 PM" after you save a plate for later; in the evening "Midnight in 2h 10m".
3. Wrong: **lights out**. An honesty offence (`hunger.offences`) dims the haunt layer only: the candle
   gutters to ember, the viewfinder vignettes, other polaroids go dim, Morsel's eyes glow. Text, buttons
   and the tab bar keep full contrast.
4. Reveal: it's eating your photos. The hero says which plate, in one line, and the primary button is
   "Feed it yesterday's 7:40 PM plate".
5. Useful aftermath: feeding it heals the bites ("Ptoo"), the lights come back, and the day's jar can seal.

## The return loop
- Every day goes in a jar at midnight (`src/lib/feast.ts`). All plates fed: a wax seal. A plate still
  waiting: the lid sits ajar and two eyes glint inside. An empty day is a clean, empty jar, nothing else.
- The first open after midnight shows the morning-after reveal once: the jar sealing, one line about what
  Morsel tasted (balance, never amount), and tonight's craving (something green, some protein, something
  with fibre, a food it hasn't tasted lately). Feeding the craving gets a star on the jar and one toast.
- The Cellar tab is four shelves of jars, one per day. No counts of consecutive days, no scores, no
  comparisons between days. The brine level is the same in every non-empty jar; its colour follows the
  day's strongest balance axis.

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
- Body text 16px or larger. Text and buttons meet WCAG AA contrast on the dark cellar (parchment on
  oak, candle buttons with dark text). No faded grey body text; the darkness belongs to the haunt layer.
- Buttons look like buttons: tall (52-58px), one saturated primary per screen, a visible pressed state.

## Layout
- Mobile first, and desktop is designed too: use the width (a pet stage or room beside today's log, the
  photo beside the item list). Never a lone phone column in empty space.
- No cheap pixel or CRT fonts.

## Safety (unchanged, still binding)
- Never praise eating less, no calorie budgets, "remaining", red or "over" states, no streaks. Calories
  are neutral facts on item rows. Hide numbers still removes every number.
