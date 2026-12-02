---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/**/*.css"]
---

# Found-footage UI

The kit-wide version of these rules is #[[file:../../.kiro/steering/found-footage-ui.md]]. In this folder:
- VT323 only for on-screen-display text (clock, REC, tags, big numbers). Body text is Geist, labels IBM Plex Mono. All self-hosted.
- Colours: `--red` only for possible pauses and REC, `--amber` for snoring, `--cyan` for breathing and the loudness trace.
- Scanlines and the rolling tracking band are pseudo-elements on `body`, pointer-events none, off under reduced motion, and hidden on the doctor summary (`body:has(.paper-wrap)`).
- The doctor summary is paper: black on white, A4 print CSS, no VHS styling.
