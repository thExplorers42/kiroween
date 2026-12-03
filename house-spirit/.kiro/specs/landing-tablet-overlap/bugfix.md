# Bugfix: landing photo covers other content on iPad sizes

## Status after the December 2026 rebuild

The landing page was rebuilt with one column below 960px, so the overlap described here cannot recur. The numeric 8-digit pairing codes mentioned in the tasks still hold. The measurements below describe the old layout.

## Current behaviour

On the landing page (`app/page.tsx`, styles in `app/landing.css`, with `.plate` from `app/family/paper-day.css`), the photo of the paper house (`.big-plate` inside `.stage`) covers other content on tablet widths. Boxes below are left, top, right, bottom in CSS px, measured on the live site with Playwright before the fix.

- **820x1180 and 768x1024 portrait (one column).** `.stage` is 470px tall. The plate is 78% of the column wide and square, so at 820 wide it is 630px tall. Plate 181,349,811,979 runs over the "How it works" heading at y=868. At 768 the plate bottom is 934 and "How it works" starts at 865.
- **1024x768 landscape and 1024x1366 portrait (two columns).** The grid at `min-width: 900px` is `minmax(0, 540px) minmax(0, 1fr)`. The second column is only 322px wide, but `.big-plate` is a fixed 460px and `.mini` a fixed 340px. The plate (495..970) runs left under the headline (copy 61..601) and cuts "going well". The timeline ticket is squeezed over the photo.
- 390x844 phone and 1440x900 desktop were fine.

## Expected behaviour

1. At every width from 390 to 1440, no part of `.stage` (plate and `.mini`) overlaps the headline, the lede, the button, or the "How it works" section.
2. The photo and the timeline ticket overlap each other on purpose (the collage). Nothing else overlaps.
3. In the two-column layout, the plate and the ticket fit inside their own column.
4. The stage is tall enough for its contents at any width, so the page grows instead of letting the photo spill out.
5. The ticket text stays readable (no clipped or squeezed words).

## Unchanged behaviour

- 390x844 and 1440x900 look as they did.
- No change to `app/page.tsx`, the copy, the plate image crop, the spirit art or any other page.
- `.plate` and `.mini` rules in `app/family/paper-day.css` stay as they are, so the family dashboard is unaffected.
- Motion, tokens and colours are untouched.

## Root cause

Two sizes were fixed in px or in a different unit from the box that had to hold them.

1. **Portrait, below 900px.** `.stage` had `height: 470px`. `.big-plate` is `width: 78%` of the stage width, and the plate is square (`.plate .crop` has `aspect-ratio: 1`, plus 9px padding each side), so its height is 0.78 times the stage width. The stage height did not follow the width. Once the stage is wider than about 600px (any portrait iPad) the plate is taller than 470px. The plate is `position: absolute`, so it does not push the stage open and spills into the next grid row, which is "How it works". Measured: a 630px plate at 820 wide, its bottom is at 934 at 768 wide.
2. **Two columns, 900px and up.** The grid gave the first column a fixed 540px, so on a 1024 screen the second column got what was left (322px). `.big-plate` was `width: 460px` and `.mini` `width: 340px` in a 322px column. Both are absolute, with `right: 0` and `left: 0`, so the 460px plate grew leftwards out of its column and under the copy. Fixed pixel widths in a flexible column cannot fit.

## Fix

Applied in `app/landing.css` only.

- Below 900px: `.stage` gets `width: 100%`, `max-width: 560px` and is centred. Below 600px it keeps its 470px height. From 600 to 899px it uses `aspect-ratio: 1 / 0.9`, so the height follows the width (plate is 0.78 of the width, stage is 0.9). The cap keeps the collage together on wide portrait screens.
  - Changed after Kiro's review: the first version put `aspect-ratio` and `min-height: 470px` on every width. On a 390px phone the browser then derived the width from the minimum height (470 / 0.9 = 522px) and the page scrolled sideways. The Playwright walk caught it.
- 900px and up: two equal columns (`minmax(0, 1fr) minmax(0, 1fr)`), gap 32px, side padding `max(32px, 5vw)`. `.stage` is 540px tall (first version: `height: auto; min-height: 540px`). `.big-plate` is `min(460px, 92%)` and `.mini` is `min(340px, 72%)`, so both scale with the column.
- 1200px and up: the old layout comes back (540px copy column, 600px stage, 340px ticket). There the second column is at least 476px, so the fixed sizes fit.

## Review of the applied fix

Kiro checked this by reading the CSS and working the numbers. A Claude Code agent then measured it with Playwright on a local production build (see Verification).

| Expected behaviour | Result |
| --- | --- |
| 1. No overlap with copy or "How it works" | Met by the numbers. Below 900 the plate is at most 0.78 x 560 = 437px (plus about 7px for the 1.8 degree tilt) in a stage at least 470px tall, 504px at the 560 cap. At 900 to 1199 the plate is at most 460px wide, 30px down, so its bottom is under 500px, inside the 540px minimum. At 1200 and up it ends at 490px in a 600px stage. |
| 2. Collage overlap only | Met. `.mini` is `left: 0` and the plate is `right: 0`, both inside the stage. Column gap is 32px at 900 to 1199 and 40px above, so the tilt of about 1.2 degrees cannot reach the copy. |
| 3. Fits its column | Met. Equal columns at 900 to 1199: column width is (viewport minus 2 x max(32, 5vw) minus 32) / 2, which is 389px at 900, 445px at 1024, 515px at 1180. The plate is 92% and the ticket 72% of it. At 1200: 476px column against a 460px plate and 340px ticket. |
| 4. Stage tall enough | Met for the plate. Open for the ticket, see below. |
| 5. Ticket readable | Open for the narrowest two-column widths, see below. |

Possible gap: **900 to about 1000px wide in the two-column layout.** The ticket is 72% of the column: 280px at 900, 320px at 1024. Inside it the row loses 20px right padding, 68px for the time and 28px for the pin, and each row's own ticket spends about 34px on the chip, two 8px gaps, and about 70px on the "Taken" stamp. That leaves about 24px of text width at 900 and about 64px at 1000, for "Blood pressure" at 16px bold. The words break to one per line or overflow, so rows grow tall. Three rows at three lines each give a ticket near 310px, and `top: 230px` puts its bottom near 540px, which is the stage's `min-height`. The ticket is absolute, so if it grows further it can poke out of the bottom of the stage by a few pixels. This is into the 30px bottom padding of `.land`, not into "How it works", so it is a squeezed ticket more than an overlap. Not measured; the Playwright check at 900 wide settles it (task 3).

Phones narrower than 390px were not in scope; 360x740 was measured afterwards and passes.

## Verification (Playwright, local production build)

At 768x1024, 1024x768, 820x1180, 1180x820, 1024x1366, 1366x1024, 390x844, 1440x900, and also 360x740, 599x900, 600x900, 899x700, 900x700, 1199x800 and 1200x800: `.big-plate` and `.mini` do not intersect the headline, lede, button or note; neither reaches the "How it works" heading; no sideways scroll.

The possible gap above did not happen. At 900, 960 and 1000 wide the ticket is 285, 305 and 317px wide and its bottom is at 560px, 65px above the stage's bottom (625px) and 135px above "How it works". "Blood pressure" is cut to "Blood pressu" inside its row at every width, phones and the live desktop included; that is older than this bug and was left alone (no redesign).

## Regression checks

- Walk `/` on the deployed app with Playwright MCP at 768x1024, 1024x768, 820x1180, 1180x820, 1024x1366, 1366x1024, 390x844 and 1440x900. At each size read the `getBoundingClientRect` of `.big-plate`, `.mini`, `.land-copy` and `#how-title`.
- Pass when `.big-plate` and `.mini` do not intersect `.land-copy`, `.big-plate` bottom is at most `#how-title` top, and `.mini` right is at most the column's right edge.
- Also check 900x700 and 960x700, the narrowest two-column widths.
- 390x844 and 1440x900 match the screenshots from before the fix.
- `npm test` and `npm run build` pass. No unit test applies because the bug is layout only.
