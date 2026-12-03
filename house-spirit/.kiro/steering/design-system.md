---
inclusion: fileMatch
fileMatchPattern: ["app/**/*.css", "app/**/*.tsx", "components/**/*.tsx", "components/**/*.css"]
---

# Design system: lantern night

Read with `elder-ux.md`. Tokens live in `app/globals.css`; never hard-code a colour a token already names.

## The look
- A dark window with one warm light in it. One accent, ember, means "the spirit" or "your next tap". Red means a trick or an alert. Green means done.
- Night tokens: `--night` #15111c, `--night-2`, `--night-3`, `--night-line`, text `--moon` and `--moon-2`.
- Ember tokens: `--ember` #f39c3d, `--ember-2`, `--ember-deep`, `--ember-ink` for text on ember.
- Content sits on warm paper so it reads in daylight: `--paper`, `--paper-2`, `--card`, ink `--ink`, `--ink-2`, `--ink-3`, `--line`.
- States: `--safe` with `--safe-bg` and `--safe-ink`; `--trick` with `--trick-bg` and `--trick-glow`; `--watch` with `--watch-bg`. `--focus` is ember.
- Radii `--r-sm`, `--r`, `--r-lg`. Shadows `--shadow` (paper) and `--shadow-night`. Easing `--ease-out` and `--ease-spring`.
- Fonts: Atkinson Hyperlegible for everything she reads (`--font-body`), Fraunces for display headings (`--font-display`). Both load in `app/layout.tsx` with `next/font`.
- Never colour alone: a verdict always carries a word.

## The lantern
`components/spirit/Lantern.tsx` draws the jack-o'-lantern face in SVG. Moods: `idle`, `listening`, `thinking`, `speaking`, `happy`, `worried`, `fierce`, `asleep`. The mood is set by what is happening (`data-mood`). `level` is the voice level while she talks. `fierce` is for tricksters only and is never aimed at her.

## Haunt tiers
`<html data-haunt>` is `full`, `calm` or `off`.
- `full`: the flame breathes, the body sways, the scare plays.
- `calm`: speaking and thinking motion only, no ambient loops.
- `off`: steady glow, no motion. Reduced motion and more contrast select `off` by default.

Every loop stops under `prefers-reduced-motion: reduce` and in `off`.

## The scare
`components/spirit/NightWindow.tsx`. When a message is a trick, a trickster looms at the window for 1.5 seconds and the lantern flares (under one second). Then both calm and the spirit says what to do. The scare plays in the window scene only and never over a button, the verdict word or the next step. Under `off`, the verdict word and a steady glow carry it.

## Buttons and sheets
- Primary `btn-ember`, one per card. Yes and No are 64px or more. Sheets are bottom sheets (`components/ui/Sheet.tsx`) with a large Close button.
- A press shows within 100ms. Things settle, they do not bounce.

## Copy
Plain and short, from `lib/i18n.ts`. No disclaimers on the front door and no folklore names. Test controls only on `/demo`.

## History
Until early December 2026 the app used a "Paper day" look: a strip of die-cut cards on a cream wall, a papercraft house that crossfaded to dusk, and a kitchen tablet. Before that came a pop-up diorama and a painted night kitchen. The owner replaced them with the lantern night design on her own phone. The old rules are in git history.
