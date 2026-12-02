---
inclusion: fileMatch
fileMatchPattern: ["app/**/*.tsx", "components/**", "**/*.css"]
---

# Design system

## The medium

Victorian spirit photography and an engraved anatomical plate. Frankenstein is from 1818 and the doppelganger is a 19th-century fear, so the twin is shown the way the 1860s showed ghosts: an albumen-print cabinet card where a faint second you stands beside the sitter. Its anatomy is a copperplate anatomical plate on cream paper, with numbered callouts and visible stitches between the organs.

Material laws:
- Paper, ink and one blue. The page is albumen paper. The human is sepia ink. The twin is cyanotype blue, the copying process invented in 1842. Blue always means the twin and nothing else.
- Paper grain is the one texture, a static SVG noise behind the content. No glow, no dark mode. Why the earlier screen look was dropped is in Learned taste below.
- Engraving, not illustration: hairline strokes, hatching for tone, numbered leader lines, small-caps plate captions.
- The drafting tool is a plain, quick letterpress page. The haunt never touches it.

Skills, in the order to read them:
- #[[file:.kiro/skills/haunted-ui/SKILL.md]] for the content and haunt layers, the ladder, tiers and screen checks.
- `.kiro/skills/analog-occultism/SKILL.md`, its specimen-card and archival-caption logic applied to photographic plates.
- `.kiro/skills/horror-design/SKILL.md` for palette restraint.
- `.kiro/skills/footage-effects/SKILL.md` for the reveal timing rule only: one hit between 0.2 s and 1.5 s.
- `.kiro/skills/taste-skill/`, `.kiro/skills/unslop-ui/`, `.kiro/skills/unslop-writing/` and `.kiro/skills/web-design-guidelines/` as review passes after UI work.

## Tokens

Defined on `:root` in `app/globals.css`. Components use the variables, never raw hex.

| Token | Value | Use |
|---|---|---|
| `--bg` | `#ece3cf` | albumen paper, the page |
| `--panel` | `#f4eddd` | cabinet cards, the letterpress page |
| `--ink` | `#1f1b16` | body text, the human |
| `--ink-2` | `#4a4237` | secondary text |
| `--dim` | `#6b604f` | captions, plate labels |
| `--line` | `#cbbd9f` | hairlines, card borders |
| `--line-2` | `#b3a483` | engraved rules, focused borders |
| `--spirit` | `#1d4e74` | the twin: its drafts, its double, its answers, the meter |
| `--blood` | `#7d2b1d` | oxblood, only for delete, destructive confirm and REC |

Contrast floor, checked by the `ui-check` hook: `--ink`, `--ink-2`, `--dim`, `--spirit` and `--blood` on `--bg` and on `--panel` at 4.5:1 or more.

Type:
- IM Fell English for display: one headline per screen, period copperplate and letterpress feel.
- IM Fell English SC for plate labels in small caps, for example "I · Memory" (numerals follow the plate, top to bottom; strings in #[[file:lib/labels.ts]]). Write them in sentence case in source.
- Libre Caslon Text for body, drafts, fields and buttons, 16 px and up.
- Monospace only for room codes.

Layout: 390 px first, 16 px gutter, content capped near 720 px, tap targets 44 px or more, visible focus ring in `--spirit`.

## The twin as spirit photography

- The user is the sitter on a cabinet card. The twin is a faint cyanotype double beside them.
- The double's offset and opacity come from the replacement meter (`replacement()` in `lib/replacement.ts`). At dormant it is a ghost far to the side. As the meter climbs it steps closer and grows solid. At replaced it nearly covers the sitter.
- The double is haunt layer: `aria-hidden`, with the meter value and stage also given as text.

## The anatomy plate

"Your twin's anatomy" is an engraved figure with seven numbered callouts, one per organ, each a stitched technology, with cross-stitch seams drawn between them:

| Plate no. | Organ | Technology |
|---|---|---|
| I | Memory (brain) | text-embedding-3-small over your own messages |
| II | Ear | gpt-4o-transcribe-diarize |
| III | Tongue | stylometry and likeness |
| IV | Mouth | gpt-5.4-mini |
| V | Voice box (larynx) | gpt-4o-mini-tts, stock voice |
| VI | Heart | Neon realtime room |
| VII | Gut | chat export parser |

Numerals run top to bottom down the figure, the order of #[[file:lib/organs.ts]].

An organ's callout darkens to `--spirit` while it works.

## Who's real? reveal

The two answers arrive as a double exposure, superimposed and offset, then separate into two cabinet cards over 0.8 s and are fully legible. After the guess, the twin's card turns cyanotype with the plate label "The double" and the human's card stays sepia with "The sitter". Then the fool count and the next action, calm.

## Content layer and haunt layer

Content layer, never haunted: body text, drafts, the incoming message, fields, buttons, likeness numbers, consent and delete copy, error fixes. Nothing is superimposed on it, and nothing moves under it.

Haunt layer: the double on the cabinet card, the anatomy plate's stitches and callouts, the reveal, the twin's typing, the paper grain. Every haunt effect carries state. If removing an effect loses no information, cut it.

## Haunt tiers

Three tiers on `html[data-haunt]`, set by `lib/haunt.ts`, chosen in Settings with `components/HauntToggle.tsx`, stored as `doppel.haunt.v1`:

- `full`: the double moves with the meter, the reveal separates the double exposure, the twin types.
- `calm`: the double is static, transitions are fades.
- `off`: no motion at all. Automatic when `prefers-reduced-motion: reduce` or `prefers-contrast: more`. `calm` is the default when `navigator.hardwareConcurrency <= 4` or WebGL2 is missing.

Every `@keyframes` and `animation` must stop under `@media (prefers-reduced-motion: reduce)` and under `html[data-haunt="off"]`. Durations stay between 0.2 s and 1.5 s. Animate only `transform` and `opacity`. Nothing flashes.

## Escalation ladder, tied to the replacement meter

| Rung | Meter stage | What the user sees |
|---|---|---|
| Normal | dormant, drafting | A clean letterpress drafting tool. Blue appears only on the twin's drafts. The double is far away and faint. |
| Off | suggesting | Tiny wrongness: the header sets your name in the twin's casing, the double has moved a step closer, a caption quotes a phrase from your own messages. |
| Wrong | pre-typing | The twin starts typing before you finish reading. The double is nearly solid. Everything still works. |
| Reveal | winning, Who's real? | The double exposure separates into two cabinet cards, 0.8 s, then "The double" and "The sitter". |
| Useful aftermath | after any reveal or inbox run | The score, the drafts and the likeness numbers on a plain page, with the next action clear. |

Never skip a rung. Never stay at the reveal.

## Screen checks

Every screen passes section 6 of the haunted-ui skill: purpose and next tap clear in 5 seconds, contrast with the haunt at full, 390 px with no horizontal scroll, keyboard and screen reader finish the core flow, calm and off tiers still look designed, empty, loading and error states exist on theme, and the haunt carries meaning.

## Learned taste

Corrections from the people building and judging Doppel. Each is a rule, the reason, and when and how it was said. Follow these over any general guidance above.

- The medium is the costume. Doppel is printed in 19th-century media (spirit photography, an engraved plate, letterpress), never in the default analog-horror look of scanlines, VHS glitch or dark-mode dread. Why: analog horror is the costume every entry wears, and a medium that explains the product (the doppelganger is a 19th-century fear) is the one judges remember.
  <!-- 2026-12-02, lead, art direction change: "the medium is the costume: no CRT scanlines/VHS glitch/dark-mode horror; Doppel is printed in 19th-century media" -->
- Cyanotype blue (`--spirit`) only ever means the twin. Never use it for neutral emphasis, selection, links or focus decoration beyond the focus ring. Why: the accent must carry meaning, or the double stops reading as the double.
  <!-- 2026-12-02, lead: "Cyanotype blue (--spirit) only ever means the twin; never use it for neutral emphasis" -->
- Never print a placeholder identity such as "You" where a name belongs. Names are required, and the fallback is "your friend". Why: a judge saw "Is it really You?" on a friend's screen.
  <!-- 2026-12-02, judge review relayed by the lead: "Is it really You?" -->
- No safe-word, scam or emergency messaging anywhere. Doppel is about voice, identity and friendship. Why: the sibling entry Unmatch owns the scam angle, and the warning made Doppel read as a fraud tool.
  <!-- 2026-12-02, lead: "DROP the safe-word / emergency note entirely everywhere" -->
- In the game the twin commits to concrete answers. Hedges such as "idk", "probably" or "hard one" are a tell. Why: judges won every round by picking the more specific answer.
  <!-- 2026-12-02, judge review relayed by the lead: "judges won every round by picking the more specific answer" -->
- Practice modes (Theo, the Mara demo) never move the winning part of the replacement meter. Only real rooms with real friends do. Why: a judge called the arc unearned when practice inflated it.
  <!-- 2026-12-02, judge review relayed by the lead: the arc felt "unearned" -->
- No effect sits over text you read or type. Paper texture and vignettes go behind content. Why: a vignette dropped the tab labels to 1.9:1 contrast.
  <!-- 2026-12-02, QA relayed by the lead: "the vignette dropped tab labels to 1.9:1" -->
