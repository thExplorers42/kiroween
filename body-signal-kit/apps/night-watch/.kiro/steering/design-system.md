---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/**/*.css", "index.html"]
---

# Night Watch design system (3 Dec rebuild: "Tape" + "Chart")

Replaces the infrared-everywhere system of 2 Dec. The owner picked Round 2 "Tape" (`design/round2/B-tape.html`) and "Chart" (`design/round2/C-chart.html`) and asked for a calm, modern night app (Sleep Cycle, Rise), no pixel/CRT font, and the footage look only inside playback clips. Before/after: `design/round2/R2-B-*.png`, `R2-C-*.png` vs `design/screens/final-2026-12-03-*.png`.

## Three surfaces, one rule each
- **Night chrome** (every screen): deep navy, soft light text, big friendly type. No texture, no glow on controls.
- **Clip footage** (`Monitor` in `src/components/tape.tsx`): the only infrared look. Grey-green spectrogram, burned-in corner text in Plex Mono, a playhead. Never used for whole-night views.
- **Chart paper** (doctor summary, `src/screens/summary.tsx` + `src/components/chart.tsx`): white paper, black ink, pink graph grid, one blue "technician's pen" for possible breathing pauses. Prints on A4 on one page.

## Tokens (`src/styles.css :root`)
- `--bg #0b1020`, `--raised #131a2e`, `--ctl #1c2540`, `--line #2b3554`, `--text #eef1f8` (16:1), `--muted #aeb7cc` (9:1).
- `--snore #9fadff` snoring only. `--amber #f2c96b` possible breathing pauses only. `--rec #ff5a4f` the recording dot only.
- Paper: `#fff`, ink `#161616`, pen `#1f3fbf`.
- Type: Archivo (UI, variable), Plex Mono (times and numbers, tabular), the italic pen face only for pen notes on paper. Self-hosted in `src/fonts/`.

## Rules
1. Text is 16 px or larger everywhere a person reads it (axis labels in charts may be 12-13 px). Buttons are 48 px tall or more; primary is light on dark.
2. First screen: name, headline of 8 words or fewer, one line, one primary action ("Start tonight's recording"), a secondary text link "See a recorded night", and the product shot (an example morning with its 03:12 clip playing silently). No "sample", "demo" or disclaimers on it.
3. No disclaimers anywhere (owner's decision). Wording says what it helps you notice ("possible breathing pause", "worth showing your doctor"), never that it diagnoses.
4. Desktop uses the width: split hero, two-column morning (clip left and sticky, moments right), sheet plus side panel for the summary.
5. Motion: transform and opacity only, 160-300 ms, `cubic-bezier(0.23, 1, 0.32, 1)`. CSS animations only inside `prefers-reduced-motion: no-preference`; the hero clip and the live level stand still under reduced motion.
6. Every mic state has a path: allowed, will-ask (explained before the prompt), blocked (steps to allow + "see a recorded night"), no microphone (open it on your phone + recorded night).
7. The recording screen: big clock, live level, what it hears, counts, wake-lock status with a plain fallback ("Set Auto-Lock to Never for tonight"), dim, stop with confirm. Leaving the screen keeps recording (a pill leads back); a reload finishes the night from its last checkpoint.

## Checks
`scripts/ui-check.mjs` (hook `ui-laws.json`) enforces: no `transition: all`; CSS animations only inside reduced-motion no-preference; no pixel fonts (VT323); no disclaimer or demo wording in user-facing source; never "apnea" as an event name.
