---
inclusion: fileMatch
fileMatchPattern: ["src/components/**/*.tsx", "src/index.css", "src/lib/tier.ts", "src/lib/copy.ts"]
---

# Design system

Skills that apply to every UI change: #[[file:.kiro/skills/haunted-ui/SKILL.md]] for the rules, `liminal-space-style` for art direction, `footage-effects` rule 6 for glitch timing, `web-design-guidelines` and `unslop-ui` for review. Copy rules are in `design-tone.md`, map layers in `map-style.md`.

## Art direction: liminal streets

Your own streets, emptied out, under sodium light. Soft wrongness over jump scares. The follower is never seen: only its trace on your routes (the red line), its position (a pulsing point) and what it leaves on camera (an empty frame that logged motion seconds ago). No creature, no face, no pet. The daily dashboard is plain and fast.

## Two layers

| Content layer (never haunted) | Haunt layer |
|---|---|
| Lead number, where-line, ETA, tiles, buttons, forms, settings, errors, privacy copy | Map palette and trails, It marker, heartbeat trace, vignette, glimpse frames, tape frame, caught backdrop, the Instrument Serif line It "says" |
| Inter Tight 16px+ body, IBM Plex Mono for numbers and labels | Noise or scanlines (one texture per screen), sodium filter, glitch in/out |
| WCAG AA: 4.5:1 body, 3:1 large and UI. 44px targets | Must show state: proximity, direction, caught, stalled |

## Tokens (`src/index.css`)

`--bg #08080a`, `--panel #0d0d10`, `--raise #141418`, `--line #222228`, `--bone #ebe5d7` (text), `--bone-2 #bdb6a7`, `--muted #8a8478` (labels), `--you #f2b544` (sodium amber: you, your lead, primary action), `--it #d4322a` / `--it-hot #ff4a3d` (It, and only It), `--ok #8fbf8a`, `--on-you`, `--on-it` (text on filled buttons). Calm and off tiers swap `--it` to violet-grey `#8c85aa` and soften `--you`.

## Escalation ladder (driven by proximity, `proximity()` in Heartbeat.tsx)

1. Normal (ETA over 36 h): plain dashboard, slow heartbeat, neutral map.
2. Off (12 to 36 h): one small wrongness. A faint second heartbeat trails yours by a fraction of a beat.
3. Wrong (under 12 h): the lead card warms red, the map edge darkens red on the side It is coming from, the ETA turns red. Everything still works.
4. Reveal (caught): the caught screen cuts in within 0.9 s, then holds still with one clear action: "Walk 1 km now".
5. Useful aftermath: the walk that shakes it off, and the weekly tape.

## Effects tiers

`full`, `calm`, `off`, chosen in Settings ("Haunt"), stored per device, not in the walk data.
- full: everything, sound allowed (off by default).
- calm: static colour only. No noise animation, no flicker, no shake, no sound, no glimpses. Neutral copy.
- off: calm plus no motion at all. Automatic when `prefers-reduced-motion: reduce`, `prefers-contrast: more`, or `navigator.hardwareConcurrency <= 4`.
Nothing flashes faster than 3 Hz in any tier.

## Checks

`node scripts/ui-check.mjs` runs on every UI save (hook `ui-check-on-save`). It must pass before a UI task is done.
