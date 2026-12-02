---
inclusion: fileMatch
fileMatchPattern: ["src/components/**/*.tsx", "src/index.css", "src/lib/tier.ts", "src/lib/copy.ts", "src/lib/mapStyle.ts"]
---

# Design system: sodium brutalism

Look target: #[[file:docs/look-target/frames.html]] (screenshot in `docs/look-target/frames.png`). Frame A is Today on a phone, frame B is Caught, frame C is the desktop and map-first layout. Compare every UI change against it.

Skills: `haunted-ui` (guidance on content vs haunt layers, tiers, checks), `liminal-space-style` (empty familiar places, soft wrongness), `footage-effects` rule 6 (glitch only at the cut, 0.2 to 1.5 s), `web-design-guidelines` and `unslop-ui` for review.

## The medium

Brutalism lit by low-pressure sodium lamps. A sodium lamp emits one wavelength, so under it the world has no colour: only amber and black. The app is a raw typographic readout of your lead, on a hard grid, under that light.

Material laws we keep:
1. **One wavelength.** Everything you own is amber: your routes, your numbers, your actions. No second hue for decoration. Greys and whites are not allowed for your things.
2. **The follower is the only thing that is not amber.** It is cold and colourless (`--cold`): an absence, never a figure. Where it has walked, the lamps are out: your old routes go dark, with a faint cold trace.
3. **Light falls off.** Glow is a soft bloom around lit lines and the largest numerals, never on body text. Near It the light dies (a dark halo on the map).
4. **Concrete does not round.** No border radius anywhere. Blocks are separated by 1 px rules, not cards or shadows. Primary actions are full-bleed slabs.
5. **The numbers that matter are enormous.** The lead is set at 120 px or more in condensed black grotesk. Everything else is small, plain and monospaced.

## Tokens (`src/index.css`)

| Token | Value | Use |
|---|---|---|
| `--k` | `#0b0803` | page (sodium black) |
| `--k2` | `#110b04` | sunk panels, inputs |
| `--k3` | `#1a1107` | hover, pressed |
| `--rule` | `#3b2709` | 1 px grid rules |
| `--rule-2` | `#5a3b0e` | input borders, chart axes |
| `--mid` | `#c08a2a` | labels, secondary text (5.9:1 on `--k`) |
| `--sod` | `#ffad2e` | body text, routes, primary slab |
| `--hot` | `#ffd27a` | big numerals, your current position |
| `--cold` | `#c7cdd1` | It, and only It |
| `--cold-dim` | `#7d8488` | Its covered trail, caught secondary |
| `--on-sod` | `#140c02` | text on amber slabs |

Type: Archivo (variable; display at weight 900, width 72 %; body at 400, width 100 %, 16 px), IBM Plex Mono for labels (11 to 13 px, uppercase, tracked 0.12 em) and readouts. Nothing else.

## Map (`src/lib/mapStyle.ts`, `MapView.tsx`)

Sodium monochrome: black ground, streets in dark amber, buildings barely lit, labels in mono amber. Your walks are lit streets (amber line with a soft bloom). Your lead, the stretch It has not reached, is the brightest line (`--hot`). Its covered trail is unlit: a dark line with a thin cold dotted trace. Its marker is a cold hollow ring inside a dark halo. You are a small square of `--hot`.

## Escalation ladder (proximity from `proximity()` in Heartbeat.tsx)

1. Normal (ETA over 36 h): readout calm, heartbeat slow, all lamps lit.
2. Off (12 to 36 h): a faint cold second heartbeat trails yours.
3. Wrong (under 12 h): the map edge on Its side goes dark, the ETA line turns cold, the big numeral loses its glow.
4. Reveal (caught): lamps out. The screen drops to black and cold type ("IT IS WHERE YOU STOPPED"), with one amber slab: "Walk 1 km now". Cut in under 0.9 s.
5. Aftermath: the walk turns the lamps back on; the weekly tape replays the chase.

## Effects tiers

`full`, `calm`, `off` ("Haunt" in Settings, stored per device). Calm keeps the medium and drops motion that flickers, sound and glimpses, and uses neutral copy. Off also stops all animation; it is the default with `prefers-reduced-motion: reduce`, `prefers-contrast: more` or `navigator.hardwareConcurrency <= 4`. Nothing flashes faster than 3 Hz.

## Content layer rules

Body 16 px, labels 11 px minimum and only in mono caps, contrast WCAG AA (4.5:1 text, 3:1 large and UI), touch targets 44 px. `node scripts/ui-check.mjs` checks these on every UI save (hook `ui-check-on-save`).

## Rules learned from corrections

Written with the `learn-taste` method: each rule comes from a correction the team made during the build, with its reason. Two are enforced by `scripts/ui-check.mjs`.

1. **The follower is never a figure.** No silhouette, face, creature or body, not even blurred in a glimpse. It exists as a cold ring, a dark stretch of route, and an empty camera frame that logged motion. *Why (team): "the follower is faceless, never fully seen, defined by the map, distance and time"; a figure also drifts toward a creature, which belongs to another entry (Feed It).*
2. **No colour outside the medium.** Every colour in `src/index.css` and the components is amber, black, or the cold grey of It. No red for danger, no violet for calm. *Why (team): "sodium light kills colour"; the medium must carry state, not decoration.* **Check:** ui-check fails on any saturated hex whose hue is outside amber (20 to 50 degrees).
3. **Concrete does not round.** `border-radius` is 0 everywhere except the circles of Its marker and status dots (`50%`). *Why (team): "no rounded cards, no decoration".* **Check:** ui-check fails on any other `border-radius` value.
4. **Calm changes the intensity, never the medium.** Calm and off tiers keep the palette and layout; they remove glow, flicker, sound and footage. *Why (team, art direction update): one medium per app, executed deeply.*
5. **The daily dashboard stays plain and fast.** Horror lives in the map, the caught screen, glimpses and the tape. Numbers, buttons and forms are never textured or animated. *Why (team): "Scare me, then make it easy."*
