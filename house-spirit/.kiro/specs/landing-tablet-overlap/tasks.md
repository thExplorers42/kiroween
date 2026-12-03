# Tasks: landing photo overlaps content on iPad

- [x] 1. Write `bugfix.md` with the measured boxes, the root cause and a review of the fix.
- [x] 2. Fix the layout in `app/landing.css` only: height follows width below 900px, equal columns from 900px, plate and ticket sized as a share of the column, old layout from 1200px.
- [x] 3. Check the narrowest two-column widths, 900x700 and 960x700, for the squeezed timeline ticket. Measured: the ticket ends at 560px in a 625px stage at 900, 960 and 1000; no change needed.
  - If it does, either raise `.stage` `min-height` for 900 to 1099px, or keep the grid at one column until 1000px, or set `.mini` to at least 300px with the plate's `top` lowered. Pick the smallest change and update `bugfix.md`.
- [x] 4. Walk `/` with the Playwright MCP server at 768x1024, 1024x768, 820x1180, 1180x820, 1024x1366, 1366x1024, 390x844 and 1440x900 and compare the boxes of `.big-plate`, `.mini`, `.land-copy` and `#how-title`. Done by the Claude Code agent on a local production build; it found a sideways scroll at 390 from the first version of the fix, which was corrected (see bugfix.md).
- [x] 5. Run `npm test` and `npm run build` after the final CSS: 132 tests pass (7 of them new, for the numeric codes), build passes.
