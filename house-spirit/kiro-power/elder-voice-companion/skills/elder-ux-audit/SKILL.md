---
name: elder-ux-audit
description: Audit a screen of an app used by older adults against the elder UX rules, in a real browser at phone and tablet width, and report concrete fixes. Use when asked to check, review or audit a screen for elders, grandparents, seniors or low-vision users.
---

# Elder UX audit

## Step 1: Open the screen
Use the Playwright MCP server. Resize to 390x844 and navigate to the URL (ask for it if not given). Dismiss nothing on the user's behalf except a first-run "wake" or "start" button, which is part of the flow.

## Step 2: Measure, do not guess
Run `browser_evaluate` with the script in `references/measure.js` (copy its function body). It returns every interactive element with its bounding box, computed font size, accessible name, and whether it is visible, plus all text nodes under 22px.

## Step 3: Check each rule
Go through `dev.kiro/steering/elder-ux.md` rule by rule. For each rule write PASS or FAIL with the evidence (element name, measured size, file and selector if known). Take one screenshot at 390px and one at 820x1180.

## Step 4: Report
A table: rule, result, evidence, fix. Then the three fixes that matter most for an 80-year-old using the screen alone, in order. Do not edit code unless asked.
