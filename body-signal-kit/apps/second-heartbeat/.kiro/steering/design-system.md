---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/**/*.css", "src/recorder.ts", "src/paper.ts", "src/strip.ts", "index.html", "design/**"]
---

# Second Heartbeat design system: the chart recorder

This file replaces the old `design.md` (dark UI, glowing traces, Instrument Serif). Those rules are gone. If a file still follows them, this file wins.

## The medium

Second Heartbeat is a bench **chart recorder**, the kind that writes an ECG strip. Your pulse is written in ink by pen 1 on scrolling graph paper. The other heart is written by pen 2 in a second ink. When your pulse comes down to its tempo, pen 2's baseline drifts onto pen 1's and the two traces overlap. The instrument is calm, quiet and tactile: enamel body, a paper window, hard keys, indicator lamps, a speed dial.

The medium carries state. Never add a separate widget for something the medium already shows.

| State | Shown by |
| --- | --- |
| Signal quality | Pen contact. Good: full ink. Fair: light contact, the pen skips (broken, paler line). Poor or searching: the pen lifts, no ink at all, and the stylus is drawn raised with its shadow offset. A lamp on the panel says "Pen down", "Light contact" or "Pen lifted". |
| Sync (gap to the other heart) | The vertical distance between the two pen baselines. 8 bpm or more apart: 14 mm apart. Within 3 bpm: the baselines meet and the traces overlap. Eased over about 1.2 s. |
| Breathing guide | Paper speed. In-breath: the paper feeds fast (1.6x). Out-breath: slow (0.75x). The speed dial needle sits at IN or OUT for the whole phase. The paper ahead of the pen is pre-printed with IN and OUT bands so you can see the next change coming. The big words "Breathe in · 3" sit next to the dial. |
| Phase | Three indicator lamps (Before, Breathe, After) with seconds left, and a stamp printed on the paper when each phase starts. |
| Events | The little printer head stamps annotations on the paper: `BEFORE`, `PACED 6/MIN`, `AFTER`, a BPM value every 10 s, `PEN 2 → 64` when the other heart slows. |
| Result | A torn-off strip, kept as a printed report. |

## Material laws (the renderer must obey these)

1. **The grid is printed on the paper.** Minor lines every 1 mm, bold lines every 5 mm, ECG salmon. Vertical grid lines, ink, stamps and timing marks all move with the paper. Horizontal grid lines do not move. Nothing on the paper is redrawn in a new place after it is written.
2. **Ink is stored in paper coordinates** (millimetres of paper fed), never in time. Faster paper stretches the beats; slower paper packs them. That stretch is the breathing guide, so it must be real.
3. **Ink density follows pen speed.** A fast stroke (the upstroke of a beat) is thinner and paler; a slow stroke is darker. Every stroke has a faint bleed: a wide stroke at about 7 % alpha under the core line.
4. **Pen lift means no ink.** Never interpolate across a lifted gap and never draw a flat line where the signal was poor.
5. **Pen 2 fades out after the paced phase** (opacity to 0 over 2 s), it never jumps.
6. **Paper has a body.** Off-white with faint fibres that scroll with it, a sprocket-hole margin along the bottom edge, roller shadows where it enters and leaves the window, a vertical pen rail at the write head.
7. **Printed text is mono, oxide-red stamp ink, slightly faded**, set in the top margin band of the paper so it never sits on the traces.
8. **The paper only moves while a session runs.** Home shows the recorder idling with pen 2 writing at 64 bpm and pen 1 lifted.

## Tokens (CSS variables in `src/styles.css`; the canvas reads them with `getComputedStyle`)

Colour, day paper (default):

| Token | Value | Use |
| --- | --- | --- |
| `--enamel` / `--enamel-2` | `#e0dacd` / `#d2cbbb` | Instrument body gradient |
| `--enamel-edge` | `#a79f8c` | Key shadows, hairlines on enamel |
| `--bezel` | `#2a2723` | Paper window frame, pen rail |
| `--paper` / `--paper-margin` | `#fbf4ea` / `#efe4d4` | Chart paper, its printed margins |
| `--grid-minor` / `--grid-major` | `rgba(231,161,143,.38)` / `rgba(214,110,90,.55)` | 1 mm and 5 mm lines |
| `--ink-you` | `#1c2541` | Pen 1, blue-black. Your pulse. Also your numbers. |
| `--ink-other` | `#1e6e5f` | Pen 2, viridian. The other heart. Also its numbers. |
| `--stamp` | `#6d2b20` | Printed annotations, oxide red |
| `--lamp` | `#e4572e` | A lit indicator lamp |
| `--key-red` / `--key-red-2` | `#e4683f` / `#c94f2a` | The one primary key per screen |
| `--text` / `--muted` | `#26231f` / `#5a544a` | Copy on enamel (muted is 4.8:1 on enamel) |

Night paper (`prefers-color-scheme: dark`): the same instrument with the room lights down. Enamel `#2b2925`, text `#ece5d8`, muted `#b3aa9b`, paper dimmed to `#ddd3c3` (never pure white at night), inks unchanged. It is a token swap only; no component may branch on it.

Do not add colours for one-off cases. Never violet. Never a glow, neon or `shadow-blur` on ink; ink is matte.

Type:
- `--sans`: IBM Plex Sans Condensed 400/500/600. Headlines, readout numbers, copy. Numbers use `tabular-nums`.
- `--mono`: Martian Mono 400/500. Everything the instrument prints or engraves: plate labels, lamps, keys, stamps on paper, units.
- Self-hosted through `@fontsource`. Never a CDN font (the privacy promise and the CSP).
- Scale: readout numbers 56 px (48 px under 360 px wide); h1 40 px/1.02; say-line ("Breathe in · 3") 34 px; body 17 px/1.45; engraved labels 10-11 px mono, uppercase, letter-spacing .06em. Engraved labels are labels, never sentences.

Spacing: 4 px base. Screen gutter 18 px. The paper window is inset 10 px from the enamel edge. Keys are 52 px tall, 10 px apart. 1 mm of paper is 4 CSS px on screen.

Motion:
- `--ease-out: cubic-bezier(.23,1,.32,1)`. Key press: `translateY(2px)` and the key's drop shadow collapses, 120 ms. Lamps switch instantly (real lamps do not fade).
- The paper feed is the one continuous motion. It runs on a single `requestAnimationFrame` loop in `src/recorder.ts`, DPR capped at 2, paused when the page is hidden.
- Paper speed: base 12.5 mm/s (outside the paced phase), 1.6x during the in-breath, 0.75x during the out-breath, with 0.6 s smoothstep ramps at each change. A plateau, never a sine pulse.
- The About sheet slides up 280 ms with `--ease-out`.
- `prefers-reduced-motion: reduce`: the paper does not scroll smoothly. The strip redraws once a second in a step, the dial needle jumps between IN and OUT, the key press has no movement. Everything that carries meaning stays visible.

## Component rules

- **Panel plate** (top of every screen): mono label left (screen or mode), action right. 44 px tall hit areas.
- **Keys** are the only buttons: enamel keys, one red key per screen at most. Label is a verb and an object in sentence case set in mono uppercase by CSS (`text-transform`), so screen readers get normal words.
- **Readouts**: pen swatch + engraved label ("Pen 1 · you", "Pen 2 · the other"), the number in the pen's ink colour, `bpm` in mono. When `bpm` is null: an em dash in `--muted`, never a guess.
- **Paper window**: a `<canvas>` with `role="img"` and an `aria-label` that states the numbers in words; the numbers are also in the DOM in an `aria-live="polite"` region updated at most once a second.
- **Speed dial**: canvas, `aria-hidden`; the words beside it carry the meaning.
- **Torn strip** (result and history detail): paper with the 1 mm/5 mm grid, a zigzag torn bottom edge (CSS mask), a stamped header with date and mode, the before and after numbers, three short excerpts of ink (before, end of paced with both pens, after) separated by printed phase labels, and a footer line. If an excerpt is missing, print "No clean signal" in stamp ink in its slot; never invent a trace.
- **History rows** are torn-strip stubs: date, `74 → 65 bpm`, "Demo" stamp when demo. Empty history: a blank roll of paper with "No strips yet." printed on it.
- **Error and denied states**: the paper window shows a lifted pen and a printed `NO SIGNAL` stamp; the red key offers the demo.
- Touch targets at least 44 px. Every screen has a way back. Copy follows `../../.kiro/steering/health-copy.md`.

## Look target

Chosen: **V1 "Bench recorder"** from `design/look-targets/index.html` (picker, `?v=1`).
Screenshots: `design/look-targets/v1-bench-390.png`, `design/look-targets/v1-bench-1280.png`.
Not chosen: `v2-penarms-*.png` (vertical feed with swinging pen arms), `v3-thermal-*.png` (two-colour thermal printer on a dark device).

Why V1:
- A horizontal ECG strip on salmon mm paper is the picture everyone already has for "heartbeat". It needs no explanation in the first 15 seconds.
- Left-to-right waveforms are easy to compare. In V2 the pulses ran down the screen and read as a jittery zigzag; the arc distortion of the pen arms looked like noise at phone size, and the headline sat on top of the traces.
- Two inks plus a salmon grid give three clear layers. V3's 1-bit thermal raster made the traces look low-resolution, carried the breath only in LCD text, and its dark device was too close to Night Watch's dark IR look.
- V1 shows the breath twice without small text: the dial needle and the IN/OUT bands printed on the paper ahead of the pen.
- Its result, a torn ECG strip, is an object you would keep.

## Rules learned (learn-taste: each rule comes from a correction while comparing the look targets)

- **Paper speed holds a plateau for each breath phase, with a 0.6 s ramp.** Why: in the first V1 frame the speed was a sine pulse inside each phase, so at "Breathe in · 1" the dial needle had already fallen back toward OUT and contradicted the words. *Source: 390 px screenshot of v1-bench, 2 Dec 2026.*
- **Printed stamps live in the paper's top margin band, never inside the grid area the pens use.** Why: "70 BPM" printed at trace height collided with pen 2's trace in V1 and V3.
- **The pre-printed OUT band must be visible, not just the IN band.** Why: with only IN shaded, the paper ahead looked blank during long out-breaths, and the next change could not be read.
- **Never set a headline or label on top of live ink.** Why: V2's home headline sat over both traces and neither was readable.
- **No 1-bit raster for ink.** Why: V3's dot-matrix traces read as a rendering bug at phone size, not as thermal paper.

Rules learned while verifying the build (same format):

- **Anything printed on the paper keeps day colours at night**: text uses `--on-paper` / `--on-paper-muted`, and a key placed on paper keeps the day key gradient. Why: in night mode the torn strip's text and its "Keep this strip" key went light-on-light and dark-on-dark, because the paper deliberately never goes dark. *Source: result-390-dark.png, first build.*
- **The printer head queues stamps; two stamps never overprint.** `Tape.mark('stamp')` moves a stamp along the paper until the previous one has finished. Why: "PACED 6/MIN" and "PEN 2 → 67" fired on the same frame and printed on top of each other.
- **Plate labels must wrap, never set `nowrap` on the centre name, and long notices go in a hint line, not the plate.** Why: the face-mode beta notice in the plate pushed the page wider than 390 px (sideways scroll), found with a fake camera.
- **Face mode shows a number only on a `good` signal** (requirement 8.2). Why: with a fake camera, face mode printed 100 bpm on a `fair` signal.
