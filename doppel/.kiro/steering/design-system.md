---
inclusion: fileMatch
fileMatchPattern: ["app/**/*.tsx", "components/**", "**/*.css"]
---

# Design system

Doppel should look like a real, well-funded party game a group of friends would open together. References: Wordle, Gartic Phone, Jackbox, BeReal, Kahoot (links and notes in `design/references.md`). Spooky is seasoning: the see-through double, the clay ghosts, the reveal. Never the reason a screen is hard to use.

## The look

Two rounds of design, chosen by the owner, combined:

- **Round 1, "Double take"** (`design/variants/double-take.html`). Warm off-white paper, white cards, bold black grotesk, blue italic serif accents. Alex's party photo (`public/img/alexdouble.webp`) has a see-through double behind him. When you are fooled in solo play, the double develops in the photo. Clay ghost stickers (`clay-twins`, `clay-fooled`, `clay-found`) mark the twin and the reveal.
- **Round 2, "Voiceprints"** (`design/round2/voiceprints.html`). A guilloche rosette drawn from texting style. `lib/voiceprint.ts` computes ten features and the SVG paths, with no randomness: the same text always draws the same print, and texts written alike draw similar prints. `components/Voiceprint.tsx` draws it, with optional engraved rings and an offset blue copy (`twin` prop) for the double exposure.

Imagery is generated with FLUX.2-pro, pre-rendered and committed as WebP. Never draw people, photos or characters from CSS shapes.

## Tokens

Defined on `:root` in `app/globals.css`. Components use the variables, never raw hex.

| Token | Value | Use |
|---|---|---|
| `--bg` | `#f6f3ee` | warm paper, the page |
| `--bg-2` | `#eee9e1` | neutral bubbles, notices, disabled buttons |
| `--card` | `#ffffff` | cards |
| `--line`, `--line-2` | `#e4ded4`, `#cfc7ba` | borders |
| `--ink` | `#111111` | text, and the human: your bubbles, your print |
| `--ink-2` | `#3d3d3d` | lede text |
| `--dim` | `#5c5c5c` | labels and secondary text, 6.3:1 on `--bg` |
| `--twin` | `#2f5bff` | the twin |
| `--twin-ink`, `--twin-soft` | `#0c2a8a`, `#e9eeff` | twin text on its soft background |
| `--good`, `--warn`, `--danger` | green, amber, red | live dot, warnings, delete only |

## Colour rules

- Blue (`--twin`) is the one accent. In content it always means the twin: its answers, its print, its progress bar segments, and the italic serif word that names it ("You picked *the twin.*"). The primary button and the focus ring also use it. Nothing else does.
- You are black ink. Your answers are black bubbles (`.bubble.me`). The twin's are soft blue (`.bubble.tw`). Unrevealed answers are neutral (`.bubble.nt`).
- `--danger` only for delete and close-room actions.

## Type

- Instrument Sans for everything, bold and tight for headlines (`.display`, `.title`).
- Instrument Serif italic only inside `em` in a headline, for the one word that carries the twist.
- Body 17 px, nothing under 16 px. Labels (`.label`) are 15 px semibold in sentence case.

## Layout

- 390 px first, 18 px gutter, content capped at 720 px (`.page`) or 1120 px (`.page.wide`).
- Desktop uses the width: copy on the left, the product (photo, round card, voiceprint) on the right.
- Tap targets 44 px or more; large buttons 58 px. Visible focus ring.
- First screen: product name, a headline of 8 words or fewer, one line of 20 words or fewer, one primary action, and the product working.

## Motion

- Short and purposeful: `.rise` on new content, typing dots while answers come in, the logo's blue ghost drifting, a picked twin card shivering, the double developing in Alex's photo (a blur veil fades out with one quick camera-flash hit), and the twin's print sliding over the host's on reveal.
- Prefer `transform` and `opacity`. One flash per reveal at most, under 1 s, never repeated.
- Every animation stops under `@media (prefers-reduced-motion: reduce)`. The catch-all in `app/globals.css` covers this; a new animation must not escape it.

## The reveal

After a guess: a headline ("You picked *the twin.*" or "You found the real Alex."), a clay sticker, and one line with the twin's match. In solo play a wrong pick develops Alex's double in the photo. Elsewhere the reveal shows the host's voiceprint with the twin's blue copy over it. Each answer card then shows its author, a small voiceprint, and "Style match" (human) or "Forgery match" (twin) with a percentage from `likeness()`.

## Screen checks

- Purpose and next tap clear in 5 seconds.
- AA contrast at least, readable on a phone in daylight.
- No horizontal scroll at 390 px.
- Empty, loading and error states exist, with real copy.
- No disclaimers, no model names, no Kiro or developer talk on user screens.

Review passes after UI work: `.kiro/skills/taste-skill/`, `.kiro/skills/unslop-ui/`, `.kiro/skills/unslop-writing/`, `.kiro/skills/web-design-guidelines/`.

## Learned taste

Corrections from the people building and judging Doppel. Each is a rule, the reason, and when it was said. Follow these over any general guidance above.

- Product first, spooky second. It must look like a real app people download. Why: the owner found the earlier builds dim, text-heavy and hard to understand.
  <!-- 2026-12-02, owner, design reset: "they look dummy, intimidating and forced, are hard to understand, text-heavy, full of disclaimers" -->
- The game is the whole product. No drafting tool, inbox, anatomy chart or meter. Why: one promise is easier to understand and to share.
  <!-- 2026-12-03, owner: horror party game only, one promise -->
- No consent wall and no disclaimers. Privacy is one plain line where it matters. Why: owner decision in the design reset.
  <!-- 2026-12-02, owner, design reset rule 4 -->
- Blue means the twin. Never use it for neutral emphasis beyond the primary button and focus ring. Why: the accent must carry meaning, or the double stops reading as the double.
  <!-- 2026-12-02, lead: "the accent only ever means the twin; never use it for neutral emphasis" -->
- Never print a placeholder identity such as "You" where a name belongs. The fallback is "your friend". Why: a judge saw "Is it really You?" on a friend's screen.
  <!-- 2026-12-02, judge review relayed by the lead: "Is it really You?" -->
- In the game the twin commits to concrete answers. Hedges such as "idk", "probably" or "hard one" are a tell. Why: judges won every round by picking the more specific answer.
  <!-- 2026-12-02, judge review relayed by the lead; 2026-12-03 offline fallback, spec fallback-concrete-answers -->
- The twin's slot must not run in streaks. Why: players read "the twin is always A" as a bug, and it gives the game away.
  <!-- 2026-12-03, lead, end-to-end pass -->
- No effect sits over text you read or type. Why: a vignette once dropped tab labels to 1.9:1 contrast.
  <!-- 2026-12-02, QA relayed by the lead: "the vignette dropped tab labels to 1.9:1" -->
- No safe-word, scam or emergency messaging anywhere. Why: the sibling entry Unmatch owns the scam angle, and the warning made Doppel read as a fraud tool.
  <!-- 2026-12-02, lead: "DROP the safe-word / emergency note entirely everywhere" -->
