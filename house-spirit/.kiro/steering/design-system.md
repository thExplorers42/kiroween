---
inclusion: fileMatch
fileMatchPattern: ["app/**/*.css", "app/**/*.tsx", "components/**/*.tsx", "components/**/*.css"]
---

# Design system: Paper day (final, owner pick of 3 Dec 2026)

Read with `#papercraft` (`references/paper-ui.md`), `#emil-design-eng`, `#unslop-ui` and the `elder-ux.md` steering. Tokens live in `app/globals.css`; never hard-code a colour a token already names. The mockup this is built from is `design/variants/5-paper-day/` (Kiro CLI run 09).

## The look
- **The day is a long strip of card pinned to a cream wall** (`--paper` #eadcbf with the SVG fibre `--fibre-img`, multiplied). Each moment is a die-cut ticket (`.ticket`: `--cut` line with a lit upper-left edge, `--contact` and a warm umber cast shadow), pinned with a brass pin to a thread. Tickets alternate ±0.5° so they read as paper, never more.
- **Doses still to come are blind prints**: flat, dashed edge, no shadow (`.ev.later`). A missed dose is a coral-tinted ticket with a coral "Not taken" stamp. "Now" is a coral flag on the thread.
- **The papercraft house, close up** (the zoomed-in Round 1 "Toy house"), mounted in a photo corner (`.plate`). Daylight when all is well; it crossfades to dusk (lamp lit, the spirit at the door with a lantern) for an alert or at night. That crossfade is the scare: the house going dark, never a jump.
- **The whole day, zoomed out** (Round 1 "Day"): the house small on its hill, and one ribbon for the waking day: voice per hour, a dot per dose, a red line for now.
- **Daylight only.** No dark theme: the owner wants it bright enough to read outdoors. Ink #2a2118 on card #f8efdb is well above AA.
- **Type:** Nunito 600 to 900. Body 16px minimum (17 to 18 on the family side, 22+ on the tablet). Labels are 14px+ uppercase with tracking, never grey on grey.
- **Buttons are tickets too:** ink (`.btn-primary`), card (`.btn`), sage for a yes, coral for stop. They press down 1px 2px; no scale bounce.

## The spirit
- One spirit, no name in the UI ("the house spirit"). A faceless white clay figure (FLUX.2-pro, chroma-keyed, `public/paper/spirit-*.webp`) with its **face drawn in code** (`components/paper/Spirit.tsx`): blinks, talks while speaking, worried brows for a missed dose, closed eyes before waking. Carried over from the painted-kitchen build; the painted plates, spotlights and LCD were dropped.

## The kitchen tablet
- One huge button (124px+, 34px+ label) that always says what it does, and a second (Messages) below. Never more than two primary choices on screen. Every spoken line is also shown in the speech bubble.
- The wake moment: dusk house, "Tap to start" card; on tap the house crossfades to day and the main screen appears with the spirit waving.

## Copy
- Plain and short. "Tablet", never "machine" or "device". No disclaimers, no "demo" labels on the front door, no folklore names. Test controls only behind `?debug=1` (and on `/demo`).

## Motion
- Paper settles, it does not bounce. 100ms presses, 1.1 to 2.4s crossfades for light changes. Every loop (blink, bob, the asking button) stops under `prefers-reduced-motion` and the `off` tier.

## Before this
Until 2 Dec this file asked for a three-room pop-up diorama (three.js) and four folk paper-cut spirits on a radio dial; on 3 Dec a painted night kitchen. The owner rejected both as dim and forced. The old rules are in git history (`ui-history/house-spirit/v4-2026-12-03`).
