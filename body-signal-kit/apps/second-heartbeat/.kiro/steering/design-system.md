---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/**/*.css", "src/pens.ts", "src/chart.ts", "index.html"]
---

# Second Heartbeat design system: two hearts around the chart recorder

Owner's pick (3 Dec 2026): keep the chart-recorder photo with live pen ink as the hero, and bring back the warm, cute feel of Round 1 "Two hearts" and the Round 2 "Moon log" ritual. This file replaces the earlier enamel bench-recorder system (IBM Plex, Martian Mono, night paper, torn strip). Those rules are retired. If a file still follows them, this file wins.

## The picture

- **The hero is a photo with live ink.** `src/assets/plate.webp` is a painted chart recorder on graph paper. Its two pens are painted; the ink they write is code (`src/pens.ts`, `src/Hero.tsx`), drawn on a canvas laid over the photo. Black pen writes **you**, green pen writes **the other heart**. A pen with no reading lifts: no ink, never an interpolated line.
- **The ghost is the host.** A small felt ghost (`src/assets/ghost.webp`) sits on the hero with one speech bubble: "Hi. Breathe with me?", "Let me hear your heart first.", "Same time tomorrow?". One short sentence, warm, never spooky in a scary way.
- **Everything around the photo is soft and friendly:** cream background, white cards with a flat bottom shadow, chunky pressable buttons, big rounded numbers.

## Tokens (`src/styles.css`, `:root`)

| Token | Value | Use |
|---|---|---|
| `--bg` / `--bg-2` | `#fff1e6` / `#fde4d3` | Page cream |
| `--card` / `--card-2` | `#ffffff` / `#fff8f2` | Cards |
| `--ink` / `--muted` | `#2a1810` / `#6b5446` | Text (muted is AA on cream and white) |
| `--line` / `--rule` | `#f1d8c6` / `#f4e4d8` | Card shadows, dividers |
| `--heart` / `--heart-edge` | `#c7361d` / `#8e2212` | The one primary button per screen, the brand dot |
| `--pen-you` | `#231915` | Your ink, your numbers |
| `--pen-other` | `#17705a` | The other heart's ink and numbers, focus ring |
| `--good` / `--fair` / `--wait` | green / amber / muted | Signal chips |

Components never use raw hex; they read tokens (the canvas reads them with `getComputedStyle`). Light only (`color-scheme: light`).

Type, self-hosted from `src/fonts/` (never a CDN; the CSP blocks it anyway):
- `--display`: Bricolage Grotesque 400 to 800. Headlines, big numbers, the breath word ("Breathe out").
- `--sans`: DM Sans 400 to 700. Everything else. Body 17 px, never under 16 px.

## Components

- **Buttons** (`.btn`): 58 px tall (48 px for `.btn--sm`), radius 16 px, a 4 px flat bottom shadow that collapses on press (`translateY(3px)`, 140 ms). `.btn-primary` is red with `--heart-edge` shadow, at most one per screen. `.btn-soft` is white. Text links are underlined `.link`.
- **Cards** (`.card`, `.read`): white, radius about 22 px, flat `--line` bottom shadow, no blur.
- **Readouts** (`.read`): label ("You", "The other heart"), the number in that pen's colour in `--display`, `bpm` small, and a chip under it that says what is happening ("Not reading yet", "Its tempo now"). No reading: a dash, never a guess.
- **Session**: top bar with close, the phase in words ("Reading your pulse", "1:55 left"), breath dots (one per paced breath) and a sound toggle. Under the hero: the breath word with a countdown, a progress bar, one line of guidance, then the two readouts.
- **Result**: headline in plain words ("2 minutes of slow breathing"), one sentence with the numbers, the breath dots filled, the session chart (`src/chart.ts`: your rate with its error band walking down to the other heart's stepped line; gaps shaded and labelled), then the week strip ritual ("1 day this week", "Next time the other heart starts at 58 bpm").
- **Week strip** (`.ritual`, `.week`): seven circles, a heart in each day with a session. This is the return hook.
- Touch targets at least 44 px. Every screen has a way back. Copy follows `../../.kiro/steering/health-copy.md`, with no disclaimers.

## Layout

Mobile first at 390 px with a 20 px gutter, no sideways scroll. At 960 px and up, home, session and result go two-column (copy and controls on one side, the hero on the other) inside a 1312 px frame.

## Motion

- `--ease-out: cubic-bezier(.23,1,.32,1)`. Name the properties; never `transition: all`.
- The ink is the one continuous motion: one `requestAnimationFrame` loop, sleeping while the page is hidden.
- `prefers-reduced-motion: reduce`: the ink redraws once a second, button presses don't move, no CSS animation.
- Ink is matte: no glow, blur or shadow on traces.
