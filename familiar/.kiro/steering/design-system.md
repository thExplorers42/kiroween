---
inclusion: fileMatch
fileMatchPattern: ["kit/src/familiar.js", "kit/src/paper-art.js", "site/public/**", "design/**", "apps/*/public/*.css", "apps/*/public/*.html"]
---

# Design system: an origami ghost

Look target: `design/look-target.png` (built from `design/look-target.html`, which renders the real art from `kit/src/paper-art.js`). Compare every UI screenshot against it.

Skills: `.kiro/skills/papercraft/` (material laws: SKILL.md section 1; motion: references/motion.md sections 1-3 and 9; paper UI: references/paper-ui.md sections 5-6; SVG and CSS: references/web-2d.md sections 4-6), `.kiro/skills/animate/`, `.kiro/skills/choreograph/`, `.kiro/skills/haunted-ui/` (layers and tiers, as guidance), `.kiro/skills/web-design-guidelines/` (review pass; a kit must be accessible).

## The medium is the costume

The ghost is a **sheet of paper**: a bedsheet ghost folded from one square of matte card. It guides by folding itself into what you need:

| Moment | What the paper does | State it carries |
|---|---|---|
| Waiting | stands on the bottom edge of the viewport like a pop-up standee, turns a few degrees now and then, blinks with paper eyelid flaps | "I'm here, nothing's wrong" |
| Speaking | a cream paper speech balloon unfolds from its bottom crease beside the ghost | "read this" |
| Tour | the ghost folds down out of view and a paper **arrow** with its eyes folds up beside the field, pointing at it; a hand-inked dashed ring is printed around the section | "look here" |
| Error | the ghost **crumples** into a ball, then smooths itself out; the error message gets a small cut-paper ghost glyph, the quip and the bold fix | "something went wrong, here is the fix" |
| Fixed | a small hop on its hinge | "that worked" |
| Napping | folded flat on its side with "z z" printed beside it | "tips are off" |

Host apps look like real, slightly dull products, so the paper ghost is the only crafted object on the page.

## Material laws (papercraft section 1, adapted for a drop-in kit)

1. Flat facets only. Form comes from folds: 8 facets in 3-4 value steps, lit from the upper left; faint ink creases (fold ink at 28 % opacity, 0.8 px).
2. Dead matte. No gloss, no glow, no gradients beyond facet tones. Cream, never white; dark warm ink, never black.
3. The cut edge: a 1.5 px dark-brown line at the silhouette (`--familiar-cut #4a3426`) and a pale lip only on the lit (upper-left) edges. No halo.
4. Fibre: a quiet `feTurbulence` multiply at 6 % inside each piece.
5. Shadows on the host page are coloured by the host, never grey: a tight contact shadow plus a soft cast toward the lower right (`--familiar-shadow`, an RGB triple, default `74 44 34`).
6. Paper moves by rotating about creases: rise with 8-15 % overshoot and a 2-3 cycle quiver, settled by about 1 s (`--paper-up`); fall softer with one small slap (`--paper-down`). Nothing fades in or scales, except the allowed verbs: the crumpled ball and the error glyph **pop** (7 % overshoot, 220 ms) and **shrink away**.
7. Idle is a whisper: at most a 5 degree turn about the vertical crease every few seconds, and blinks. Bold once, subtle always.

## Kit options (look as configuration)

```html
<familiar-ghost paper="#efe7d8" accent="#0d4d4b" shadow="8 54 52" motion="full|calm|off">
```

- `paper` sets `--familiar-sheet`, so the ghost can match the host brand (Rentwise: white on mint; Wick & Co.: off-white `#fffdf8` on warm paper).
- `accent` is the primary button colour in the balloon; `accent-ink` its text colour (must reach 4.5:1).
- `motion`: **full** (every fold, quiver, crumple, blink and turn), **calm** (no idle motion and no crumple; folds become 150 ms cross-fades), **off** (instant; automatic for `prefers-reduced-motion: reduce` or `prefers-contrast: more`). The viewer can change it in the ghost's menu; the choice is remembered per device.

## Balloon and controls (papercraft paper-ui section 6)

- Balloon: page `#f4ecdc`, ink `#3b2a1f`, radius `4px 7px 5px 8px`, cut-edge box-shadow, contact and cast shadows, a folded two-tone tail pointing at the ghost.
- Type: Georgia (the ghost's own voice, distinct from the host's font). Name label in small caps, letter-spacing 0.16 em. Title 18 px/600, body 15 px/1.5.
- Buttons are card: uppercase Georgia 12 px with 0.14 em tracking, a 1 px cut line and an edge that disappears when pressed (`translate(1px, 2px)`). Focus ring: 2 px dashed ink, offset 3 px.
- Contrast: ink on page 11:1; cream on the accent at least 4.5:1.

## Motion budget (emil-animate + papercraft)

| Element | Motion | Duration |
|---|---|---|
| Ghost rise | rotateX 90 to 0 about its base, `--paper-up` | 1000 ms |
| Ghost fall | rotateX 0 to 90, `--paper-down` | 700 ms |
| Arrow rise at a tour stop | rotateX about its base, starts 250 ms after the ghost falls | 900 ms |
| Balloon open | rotateX -60 to 0 about its bottom crease, `--paper-up`; opened by keyboard: instant | 700 ms |
| Balloon close | reverse with `--paper-down` | 450 ms |
| Tour step change | content swaps instantly (high-frequency action), the arrow folds down and up at the new field | |
| Crumple | ghost falls in 250 ms, ball pops in 220 ms, holds 900 ms, ball shrinks away while the ghost rises | 2.2 s total |
| Error glyph | pops once, 220 ms | |

## Checks

`node kit/bin/ui-check.mjs <path>` (also run by a hook on save), then compare a screenshot with `design/look-target.png`: facets visible, cut edge present, shadow coloured, no glow, the fix in bold, "original" one tap away.
