---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/**/*.css"]
---

# Design and tone

The app should feel like a good step tracker that happens to be haunted. Quiet, dark, precise. The fear comes from the slow certainty of It, not from gore or jump scares.

## Palette

Define these as CSS custom properties in `src/index.css` and use the tokens, never raw hex values in components.

| Token | Value | Use |
|---|---|---|
| `--bg` | `#09090a` near-black (matches the map background) | page and sheet backgrounds |
| `--surface` | `#141417` | cards, sheets |
| `--line` | `#26262b` | hairlines, chart gridlines |
| `--bone` | `#e8e2d4` bone white | body text (routes on the map use `#d9d2c2`) |
| `--bone-dim` | `#9c978c` | secondary text, labels |
| `--you` | `#f2b544` sodium amber | you: your dot, the record button, your progress |
| `--it` | `#d4322a` arterial red | It: covered trail, Its marker, the heartbeat |
| `--it-glow` | `rgba(255, 59, 47, 0.3)` | pulse halo around Its marker |

Calm mode (`settings.calm`) swaps Its colour for a desaturated violet-grey and lowers contrast of red-adjacent effects:

| Token in calm mode | Value |
|---|---|
| `--it` | `#8a8296` violet-grey |
| `--it-glow` | `rgba(138, 130, 150, 0.25)` |

Apply calm mode with one class or attribute on the root (or the `calm` class on map markers and overlays) and override tokens there. Avoid hard-coding colours per mode inside components; map line colours are the exception and live in `src/lib/mapStyle.ts` / `MapView.tsx` (see `map-style.md`).

Contrast: bone on `--bg` and bone-dim on `--surface` must meet WCAG AA for their text size. Never put red text on near-black for body copy; red is for marks and numbers at large size.

## Type

- **Inter Tight** for all UI text. Weights 400, 500, 600.
- **IBM Plex Mono** for numbers: distances, ETA, BPM, steps, timestamps, the REC overlay. Use `font-variant-numeric: tabular-nums` so counters do not jitter.
- **Instrument Serif italic** only for the occasional line It "says" (a glimpse caption, the caught overlay). At most one such line on screen at a time. Never for buttons, labels or data.
- Load fonts from Google Fonts with `display=swap`. Font files are the one allowed request besides map tiles; see `privacy.md`.

## Copy rules

- Plain and short. One idea per line.
- Sentence case everywhere, including buttons and headings. "Start walk", not "Start Walk".
- No em dashes. Use a full stop, a comma or a colon.
- Numbers with units: `1.8 km`, `3 h 20 min`, `7,000 steps`. Use the formatters in `src/lib/stats.ts` (`fmtDist`, `fmtDuration`, `fmtInt`).
- Say the lead personally where there is room: "It is 1.8 km behind you, on the walk you took last Tuesday." and "It reaches you Thursday evening if you rest."
- Scary but kind. Never shame the user for resting, missing a goal, or being caught. Rest is part of walking.
  - Good: "It caught up while you rested. Walk 1 km to lose it."
  - Good: "A quiet day. It used it."
  - Bad: "You got lazy." "You failed your goal." "Pathetic."
- No exclamation marks in haunting copy. Calm, flat statements are scarier.
- "It" is the follower's name: capitalise it when it starts a sentence or stands alone as the name ("It is 1.8 km behind you"), and use "Its" for the possessive. A later pronoun in the same sentence can be lowercase ("If you rest, it reaches you Thursday evening").
- Every user-facing string about It must have a calm mode variant that is neutral and factual, with no threat in it:
  - Normal: "It is standing where you stopped."
  - Calm: "It caught up with you."
  - Normal: "If you rest, it reaches you Thursday evening."
  - Calm: "If you rest, it catches up Thursday evening."
  - Normal: "Nothing is following you. Yet."
  - Calm: "Nothing is following yet."
- Keep both variants next to each other in the component (for example `calm ? '...' : '...'` inside a helper in `src/lib/copy.ts`) so a reviewer can see they both exist.

## Motion

- Its marker pulses slowly (about 1.2 s period). The heartbeat meter animates at the computed BPM.
- Glimpses fade in over 300 ms, hold, then cut out. No flashing faster than 3 times per second (WCAG 2.3.1).
- Respect `prefers-reduced-motion: reduce`: no pulse animation (show a static halo), no VHS noise animation (show a still frame), no map fly-to (jump instead), heartbeat shows the BPM number without the beating animation.
- Calm mode also disables VHS noise and glimpses entirely.

## Originality

All visuals are original. Do not reuse the 2014 film's title treatment, poster typography, characters, stills or music. No silhouettes of people walking toward camera. It is shown only as a marker, a red line, and found-footage map views.

## Layout

- Mobile first at 390 px. Thumb-reachable primary actions at the bottom. Respect `env(safe-area-inset-*)`.
- Touch targets at least 44 by 44 px.
- The map is full bleed; cards float over it on `--surface` with 12 px radius.
