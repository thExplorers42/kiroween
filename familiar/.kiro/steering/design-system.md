---
inclusion: fileMatch
fileMatchPattern: ["kit/src/familiar.js", "site/public/**", "apps/*/public/*.css", "apps/*/public/*.html"]
---

# Design system: the ghost and its host apps

Skills to apply: #[[file:.kiro/skills/haunted-ui/SKILL.md]] for layers, tiers and checks. Use `.kiro/skills/emil-animate/SKILL.md` and `.kiro/skills/emil-choreograph/SKILL.md` for every animation, and `.kiro/skills/web-design-guidelines/SKILL.md` as the review pass.

## Art direction

- **The ghost is the product.** It is the only haunted thing on the page. A soft lavender-white sheet with a wavy hem, big dark eyes with one highlight each, pink cheeks and a small smirk. Mischievous, never menacing.
- **Host apps look like real, slightly dull products** (a council form, a small shop). This makes the ghost stand out. No spooky theming in the host app's content layer.
- **Ghost personality per app comes from `ghost-voice.md`, not from new art.** Edith and Wick share one body; accent colour and words differ.

## Layers (haunted-ui section 1)

- Content layer, never haunted: form fields, labels, the fix line of a rewritten error, buttons in the bubble, all bubble text.
- Haunt layer: the ghost body and its moods, the spotlight, the ghost glyph and quip of a rewritten error, the possession transition.
- Every haunt effect carries state: `talk` = speaking, `alert` = you look stuck, `wink` = I rewrote that error, `cheer` = you fixed it, `napping` = tips are off, eyes = where to look.

## Escalation ladder for a host app

1. **Normal.** A plain, trustworthy form. The ghost waits in the corner.
2. **Off.** Its eyes follow your pointer, a beat late. Errors arrive in italics with a tiny ghost glyph.
3. **Wrong.** The ghost speaks: it offers a tour and floats over when you are stuck.
4. **Reveal.** An error is "possessed": the glyph rises and the quip fades in, under 700ms, once per error.
5. **Useful aftermath.** The literal fix stays in bold. Fixing the field makes the ghost cheer. The confirmation page shows the errors met and the time taken.

## Effects tiers (kit option `haunt="full|calm|off"`, viewer toggle in the ghost menu)

- **full**: float (6px over 3.6s), blink, talking mouth, hop/cheer/peek reactions, eyes trail the pointer, possession shimmer.
- **calm**: no ambient motion and no reactions. The bubble and quips fade in. This is the default when `hardwareConcurrency <= 4`.
- **off**: static. Automatic for `prefers-reduced-motion: reduce` or `prefers-contrast: more`. Bubble opacity fade at 150ms only.
- Nothing flashes. No flicker above 3 Hz.

## Tokens

- Ghost: `--familiar-ink #17131f` bubble, `--familiar-paper #fbf8f1` text, `--familiar-accent` per app (Edith `#f5d77a`, Wick `#f0b26b`, default mint `#8ff0c6`), `--familiar-muted #a79fbd`.
- Motion: `--ease-out cubic-bezier(0.23,1,0.32,1)`, `--ease-in-out cubic-bezier(0.77,0,0.175,1)`. Bubble enter 220ms scale 0.96 + fade, exit 140ms fade. Opened by keyboard: no animation. Tour content swap 160ms fade. Spotlight glides 300ms between stops, then tracks scroll with no lag.
- Type: the host's font for content. Bubble titles 17px/650, body 14.5px, monospace only for the "from .kiro/specs/..." source line.
- Touch targets 44px. The close button is 40px plus padding.

## Checks before finishing UI work

Run `node kit/bin/ui-check.mjs <path>`. It also runs from a hook on save. Then confirm the five-second test: a first-time user can say what the screen is for and what to tap next.
