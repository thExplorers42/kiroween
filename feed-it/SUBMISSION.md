# Feed It: Devpost submission draft

**Tagline:** Snap your meal. Morsel eats it. Skip one and it nibbles your photos.

**Category:** Costume Contest

**Links:** live app https://kiroween-feed-it.vercel.app · repo https://github.com/thExplorers42/feed-it

## Inspiration
Every food tracker we've tried died the same quiet death: not because the maths was hard, but because we stopped logging honestly. The messy dinner never made it in. The portion got shaved. The snack was "basically nothing". A spreadsheet doesn't notice. We wanted a log that does, without turning into a diet app that shames people for eating.

## What it does
Feed It is a photo food log with a small clay creature in it: Morsel. The app opens on the camera, with today's photos pegged to a clothesline beside it.
- **Snap a meal.** Morsel lists every item with a portion, grams, calories, macros, fibre, a food group and a confidence score. Fix anything with one-tap portion chips or by hand; your corrections are remembered next time.
- **Feed Morsel.** It eats exactly what you logged: each item is cut out of your photo by its bounding box and flies into its mouth.
- **Honesty is the game.** Photograph a plate and never log it (after a 45-minute grace period), or log it far smaller than it looked, and Morsel gets hungry. A pill on the camera says when ("Hungry at 4:45 PM"); after that it grabs your other photos off the line and bites them, from a bite mark to crumbs. Feed it the missing plate and it hands them back. Nothing is deleted.
- **It remembers you.** Open it the next morning and yesterday's line is still up, and Morsel says what you left it.
- **Safety as a feature.** Hunger never depends on eating less. No streaks, no red "over" states, no praise for small days. Hide numbers turns the whole app into words. If logs look very low for several days, Morsel checks in gently with Beat, NEDA and findahelpline.com.
- **Private by default.** Photos and logs stay on the device; only one downscaled copy goes off to be estimated, and it isn't stored.
- **No camera, no problem.** Camera blocked or missing: choose a photo or borrow an example plate. No connection: the app still opens (service worker) and you fill in the list yourself.

## How we built it
React + TypeScript on Vite, `motion` for the eating animation, a clay Morsel in six poses (FLUX.2-pro character sheet, cut out and art-directed) and SVG masks for bite marks, a camera hook and a service worker for offline use, IndexedDB for on-device storage. A Vercel Function calls Azure AI Foundry `gpt-5-mini` with the photo and returns structured JSON, with per-IP rate limiting, a daily cap and an editable offline fallback. The honesty, balance, care and corrections logic are pure functions covered by vitest example tests and fast-check property tests.

## How we used Kiro
- **Steering** (always / fileMatch / manual): product, tech, structure, plus `creature-rules.md` and `safety.md`, which define what may and may not make Morsel hungry. Tone rules load only when `src/copy.ts` is open.
- **Specs** for five features plus a **bugfix spec**: Kiro's own property tests found that remembered corrections could bypass the honesty check; Kiro wrote the bugfix spec in spec mode and executed it.
- **Hooks**: `honesty-tests` runs the test suite when hunger, balance or care logic is saved; `copy-tone-lint` checks every string against the tone and safety steering; an API guard checks the serverless function still rate-limits and never logs secrets; spec/task sync.
- **Custom agent** `morsel-keeper`: scoped to the honesty/care logic, with write access only to `src/lib` and `src/copy.ts`, and the safety steering attached as resources.
- **Skill and power**: Kiro wrote the `add-sample-plate` project skill and `powers/honest-pet`, a reusable power (plugin.json + skills) for any app with a pet that reacts to honest logging.
- **MCP**: `.kiro/settings/mcp.json` gives Kiro Playwright and fetch.
- **Kiro CLI** ran eleven logged sessions, including the `camera-line` spec that built the camera hook and offline service worker under the new first screen, and the property-test suites, the History screen, the bugfix spec and its fix, the skill and power, two spec-drift fixes, a reconciliation of steering and specs against the code, and a whole feature spec (`care-net-gaps`) written in spec mode, executed test-first, and revised after Kiro found a flaw in it. Claude Code wrote most of the app; KIRO.md says exactly who did what. Full logs in `docs/kiro-logs/`.

## Challenges
- Making a creature that eats your photos feel creepy-cute, not cruel, and making sure the mechanic could never reward eating less. Every rule went into steering first and into property tests second.
- Bounding boxes from a general vision model are rough; the circular crops are sized generously so a wrong box still shows food.
- Keeping corrections memory honest: a remembered low number must not quietly shave tomorrow's plate.

## Accomplishments
- The spooky mechanic is the function: the gallery-nibbling is literally how the app nudges you to log honestly.
- A real, usable tracker: one photo, editable items, confidence, remembered corrections, history, hide-numbers.
- Safety rules expressed as testable properties, not just copy.

## What we learned
Writing the rules for a creature (what it may notice, what it must never care about) as steering before writing code made both Kiro and us much more careful. Property tests caught a safety bug we wouldn't have found by clicking around.

## What's next
Barcode and label scanning for packaged food, a share-to-dietitian export, an installable PWA with reminders that never nag, and Morsel learning your usual plates.

## Built with
Kiro (CLI, specs, steering, hooks, custom agents) · React · TypeScript · Vite · motion · IndexedDB (idb-keyval) · Vercel Functions · Azure AI Foundry (gpt-5-mini vision, FLUX.2-pro for sample photos) · vitest · fast-check · Playwright

## Bonus prizes
- [ ] **Best Startup Project**: the team has a startup. Add the website and LinkedIn: ______
- [ ] **Best Student Project**: only if every team member is a student.
- [ ] **Bonus Blog**: draft in `BLOG_DRAFT.md`. Edit it, publish it on a third-party blog platform, and paste the link here: ______
- [ ] **Social Blitz**: two entries only.
- [x] **Best Demo**: automatic.
- Not eligible: Ghost of Kiroween Past, Kiro Crew.
