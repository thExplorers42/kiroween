---
inclusion: fileMatch
fileMatchPattern: "apps/night-watch/**"
---

# Found-footage UI for night watch

The night is an evidence tape someone recovered the next morning. It must read clearly at 3 a.m. on a dim phone, in the morning on a bright one, and on paper in a doctor's office.

## Layout, mobile first

- Design at 390 by 844 px first. One column. No horizontal scroll from 320 px up.
- Tap targets are at least 48 by 48 px. The primary action ("Start listening", "Stop and see the tape", "Print for my doctor") sits in the bottom quarter of the screen.
- Screens: intro, STOP-Bang (optional), setup checklist (plugged in, face down or on the nightstand, wake lock on), viewfinder, evidence tape (morning report), clip sheet, printable summary.

## Viewfinder, while listening

- Background `#0b0c0a`, text `#e8e6d8`, red `#ff3b30` only for the REC dot.
- Top left: `● REC`, blinking with a 1 s period. Top right: `MIC 01` and a 5-bar level meter from the live dB above floor.
- Bottom left: VHS clock `PM 11:42:07` and date `DEC 02 2026`. Bottom right: `SP` and the tape counter `0:42:17`.
- 2 px corner brackets, 24 px long.
- "Dim screen" puts a black layer at 92% opacity over everything except the REC dot and the clock. Tap anywhere to undo. Wake lock stays on.

## Evidence tape, the morning report

- Header in monospace: `EVIDENCE TAPE 01  DEC 02 2026  23:14 to 06:51  MIC 01`.
- Summary row of plain numbers: listening time, snore minutes, snore events, possible breathing pauses, longest pause.
- Timeline: one row per hour, full width, 28 px high. Snore events are thin off-white ticks. Possible pauses are amber `#f2b134` blocks whose width is their duration, labelled with the length. Never use red for body events.
- Tape log under the timeline, monospace, one line per event: `02:47:31  MIC 01  SNORE  1.8 s` and `03:12:05  MIC 01  POSSIBLE PAUSE  21 s`. Each line is a button whose accessible name is plain words: "Possible breathing pause at 3:12 a.m., 21 seconds. Play clip."
- The signposting block and the STOP-Bang result sit on a solid panel with no scanlines.

## Printable summary for a doctor

- Route `#/summary`, laid out for one A4 or US Letter page with `@page { margin: 14mm }`.
- Print styles drop every found-footage effect: white paper, black text, a plain sans face, no scanlines, no monospace except the event table.
- Content: date and listening window, the summary numbers, an hourly bar chart (SVG, grayscale), the possible pauses table with clock time and length (first 20, then "and 7 more"), the STOP-Bang score with attribution if entered, the signposting block, "Questions to ask: Should I have a sleep study?", and "Recorded with Night watch, a wellness tool, not a medical device. Audio clips are on the patient's phone."
- The button "Print for my doctor" calls `window.print()`. No PDF library.

## Effects, with limits

- Allowed: static scanlines (1 px lines every 3 px, 6% opacity), a soft vignette, a 0.5 px chromatic offset on large clock digits only, a tracking glitch on screen change of 180 ms or less, a fast-forward streak while the sample night plays at speed.
- Not allowed: noise or flicker over body text, shaking layouts, blurred text, any effect running while the screen is dimmed.
- Wrap all motion in `@media (prefers-reduced-motion: no-preference)`. With reduced motion the REC dot is steady and screens switch instantly.
- Effects are CSS only. No canvas loop for decoration, to save battery overnight.

## Readability and accessibility

- Body text at least 16 px. Contrast at least 4.5:1 for all text, measured over the scanline layer.
- Monospace (self-hosted VT323 or IBM Plex Mono) only for clock, labels and tape log. Report prose uses a plain sans face.
- Real `<button>` and heading elements. One live region announces "Listening started", "Listening stopped" and "Sample night finished". It never announces each event.
- Color is never the only signal. Pauses carry the words and the length.

## Light mode

- The evidence tape has a light variant under `prefers-color-scheme: light`: paper `#f4f1e8`, ink `#1c1c1a`, amber darkened to `#9a6400` for contrast. The viewfinder stays dark.
