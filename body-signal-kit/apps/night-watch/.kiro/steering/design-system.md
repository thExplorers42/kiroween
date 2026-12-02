---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/**/*.css", "src/footage/**/*.ts", "src/report/**/*", "index.html", "design/**/*.html"]
---

# Night Watch design system: infrared night vision, then a sleep-lab printout

This file replaces the old `found-footage-ui.md`. If any other steering file disagrees about Night Watch UI, this one wins.

## The medium

The night is reviewed the way you review an infrared baby-monitor or a security DVR: grey-green IR footage with a burned-in on-screen display (OSD). We record sound only, so the "footage" is the sound itself: the night's loudness rendered as an IR image. Loud is hot white, quiet is sensor noise. In the morning the medium changes. The camera switches to day mode, and the tape becomes a **sleep-lab printout**: a plain, clinical, black-on-white summary sheet a doctor can read in 30 seconds.

Two media, one rule each:
- **IR footage panels** are the only place with texture, glow and noise.
- **Everything else is crisp chrome**: flat near-black UI on screen, black ink on white paper in the report.

## Material laws: how IR footage actually looks

Follow these; they are what makes it read as IR and not as a "green filter".

1. **Monochrome, grey-green.** IR sensors see luminance only. Tint the luminance with `--ir-*` tokens: shadows lean green (`#26302a`), highlights are almost white with a faint green (`#dfe9db`). Never full-saturation "night-vision green" on the tape screens (that is goggles, not cameras).
2. **Hot white surfaces.** Reflective things (white sheets, eyes) blow out. Loud sound is our reflective surface: it clips to white and blooms. Bloom uses a soft knee (`smoothstep(0.55, 0.85, luma)`), two blur scales about 1 : 4 apart, and a screen blend (footage-effects, glow-bloom `soft-default`). No bloom behind OSD text.
3. **Sensor noise lives in the shadows.** Gain is high in the dark, so noise amplitude scales with `(1 - luma)^2`. Highlights are clean. Noise is per frame, never a static overlay.
4. **Illuminator falloff.** The IR LED ring lights the centre; the edges fall off to black (an elliptical vignette, centre slightly above middle). The illuminator itself shows as a faint deep-red ring of 6 LED dots (`--led`) at the top of the frame: 850 nm LEDs glow dimly red to the eye.
5. **Low frame rate.** Night mode runs at about 12 fps. Animate noise at 12 fps with `setTimeout` + `requestAnimationFrame`, not at 60.
6. **Burned-in OSD.** White VT323 text with a 1 px black shadow, in the four corners: top-left `● REC` or `▶ PLAY`, top-right `MIC 01  IR`, bottom-left date and clock `DEC.02 2026  02:14:07`, bottom-right tape counter `SP 01:41:28`. Events are burned into the timecode as an inverted block (`POSSIBLE PAUSE 27 S`) above the clock while the playhead sits on them.
7. **Day mode switch (the flip).** Real IR cameras switch to day mode with an audible click of the IR-cut filter: the image overexposes to white for a moment, then settles. That is our transition from tape to printout: 240 ms white-out of the footage panel, then the paper sheet rises 16 px into place (220 ms, `cubic-bezier(0.23, 1, 0.32, 1)`). With reduced motion it is an instant cut.

## The medium carries state

| State | What the medium does |
| --- | --- |
| Recording | REC dot steady red with 1 s blink, IR LED ring glows, footage scrolls right to left at 12 fps |
| Quiet room | Footage shows sensor noise only; nothing else moves |
| Breathing or snoring | Hot band rises in the footage; snoring blooms |
| Possible pause | Event burned into the timecode in the OSD and as a marker in the scrub strip (`--osd-amber`) |
| Sample night (demo) | `▶▶ ×60` in place of REC, LED ring off (nothing is being recorded) |
| Dim screen | Footage stops entirely (no canvas work); only clock and REC dot stay, at low brightness |
| Denied or no mic | `NO SIGNAL` card: the footage panel shows flat static, no OSD clock |
| Morning report | Day mode: white paper, black ink, no effects at all |

## Tokens (src/styles.css `:root`)

Chrome
- `--ink-0 #0b0d0c` page, `--ink-1 #121513` raised, `--ink-2 #1a1f1b` controls, `--line #2a312c` hairlines
- `--text #e4e9e2` (15.9:1 on ink-0), `--muted #9ba59c` (7.4:1), `--faint #6c766d` (decorative only, never text under 18 px)
- `--rec #ff3b30` REC dot only. `--led #8a1a12` IR LED ring only.
- `--osd-amber #ecd27a` possible pauses (chrome and scrub markers). Body events are never red.

IR footage
- `--ir-lo #26302a`, `--ir-mid #7f8f81`, `--ir-hi #dfe9db`, frame matte `#050605`

Paper (report)
- `#ffffff` paper, `#000000` ink, `#444444` secondary ink, rules 0.5 px `#999` and 1.5 px `#000`. No other colours, so it photocopies and faxes cleanly.

Type (all self-hosted with @fontsource)
- `--osd: 'VT323'` OSD text inside footage panels and the big clock only.
- `--sans: 'Geist'` all UI and report prose. Body 16 px minimum on screen, 10.5 pt in print.
- `--mono: 'IBM Plex Mono'` timestamps, labels, numbers in tables. Always `font-variant-numeric: tabular-nums` for times and counts.

Spacing and shape
- 4 px grid. Screen gutter 16 px on phones, content max 1120 px.
- Footage frames: radius 6 px, 4:3 on phones, 4:3 in the left column on desktop.
- Buttons: radius 10 px, min height 52 px (tap targets at least 48 x 48). Primary button is light (`--text` fill, `--ink-0` text); secondary is `--ink-2` with a `--line` border.

## Component rules

- **IrPanel** (`src/footage/IrPanel.tsx`, pass in `src/footage/ir.ts`): one canvas, rendered by the software IR pass at a fixed low resolution (320 x 240 for 4:3) and scaled up with smoothing. DPR never matters, so the cost is fixed (about 77k pixels per frame). It is lazy (starts when visible via IntersectionObserver), pauses on `visibilitychange` hidden and when off screen, and renders one static frame under `prefers-reduced-motion: reduce`. A static fallback (CSS gradient + noise PNG-free) shows if canvas 2D is unavailable. The canvas is `aria-hidden`; the panel's meaning is always also in text next to it.
- **OSD** is HTML layered over the canvas, not drawn into it, so it stays crisp and selectable. `aria-hidden` when it duplicates visible text.
- **Scrub strip** under the review footage: the whole night at a glance, markers for possible pauses in `--osd-amber`, a white playhead. It is a real `input[type=range]` (keyboard: arrows step 1 min, PageUp/PageDown jump to the previous or next event).
- **Tape log**: rows of `time / kind / plain description / play button`. Play buttons are 44 px circles with an accessible name like "Play clip, possible breathing pause at 2:14 a.m., 27 seconds".
- **Stats**: 2 x 2 on phones, 4 across from 600 px. Numbers in Geist 24 px tabular, labels in mono 11 px uppercase.
- **Sleep-lab report** (`src/report/`): see the next section.
- No cards inside cards. No gradients on chrome. No glow on buttons. No VT323 outside footage panels and the live clock.

## How a sleep-lab report is laid out (the printout)

Modelled on a polysomnography (PSG) summary sheet:
1. **Header block**, ruled 3 px black underneath: kicker in mono caps (`NIGHT WATCH · OVERNIGHT SOUND RECORDING · SUMMARY`), title "Snoring and possible breathing pauses", page and tape number at right.
2. **Identification grid**: Name and Date of birth left blank for handwriting (we never store them), Night of, Recording start and end, Duration, Recording device = "Phone microphone, analysed on the phone".
3. **Summary table**: snore events, snoring minutes (and % of the recording), possible breathing pauses, pauses per hour recorded (only at 2 h or more, always labelled "not an AHI"), longest silence, STOP-Bang score with band or "not taken".
4. **Snoring by hour**: SVG bar chart, one bar per clock hour, black bars, hour labels, the count of possible pauses printed above each bar.
5. **Possible breathing pauses**: numbered table, clock time, silence length, clip kept on phone yes/no. First 20 rows, then "and N more".
6. **Self-reported signs** as ☒ / ☐ list.
7. **"This is not a sleep study"** box: 1.5 px black border, bold lead-in.
8. **For the clinician / when to talk to a doctor**: the signposting copy from `src/copy.ts`.
9. Footer: STOP-Bang credit, generated date, "Night Watch is a wellness tool, not a medical device."

Print rules: `@page { size: A4; margin: 14mm }` (works on Letter too), only the report prints, black on white, no shadows, `break-inside: avoid` on tables rows and boxes, links print their text only.

## Motion

- Only `transform` and `opacity` animate (emil-animation-performance). Never `transition: all`.
- UI transitions at most 240 ms, ease-out `cubic-bezier(0.23, 1, 0.32, 1)`. Press feedback: `scale(0.97)` on `:active`.
- Under `prefers-reduced-motion: reduce`: no REC blink, no footage animation (one static frame), the flip is a cut.
- No canvas work while dimmed or hidden. Overnight battery matters more than anything else.

## Look target

Chosen: **A. Nursery cam** from `design/look-targets/index.html` (picker; `?v=1&view=tape|print`).
Screens: `design/look-targets/a-nursery-tape-390.png`, `a-nursery-tape-1280.png`, `a-nursery-print-390.png`, `a-nursery-print-1280.png`.
Rejected: `b-dvr-*` (DVR multiview) and `c-scope-*` (night scope).

Why A:
- It is the one people already know at 3 a.m.: a baby-monitor screen. One big footage frame, plain controls under it. Floor's test: you smile and still know what to tap next.
- The OSD burn-in carries events without colour, and the tape log next to it stays plain text for screen readers.
- B (DVR multiview) is dense and atmospheric at 1280 but becomes five postage stamps at 390, and its boxed-form printout reads like a bureaucratic form, not a lab sheet.
- C (night scope) is the most striking frame but it is goggles (saturated green), not an IR camera; the circle wastes a phone's width and the event log fell below the fold. Its hour-row printout is good for a clinician scanning density; we keep that idea as a possible second page, not the main sheet.

## Learned rules (from look-target review; learn-taste format)

- **On phones, footage controls are icon + short word, never two-word labels**; "Prev event" wrapped to two lines at 390 px. Use "◀ Prev", "Play", "Next ▶" with full accessible names.
  Why: wrapped button labels broke the single-row control strip in `a-nursery-tape-390.png`.
- **Stats are 2 x 2 under 600 px.** Four columns at 390 px forced "212 min" onto two lines.
- **The picker or any fixed chrome must never cover the tape log**; leave 96 px bottom padding on scrolling screens with a fixed bar.
- **IR footage is grey-green, not goggle green.** Rejected C partly for this.
- **Printout: pause table and histogram side by side only from 700 px**; on phones they stack, histogram first.
- **Health copy wins over layout.** Required strings from `health-copy.md` live in `src/copy.ts` (`reportSignpost`, `wellness`, `pauseLine`, `stopBang.credit`) and are used verbatim; never paraphrase them in a component.
  Why: the first report build paraphrased the signposting block; the kit rule requires exact wording on every printout.
- **Printout scale is printed.** Histogram bars scale to the busiest hour in 15-minute steps and the scale is written on the chart; a fixed 60-minute scale made a normal night look empty.
- **Never claim a page count.** Heavy nights (60 pauses) run to two pages; the header shows the tape id, not "Page 1 of 1".
- **Short nights get seconds.** Time labels under the scrub strip show seconds when the tape is under 10 minutes; otherwise every label read "01:30".
- **Checks beat sentences.** `scripts/ui-check.mjs` (hook `ui-laws.json`) enforces: no `transition: all`, CSS animations only inside `prefers-reduced-motion: no-preference`, greys only in `src/report/`, no "apnea" event names.

## Built screens (compare to the look target)

`design/screens/final-home-390.png`, `final-home-1280.png`, `final-tape-390.png`, `final-tape-1280.png`, `sample-night-390.png`, `sample-night-1280.png`, `setup-390.png`, `live-recording-390.png`, `live-dimmed-390.png`, `mic-denied-390.png`, `flip-dayswitch-1280.png`, `final-printout-390.png`, `final-printout-1280.png`, `final-printout-print-media.png`, `final-printout-sample-A4.pdf`, `history-390.png`, `screening-390.png`, `about-390.png`, break-ui: `break-*`. Worst-case fixtures: `design/break-ui/fixtures.js`.
