---
inclusion: fileMatch
fileMatchPattern: ["app/**/*.css", "app/**/*.tsx", "components/**/*.tsx", "components/**/*.css"]
---

# Design system: one world, two looks

Read with `#haunted-ui`, `#papercraft` (its `references/paper-ui.md`), `#emil-apple-design`, `#folk-horror-style` (skills in `.kiro/skills/`) and the `elder-ux.md` steering. Tokens live in `app/globals.css`; never hard-code a colour a token already names.

## The medium: a pop-up paper house, and spirits cut in folk paper

The costume is a physical medium, not an effect: everything the family sees is printed card that folds about creases, and every spirit is cut in its own culture's paper-cutting tradition.

### Look target (chosen 2026-12-02)
- **Target A, `docs/look/target-a.jpg`** (chosen): the family dashboard hero is a pop-up diorama, a folded strip of three room-boxes (kitchen, sitting room, bedroom) on a printed floor, each with a fringed paper lamp, printed furniture and folk rugs, warm amber light, matte card with dark cut lines. Build to this and compare screenshots side by side.
- **Target B, `docs/look/target-b.jpg`**: the mood for the "house too quiet" state: dusk indigo, lamps out, the spirit waiting at the door with a lantern.
- Target C (`docs/look/target-c.jpg`) was rejected: one room only, so it cannot show the house's day.
- All three were generated with FLUX.2-pro using three stills from the papercraft skill's gallery as style inputs (papercraft `image-gen.md` section 4); prompts are in KIRO.md.

### What the diorama says
Windows are blocks of today's waking hours (lit: voice heard; dark: silence; cream: still to come). The pill box on the kitchen shelf has one card per dose: standing when taken, flat when missed, quivering half-up when due. Lamps dim with the mood. The spirit sits by the stove when all is well, walks to the door with a lantern when the house goes quiet, and waits by the answering machine when the family knocks. A plain list view beside it gives the same facts in text.

### Spirits in four paper traditions
Hob: English silhouette cutting. Rakhwala: sanjhi stencil lace (floral and lattice vocabulary only, never deities). Duende: papel picado banners (Mexican; the duende belongs to Spain and Latin America). Domowik: Polish wycinanki. Sources in `docs/PAPERCUT_TRADITIONS.md`.

## The two looks
1. **The kitchen machine** (`app/home/**`, `components/machine/**`): a warm, physical 1990s answering machine and kitchen radio on a counter at night. Bakelite cream `--bakelite`, walnut trim `--walnut`, an amber LCD `--lcd` on `--lcd-bg`, one red LED `--led`, a brass big button, the green "I took it" `--took`. Physics from emil-apple-design: press on pointer-down, sink by the part's own thickness (big button 5 px, side buttons 3 px), critically damped needle, one haptic tick on a station change and on "I took it".
2. **The paper-cut spirit** (`components/paper/**`): a folk paper-cut medallion, layered like Polish wycinanki, with a house, tree-of-life sprigs, the spirit and the station's offering. Each station has its own palette from that tradition (see `PALETTES` in `PaperHouse.tsx`). Paper rules: matte card, a thin dark cut line, a pale highlight on lit edges only, warm umber shadows (never grey), hinge-rise motion with a small overshoot.
3. **The family dashboard** (`app/family/**`, `components/family/**`): calm and modern on `--paper`, cards on `--card`, Atkinson Hyperlegible for text, Fraunces for one headline per card. The paper house appears once, in the status hero, and is the only haunted element on the page.

What joins them: the spirit's two warm eyes are the same on the machine's tape window, the paper-cut spirit and the wake screen.

## Content layer vs haunt layer (haunted-ui section 1)
- Never haunted: medicine names and times, alert text, buttons, forms, the "not a medical device" line, error fixes. Plain text, 16px+ (22px+ on the device), contrast at least 4.5:1.
- The haunt: the paper house, the eyes, the reels, the LED, the lantern, smoke and flame. It must carry state.

## Escalation ladder for this product
1. **Normal:** calm house, all windows lit, smoke from the chimney, the spirit sits by the door. The machine's eyes blink slowly.
2. **Off:** a dose is due. The machine's eyes look down at the big button, which turns green. On the dashboard one window goes dark.
3. **Wrong:** a missed dose or a quiet house. The windows go dark and the smoke stops; the spirit stands up and turns to the door.
4. **Reveal:** an alert or an unanswered knock. The spirit walks to the doorway and lifts a lantern (one 1.1 s move), and the push notification arrives.
5. **Useful aftermath:** the alert says in plain words what happened and what to do: call, knock, or check the medicine list.
Never frighten the elder: the device never shows steps 3 and 4. Escalation lives on the family's side.

## Effects tiers
`html[data-haunt]` is `full`, `calm` or `off`, set by the "Haunt" toggle and remembered per device. `calm` stops all looping motion; `off` also drops paper filters and textures. `prefers-reduced-motion` and `prefers-contrast: more` force `off`. Nothing flashes faster than 3 Hz.

## Checks
After a UI change, `npm run ui-check` (the `ui-check` hook runs it on save): token contrast in light and dark, reduced-motion coverage for looping animation, no flashing, no pure black or white in the paper and device styles. Then walk the screen at 390px and 1280px.

## Taste rules (learned from the team's corrections, via the learn-taste skill)
Each rule quotes the direction it came from. A rule with a check is enforced by `npm run ui-check`.

- **No generic horror costume: no CRT scanlines, VHS glitch, chromatic split, purple-and-orange palette or Creepster-style fonts anywhere.** Why: "Most Kiroween entries will wear the same costume... We win by giving each app a physical medium that carries its story." Check: ui-check fails on `scanline`, `glitch`, `chromatic`, `Creepster`, `Nosifer` in app/ and components/.
  <!-- 2026-12-02: "the medium is the costume" -->
- **The medium carries state; if removing a paper effect loses no information, cut it.** Why: "The medium carries state (hungry, close, synced, watching, stuck), not decoration."
  <!-- 2026-12-02: DESIGN_SKILLS.md principle -->
- **On the elder's device, elder UX beats style every time: 64px targets, 22px text, no haunting words.** Why: "elder-UX rules win over style". Check: ui-check fails on `min-height` below 64px in `.haunt-device`, `.station`, `.msg-btn`, `.side-btn`, `.type-box` rules of app/home/home.css.
  <!-- 2026-12-02: "huge, high-contrast controls (elder-UX rules win over style)" -->
- **three.js only where it makes the medium real, and always lazy-loaded, DPR capped at 1.5, paused when hidden, with a static fallback.** Why: "three.js / WebGL is welcome where it makes the medium real... lazy-load it, cap device pixel ratio, pause when hidden, provide a static fallback, and keep the first screen fast."
  <!-- 2026-12-02: art-direction update -->
- **Spirits are cut in their own culture's tradition and credited; sanjhi motifs are floral and lattice only, never deities; papel picado is credited to Mexico.** Why: "Research each tradition and credit it in the README; keep it respectful."
  <!-- 2026-12-02 -->
- **haunted-ui is guidance, not law; legibility is the law.** Why: "haunted-ui is now guidance, not law... Never trade away 'I know what to tap next'."
  <!-- 2026-12-02 -->
