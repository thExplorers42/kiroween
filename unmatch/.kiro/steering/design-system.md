---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/styles/**", "src/components/**"]
---

# Unmatch design system

The medium is the costume. Unmatch wears two media, and the contrast between them is the design:

1. **Act 1 and 2: a premium dating app (Kindred).** Glossy, warm, trustworthy. It must pass for a real product.
2. **The aftermath: the con artist's evidence wall.** A cork board under a desk lamp, polaroids of you pinned up, ruled
   index cards with your prompts, typed index cards with the con script, red string from each of your details to the
   line it fed, the playbook stages as taped column headers. Tactile, analog, the opposite of Act 1's gloss.

Look target: `docs/look/evidence-wall-target.jpg` (FLUX.2-pro direction frame, chosen 2026-12-02). Compare
screenshots of `src/screens/Backstage.tsx` against it.

Skills in `.kiro/skills/`: haunted-ui (layers, ladder, tiers), emil-gestures (1:1 swipe and wall pan),
emil-choreograph (the string draw-in), footage-effects (glitch only at the cut, 0.2 to 1.5 s), taste-skill and
unslop-ui (review passes), web-design-guidelines (accessibility pass).

## Tokens (src/styles/app.css :root)

Act 1: `--bg #fbf7f2` warm paper, `--ink #1f1a1d`, `--muted #6f6569`, `--accent #e5484d` coral (likes, the match).
Type: Instrument Serif for names and headlines, Figtree for everything else, 16px minimum body.

Escalation drains the palette through `.device[data-wrong='0..5']`: the warm off-white cools toward grey-green and
the coral accent loses saturation. Never change layout or legibility with it.

Evidence wall: cork `#b98d5e` under a warm lamp falloff, card stock `#fbf8f1` with ruled lines `#c9dbe8` and a red
margin line `#e7a4a4`, typed text in Courier Prime / Special Elite, marker labels in Permanent Marker on masking tape
`#efe3c4`, red string `#c0262d`, brass pins. One texture only: the cork.

## Escalation ladder

| Step | Where | What changes |
| --- | --- | --- |
| Normal | First two deck cards | Nothing. A polished app. |
| Off | Cards 3 to 6 | "N in common" climbs, distance shrinks, card 5 flashes your face for one frame. |
| Wrong | Top pick and chat | Your name backwards, your answers verbatim, a face blended toward yours, typing before you type, timestamps before yours, palette drains. Everything still works. |
| Reveal | "Look closer" | The face slides into yours (2.6 s morph), "It's you." Then one glitch cut (under 1.5 s) to the wall. |
| Aftermath | Wall, Clone Report, Check a match | Calm, readable, useful. The wall explains; the report fixes. |

## Rules

- Content layer (buttons, chips, the input, body copy, report text) never glitches, mirrors or blurs. A mirrored
  chat line may flip once on arrival, then settle readable.
- Every screen has one primary action, and it is visible without scrolling on a 390 x 844 phone.
- Effects tiers: Full, Calm, Off. Calm drops flicker, glitch slices and pointer-following eyes. Off is automatic
  with `prefers-reduced-motion: reduce`.
- The wall is also available as a plain list ("Read as a list") for screen readers and small screens.
- Motion: transform and opacity only. Strings draw in once, in playbook order, under 1.2 s total.
