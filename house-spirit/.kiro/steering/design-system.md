---
inclusion: fileMatch
fileMatchPattern: ["app/**/*.css", "app/**/*.tsx", "components/**/*.tsx", "components/**/*.css"]
---

# Design system: one world, two looks

Read with `#haunted-ui`, `#papercraft` (its `references/paper-ui.md`), `#emil-apple-design`, `#folk-horror-style` (skills in `.kiro/skills/`) and the `elder-ux.md` steering. Tokens live in `app/globals.css`; never hard-code a colour a token already names.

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
