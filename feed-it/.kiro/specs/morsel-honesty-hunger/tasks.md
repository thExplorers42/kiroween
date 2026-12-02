# Tasks: Morsel and the honesty hunger

- [ ] 1. Pure hunger logic
  - [ ] 1.1 Add `HungerInput`, `HungerState`, `Offense`, `BiteStage`, constants to `src/lib/hunger.ts`
  - [ ] 1.2 Implement `computeHunger` exactly per the design algorithm; clamp negative ages to 0
  - [ ] 1.3 `stageFor(ageMs)` helper and `sumKcal(items)` (shared with totals)
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 3.1_

- [ ] 2. Hunger tests `src/lib/hunger.test.ts`
  - [ ] 2.1 Grace boundary (44 / 46 min), stage boundaries (2 h, 5 h)
  - [ ] 2.2 Shave boundary (exactly 60% is not an offense, 59% is)
  - [ ] 2.3 Low-intake independence: zero-kcal day, tiny honest meals → level 0
  - [ ] 2.4 Healing: log the photo / restore estimate → level 0, bites empty
  - [ ] 2.5 Day scoping, manual meals ignored, peckish cosmetic
  - [ ] 2.6 fast-check property tests for H1, H3, H5
  - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 4.1, 4.2_

- [ ] 3. Balance logic
  - [ ] 3.1 `src/lib/balance.ts`: `MorselAppearance`, `CORE_GROUPS`, `computeBalance(items)` taking only `group`, `fibre`, `protein_g`
  - [ ] 3.2 `src/lib/balance.test.ts`: threshold boundaries, treats-only day, empty day; fast-check B1, B2, B3
  - [ ] 3.3 Test B4: hunger ignores group/fibre/protein; balance ignores photos/time/modelKcal
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [ ] 4. Morsel component
  - [ ] 4.1 Inline SVG creature with states `idle`, `peckish`, `hungry1-3`, `eating`, `spitting`, `content`
  - [ ] 4.2 Idle breathing and blink loops; peckish fidget; hungry states wistful (eyes to gallery, drool drop)
  - [ ] 4.3 `role="img"` with state `aria-label` from `copy.ts`; expose mouth position ref
  - [ ] 4.4 Reduced-motion variants
  - [ ] 4.5 Trait layers (sprouts, gloss, horns, belly) over a fixed body path; animate newly gained traits after eating
  - [ ] 4.6 Trait words in the aria label, no numbers; day rollover resets traits with no sad state
  - _Requirements: 1.4, 1.5, 2.6, 3.5, 5.6, 5.8, 5.9, 5.10_

- [ ] 5. Eat animation
  - [ ] 5.1 `src/lib/image.ts` `bboxToBackground(bbox, imgW, imgH, size)` returning background-size/position; unit test
  - [ ] 5.2 `EatAnimation.tsx`: circular crops with labels on an arc to the mouth, 120 ms stagger, ≤ 1.8 s total
  - [ ] 5.3 Crumb token for items without bbox
  - [ ] 5.4 Live region "Morsel ate N items"; reduced-motion fade path
  - [ ] 5.5 Wire Today to play it when navigated with `justLogged`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

- [ ] 6. Gallery and bites
  - [ ] 6.1 `BittenThumb.tsx` with SVG mask for stages 1-3 and crumbs overlay at 3; 44 px min target
  - [ ] 6.2 `Gallery.tsx` rendering today's photos with `bites[photo.id]`
  - [ ] 6.3 Tap sheet: reason line and healing action ("Log it" → Review; "Use Morsel's first guess" → restore `modelItems`)
  - [ ] 6.4 Accessible label with stage and action
  - _Requirements: 3.2, 3.3, 3.4, 3.6, 4.2_

- [ ] 7. Healing feedback and recompute loop
  - [ ] 7.1 Recompute on focus, after db writes (simple event emitter in `db.ts`), and every 60 s on Today
  - [ ] 7.2 Spit-back animation when a thumb's stage drops to 0, with healing copy
  - [ ] 7.3 Morsel `spitting` state for the heal moment, then `content`
  - _Requirements: 4.1, 4.3, 4.4, 4.5_

- [ ] 8. Copy
  - [ ] 8.1 Add `morsel.*` strings to `copy.ts` (state labels, bite reasons, heal lines, peckish lines, trait words); run tone lint hook
  - _Requirements: 3.4, 3.5, 4.3, 5.10_
