---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/**/*.css", "src/trace.ts"]
---

# Second Heartbeat design system

- Tokens are CSS variables in `src/styles.css`: `--bg #0a0607`, `--text #f1e8e4`, `--you #ff5a4e` (your pulse, warm red), `--ghost #b9d6d2` (the other heart, pale and cold), `--good/--fair/--poor` for signal quality. Do not add new colours for one-off cases.
- Type: Instrument Serif for display lines and numbers, Geist for body, Geist Mono for labels. Fonts are self-hosted through @fontsource; never load from a CDN (the CSP blocks it and it would break the privacy promise).
- Your trace is drawn from `PulseFrame.shape` (0.5-8 Hz band), the phantom from its beat times, both on one canvas in `src/trace.ts` at device pixel ratio, max 2.
- Motion: the breathing ring is the only large animation. Under `prefers-reduced-motion` it changes opacity instead of scale and canvas glow is off.
- Touch targets are at least 44 px. Every screen has a way back. Error states offer the demo.
