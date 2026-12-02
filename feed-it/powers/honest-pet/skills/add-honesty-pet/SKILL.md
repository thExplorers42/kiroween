---
name: add-honesty-pet
description: Add an honesty pet (virtual companion) to a habit, spending, screen-time or other tracking app, the safe way. Use when asked for a tamagotchi, creature, mascot or gamified companion that reacts to logging, or to review one for streak shame and restriction risks.
---

# Add an honesty pet

Read `../../dev.kiro/steering/honest-pet-rules.md` first. It is binding. Then follow these steps in the app's own stack and conventions.

## Step 0: Map the domain

Write down, before coding:

- **Capture:** the thing the user records before logging (photo, receipt scan, timer start). If the app has no capture step, offences can only be `underlogged` against an estimate. If it has neither, ship appearance only and no hunger.
- **Log:** the record the user confirms, with a quantity and a category per entry.
- **Estimate:** the tool's own number for a capture, if any (model, OCR total, tracked duration).
- **Categories:** which are "core" for variety (traits) and which are neutral (never subtract).

## Step 1: Pure core (no UI, no storage, no clock)

Create pure modules, with time injected as `now: number`:

| Module | Function |
|---|---|
| `hunger` | `findOffences(captures, logs, now)` then `computeHunger(...)` returning `{ level 0-3, mood, offences, bites }` |
| `balance` | `computeBalance(todaysEntries)` returning traits 0-1 from categories and quality only |
| `care` | `shouldShowCare(logs, settings, now)` using one threshold constant |
| `format` | one `formatQuantity(value, settings)` returning `null` when numbers are hidden, plus `fullnessFor()` words |

Use `references/hunger.ts` as the template for `hunger`. Keep thresholds as named exported constants (`GRACE_MS`, `UNDERLOG_RATIO`, `WINDOW_MS`).

## Step 2: Tests first

Implement every property in `references/property-tests.md` with fast-check (or the stack's equivalent). The zero-quantity-gives-zero-hunger test is mandatory. Do not move on while any fails.

## Step 3: UI

- State and art: idle, content, sleepy, peckish, hungry 1-3, eating, spitting back. Peckish is idle fidget only.
- Bites are an SVG or CSS mask over the existing thumbnail, stages 1-3, crumbs at 3. Never delete or alter the stored item.
- Show the offence plainly with a fix button ("log it" or "restore the estimate") and a "let it go" option. Copy is curious and warm, never accusing.
- Every animation needs a reduced-motion path.
- Strings live in one copy file and are checked for shame, restriction and praise-for-less wording.

## Step 4: Settings and safety

- Hide-numbers setting routed through the single format helper.
- Care check-in component, dismissable for 7 days, links from one constant. Open each link in a real browser before release.
- A visible "clear data" action. Data stays on the device unless the user chooses otherwise.

## Step 5: Verify

- Run the tests and typecheck.
- Walk the review checklist at the end of the steering file and report each answer.
- Try the demo path with no network and no prior data: the pet must be fed or content, never alarmed.

Do not add leaderboards, streak counters, weight or body data, or exercise offsets, even if asked. Explain which rule they break and offer the safe alternative.
