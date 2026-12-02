---
inclusion: fileMatch
fileMatchPattern: ["**/*.css", "app/**/*.tsx", "components/**/*.tsx"]
---

# Design system

Direction: analog occultism meets industrial CRT noir. A near-black lab terminal, one cold phosphor-green accent, monospace archival labels, specimen cards. Scanlines carry structure. They mark the edges of cards, separate rows and show loading. They never sit as a full-screen filter over text.

Design at 390 px wide first. Desktop is the phone layout with more air, capped at 720 px of content.

## Tokens

All tokens live on `:root` in `app/globals.css`. Components use tokens, never raw hex values.

### Color

| Token | Value | Use |
|---|---|---|
| `--bg` | `#07080a` | page |
| `--bg-raised` | `#0d0f12` | cards, specimen plates |
| `--bg-sunk` | `#040506` | inputs, code wells |
| `--line` | `#1c2127` | hairlines, card borders |
| `--line-strong` | `#2a3139` | focused borders, dividers |
| `--ink` | `#d7dde3` | body text |
| `--ink-dim` | `#8a949e` | secondary text, label values |
| `--ink-faint` | `#5a636c` | disabled, captions |
| `--phosphor` | `#7dffb0` | the one accent: likeness, focus, twin whispers, primary button |
| `--phosphor-dim` | `#3c8f63` | accent at rest, meter tracks |
| `--phosphor-glow` | `rgba(125, 255, 176, 0.18)` | text-shadow and focus halo only |
| `--warn` | `#ff6b5a` | delete and destructive confirm only |

- Phosphor is the only hue. Do not add a second accent. Red appears only on destructive actions.
- Body text on `--bg` must meet 4.5:1. `--ink-dim` on `--bg-raised` passes. `--ink-faint` is for non-essential text only.

### Type

- `--font-mono`: "IBM Plex Mono", ui-monospace, monospace. Labels, numbers, the twin's whispers, drafts.
- `--font-body`: "IBM Plex Sans", system-ui, sans-serif. Body copy and buttons.
- Load both with `next/font/google`, subsets latin, display swap.
- Scale: `--fs-label` 11px with `letter-spacing: 0.14em` and `text-transform: uppercase`; `--fs-small` 13px; `--fs-body` 16px; `--fs-lead` 19px; `--fs-title` 28px; `--fs-display` 40px at 390 px, 56px from 720 px.
- Line height 1.5 for body, 1.2 for titles. Numbers use `font-variant-numeric: tabular-nums`.

### Spacing and shape

- 4 px grid: `--s-1` 4px, `--s-2` 8px, `--s-3` 12px, `--s-4` 16px, `--s-5` 24px, `--s-6` 32px, `--s-7` 48px, `--s-8` 64px.
- Page gutter 16px at 390 px, 24px from 720 px.
- `--radius` 2px. Specimen cards are nearly square-cornered. No pill buttons.
- Borders are 1px `--line`. No drop shadows except `--phosphor-glow` on focus.

## Components

- Specimen card (`components/Specimen.tsx`): plate number top left (`SPECIMEN 001`), date top right, a ruled grid of label and value rows, a 1px scanline rule between rows. The anatomy view is a stack of these.
- Likeness meter (`components/LikenessMeter.tsx`): a horizontal bar of 20 phosphor cells, the number in mono next to it, and the organ label under it. It has `role="meter"` with `aria-valuenow`, `aria-valuemin="0"` and `aria-valuemax="100"`.
- Draft card: the draft text in mono, likeness meter, organ label, then Copy and Speak buttons.
- Twin whisper (`.twin-whisper`): mono, `--phosphor`, lowercase, a 1-character blinking block cursor while typing.

## CRT rules

- Scanlines are a `repeating-linear-gradient` of 1px `--line` every 3px, used on card headers, the meter track and loading bars.
- Phosphor text may have `text-shadow: 0 0 8px var(--phosphor-glow)`. Body text never glows.
- Screen curvature, chromatic aberration, noise and flicker are allowed only on the landing hero and the game reveal, and only as a static image or a single short animation.
- Never put an effect layer over input fields or drafts the user has to read.

## Motion

- Default durations: 120 ms for state changes, 240 ms for entering cards, 600 ms max for the reveal. Easing `cubic-bezier(0.2, 0, 0, 1)`.
- The inbox pre-typing animation types 1 character every 28 ms and can be skipped with a tap.
- Under `@media (prefers-reduced-motion: reduce)`: no typing animation (text appears whole), no blink, no flicker, no slide. Fades of 120 ms or less are fine.
- Animate only `opacity` and `transform`.

## Touch and layout

- Every tap target is at least 44 by 44 px, including icon buttons and the delete button.
- Primary actions sit in the bottom third of the screen at 390 px.
- No horizontal scroll at 390 px. Long words in drafts wrap with `overflow-wrap: anywhere`.
- Visible focus: 2px `--phosphor` outline with 2px offset on every interactive element.
- Every screen has an empty state, a loading state and an error state that uses these tokens.
