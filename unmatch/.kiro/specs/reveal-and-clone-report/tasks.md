# Tasks: Reveal and Clone Report

- [ ] 1. Reveal screen
  - [ ] 1.1 Two-face then merge timeline with `UncannyFace` (Req 1.1)
  - [ ] 1.2 Headline, subline, photo-never-left line (Req 1.2, 1.5)
  - [ ] 1.3 Primary button focusable from the first frame, skips animation (Req 1.3)
  - [ ] 1.4 Reduced motion static frame (Req 1.4)

- [ ] 2. Inventory
  - [ ] 2.1 `DetailKind`, `DetailSource`, `Detail` types (Req 2.2)
  - [ ] 2.2 `cloneInventory` detection rules for each kind (Req 2.1, 2.3, 2.4, 2.5)
  - [ ] 2.3 Tests against `SAMPLE_PROFILE` (Req 2.6)

- [ ] 3. Exposure score
  - [ ] 3.1 `exposureScore` with weights, cap and labels, plus boundary tests (Req 3.1, 3.3)
  - [ ] 3.2 Score display with text alternative and animated change (Req 3.2, 7.2)

- [ ] 4. Fixes
  - [ ] 4.1 `src/data/fixes.ts` titles, how-to lines and `apply` functions (Req 4.1, 4.5, 4.6)
  - [ ] 4.2 Apply and Undo on the preview profile, "Fixed" state with icon (Req 4.2, 4.3, 7.3)
  - [ ] 4.3 "Change this in your real apps too" note (Req 4.4)

- [ ] 5. Red flags and reporting
  - [ ] 5.1 "What a scammer would try" from `flagsEnabledBy` (Req 5.2)
  - [ ] 5.2 Ten warning signs from `FLAGS` (Req 5.1)
  - [ ] 5.3 `src/data/resources.ts` with checked URLs; country guess and selector (Req 5.3, 5.4)
  - [ ] 5.4 Verified stats only, with year and source link (Req 5.5)
  - [ ] 5.5 "Check a real match" button (Req 5.6)

- [ ] 6. Share card
  - [ ] 6.1 `renderShareCard` canvas layout, fonts, PNG (Req 6.1, 6.2)
  - [ ] 6.2 Share or download, no network (Req 6.3, 6.4)
  - [ ] 6.3 "Start over" clears profile and revokes photo URL (Req 6.5)

- [ ] 7. Verify
  - [ ] 7.1 Readability pass: 17px body, 7:1 contrast, 48px targets (Req 7.1)
  - [ ] 7.2 Fetch MCP check of every reporting URL (Req 5.3)
  - [ ] 7.3 Playwright MCP walk of reveal, fixes and share (Req 1, 3, 4, 6)
