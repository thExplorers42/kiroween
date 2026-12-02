# Implementation Plan: Escalation and replacement

## Overview

Most of this spec already exists in code: `lib/replacement.ts`, the counters in `lib/store.ts`, the chip and card in `components/Replacement.tsx`, the inbox stages, the draft copy counter, the room and solo counting, and `wipeAll()`. For that code the tasks verify behaviour and add tests only where tests are missing. Where logic sits inside a page and cannot be tested in Node, a task extracts a small pure helper and keeps behaviour the same.

The new work is the haunt tier system (`lib/haunt.ts`, `components/HauntToggle.tsx`, `components/haunt.module.css`) and one Fix task for each open issue in design.md that breaks a rule (OI-1 to OI-7). OI-8 is recorded in design.md as closed, so it has no Fix task.

Tests run with `npm test` (Node strip-types, no network). Page and component behaviour that Node cannot render is checked with source-contract tests that read the file text, or with pure helpers. Nothing here deploys or runs a heavy local job. Use a Vercel preview for visual checks, as `.kiro/steering/tech.md` says.

## Tasks

- [ ] 1. Test tooling
  - [ ] 1.1 Add `fast-check` as a dev dependency
    - Run `npm install -D fast-check` and commit `package.json` and the lockfile
    - Confirm `npm test` still finds tests through the `lib/*.test.ts` glob and that `fast-check` imports under Node strip-types mode
    - _Requirements: 1.1, 1.2, 11.4_
  - [ ] 1.2 Write the reason for the new dependency in the commit message
    - Per `.kiro/steering/tech.md`, no dependency is added without a reason in the commit or PR. Use: "fast-check: property-based testing library, no build step, runs under node --test --experimental-strip-types; lets design properties 1 to 15 run on generated input instead of hand-picked examples. Dev dependency only, never imported by app code."
    - Make `fast-check` a `devDependency`, so no runtime bundle changes
    - _Requirements: 1.1, 11.4_

- [ ] 2. Replacement score (existing code, add tests where missing)
  - [ ] 2.1 Review `lib/replacement.test.ts` and add example tests for every missing case
    - Cover value range and shape (1.1), determinism (1.2), the weights 10, 10, 20, 25, 35 (1.3), the saturation points 5, 3, 5 (1.4), the sent ratio and the zero case (1.5), the friends part formula and the zero case (1.6), the one lucky round cap of 14 (1.7), clamping of oversize counters (1.8), all-zero is dormant (1.9), any touch is at least drafting (1.10), stage thresholds 0, 1, 20, 40, 60, 85 at each boundary (1.11), and the maximum input is 100 and replaced (1.12)
    - Add one example showing the friends part is below full weight with fewer than 5 guesses (6.7)
    - Do not change `lib/replacement.ts`. If a test fails, report it instead of changing the weights
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 6.7_
  - [ ]* 2.2 Write property test for value range
    - **Property 1: Value stays in range**
    - **Validates: Requirements 1.1, 1.8**
  - [ ]* 2.3 Write property test for determinism
    - **Property 2: Determinism**
    - **Validates: Requirements 1.2**
  - [ ]* 2.4 Write property test for zero input
    - **Property 3: Zero input is dormant**
    - **Validates: Requirements 1.9**
  - [ ]* 2.5 Write property test for any touch
    - **Property 4: Any touch reaches at least drafting**
    - **Validates: Requirements 1.10**
  - [ ]* 2.6 Write property test for stage selection
    - **Property 5: Stage matches the highest threshold at or below value**
    - **Validates: Requirements 1.11**
  - [ ]* 2.7 Write property test for part saturation
    - **Property 6: Saturation caps each part**
    - **Validates: Requirements 1.4, 1.5, 1.6, 1.8**
  - [ ]* 2.8 Write property test for the lucky round
    - **Property 7: One lucky round does not win**
    - **Validates: Requirements 1.7**
  - [ ]* 2.9 Write property test for maximum input
    - **Property 8: Maximum input reaches replaced**
    - **Validates: Requirements 1.12**

- [ ] 3. Stats store (existing code, add tests where missing)
  - [ ] 3.1 Create `lib/store.test.ts` with an in-memory `localStorage` and `window` stub
    - Test that stats persist under `doppel.stats.v1` (2.1), that missing fields return 0 and empty histories (2.2), that `updateStats(fn)` writes the result and notifies subscribers (2.3), and that the unhydrated snapshot is empty stats (2.6)
    - Do not change `lib/store.ts` unless a test shows a real gap, and report any change
    - _Requirements: 2.1, 2.2, 2.3, 2.6_
  - [ ] 3.2 Add a test that a `storage` event from another tab refreshes the values
    - Fire a `storage` event for `doppel.stats.v1` on the stub window and assert `getStats()` and subscribers see the new value
    - _Requirements: 2.4_
  - [ ]* 3.3 Write property test for the storage round trip
    - **Property 9: Stats round trip through storage**
    - **Validates: Requirements 2.1, 2.3**
  - [ ]* 3.4 Write property test for missing fields
    - **Property 10: Missing fields default to zero or empty**
    - **Validates: Requirements 2.2**

- [ ] 4. Counters from the four screens (existing behaviour, extract pure helpers and test them)
  - [ ] 4.1 Extract pure stats update functions into `lib/counters.ts` and call them from the pages
    - `countDraftCopy(stats, twin)`, `countInboxOutcome(stats, outcome, twin)`, `countRoomReveals(stats, rounds, counted, room)` and `countSoloRound(stats, fooled)`, each returning the new stats, and the new counted list for rooms
    - Move the existing logic out of `app/(app)/draft/page.tsx`, `app/(app)/inbox/page.tsx`, `app/(app)/r/[code]/page.tsx` and `app/(app)/play/page.tsx`. Behaviour stays the same, including the 50 reading cap and the 500 entry cap on `doppel.counted.v1`
    - Add `lib/counters.ts` imports with the `.ts` extension, as the structure steering requires
    - _Requirements: 3.1, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 7.1, 7.2_
  - [ ] 4.2 Write `lib/counters-draft.test.ts` for draft copy counting
    - A copy with an Own_Twin adds 1 to `draftsCopied` (3.1)
    - A failed clipboard write leaves `draftsCopied` unchanged (3.2)
    - The Demo_Twin leaves every counter unchanged (7.1)
    - _Requirements: 3.1, 3.2, 7.1_
  - [ ] 4.3 Write `lib/counters-inbox.test.ts` for inbox outcome counting
    - Cases: `inboxReplies` (5.1), `inboxByTwin` (5.2), `twinFirst` (5.3), `suggested` on the suggest stage (5.4), assist adds 0 to `twinFirst` and `suggested` (5.5), likeness appended to `twinLikeness` and `yourLikeness` only when the user wrote a reply (5.6), and the Demo_Twin changes no counter and no history (7.2)
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 7.2_
  - [ ] 4.4 Write `lib/counters-room.test.ts` for room reveals and solo rounds
    - A revealed round adds 1 to `friendGuesses` and adds 1 to `friendPickedTwin` only when the guess differs from `humanIndex` (6.1)
    - A round already in the counted list is skipped, and the list holds the code and round number (6.2)
    - A demo room changes no replacement counter (6.4)
    - The solo modes never touch `friendGuesses` or `friendPickedTwin` (6.5)
    - A guessed "Spot the real Mara" round adds 1 to `soloRounds`, adds 1 to `soloFooled` when fooled, and changes no replacement counter (6.6)
    - Add a source-contract check on `app/(app)/r/[code]/page.tsx`: the reveal names which answer was the twin, and the footer still says the twin's answers are written by an AI (6.3)
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_
  - [ ]* 4.5 Write property test for the likeness history cap
    - **Property 11: Likeness history caps at 50**
    - Add it to `lib/counters-inbox.test.ts`, run through `countInboxOutcome`
    - **Validates: Requirements 2.5**
  - [ ] 4.6 Verify the draft screen messages and labels in `app/(app)/draft/page.tsx`
    - Confirm a blocked clipboard shows a message that the clipboard was blocked and leaves the counter alone (3.2)
    - Confirm the draft shows the MOUTH label, and the offline label when the mode is offline (3.5). Where it is wrong, leave it for Fix OI-3 and note it in the commit message
    - Confirm a failed `navigator.clipboard.writeText` is caught
    - _Requirements: 3.2, 3.5_

- [ ] 5. Meter chip and card (existing behaviour)
  - [ ] 5.1 Add pure view helpers to `lib/replacement.ts` and use them in `components/Replacement.tsx`, `components/Shell.tsx` and the anatomy screen
    - `meterVisible(twin)`: true only for an Own_Twin
    - `chipLabel(value, stageName)`: returns "Replacement meter {value} percent, stage {stageName}"
    - `arcMarks(stageName)`: the five stages drafting to replaced, each marked done or current
    - `partPoints(part)`: earned points out of weight
    - Behaviour stays the same. Do not change weights or thresholds
    - _Requirements: 7.3, 7.4, 8.1, 8.2, 8.3, 8.6, 8.7_
  - [ ] 5.2 Write `lib/meterview.test.ts`
    - `meterVisible` is false for the Demo_Twin and for no twin, true for an Own_Twin (7.3, 7.4, 8.1)
    - `chipLabel` text matches the required accessible name (8.3)
    - The chip shows the word "replaced", a percentage and the link target `/anatomy#replacement` (8.2), checked through exported constants or the source text
    - `arcMarks` marks the current stage and every earlier stage (8.6) and `partPoints` returns earned out of weight (8.6)
    - The card uses the phosphor variant at 60 and above and not at 59 (8.7)
    - _Requirements: 7.3, 7.4, 8.1, 8.2, 8.3, 8.6, 8.7_
  - [ ] 5.3 Add tests for hydration and for later sessions in `lib/meterview.test.ts`
    - The chip and card render nothing while the store is not hydrated, checked as a contract on the `useHydrated()` guard in `components/Replacement.tsx` (8.4)
    - After writing stats and re-reading them with a fresh stub, `replacement(getStats())` returns the same value (8.5)
    - _Requirements: 8.4, 8.5_
  - [ ] 5.4 Write `lib/meter-copy.test.ts` for card copy
    - The card takes its escalation line only from `STAGES` and adds no other escalation text (10.2)
    - The card text describes the meter as style and usage, and keeps the fool count of friends as a separate measure (8.9)
    - If 8.9 wording is missing, add one plain sentence to `components/Replacement.tsx`
    - _Requirements: 8.9, 10.2_

- [ ] 6. Inbox stages (existing behaviour, add tests where missing)
  - [ ] 6.1 Extract or confirm the pure inbox helpers in `lib/inbox.ts` and use them from `app/(app)/inbox/page.tsx`
    - `stageOf(index)`, `shouldRequestDraft(stage, arrived, total, userTapped)`, `countdownActive(state)`, the typing speed and start delay by stage, and the arrival delays
    - Add only what is missing. Behaviour stays the same
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 10.4, 10.5_
  - [ ] 6.2 Write `lib/inbox.test.ts` for stages and draft requests
    - Threads come from `INBOX_THREADS` in order with the current number and the total (4.2)
    - Stage by index: 0 assist, 1 suggest, 2 and 3 pretype, 4 and above autosend
    - Assist asks only on tap after the last message (4.3), suggest asks once after the last message with no tap (4.4), pretype and autosend ask after the first message (4.5)
    - _Requirements: 4.2, 4.3, 4.4, 4.5_
  - [ ] 6.3 Add countdown tests to `lib/inbox.test.ts`
    - The 5 second countdown runs only in autosend, with the twin done, no user text and no stop (4.6)
    - "Stop it" cancels it and leaves the choice to the user (4.7)
    - Typing in "Or write it yourself" cancels it (4.8)
    - _Requirements: 4.6, 4.7, 4.8_
  - [ ] 6.4 Add timing and motion tests to `lib/inbox.test.ts`
    - Typing speed is 60 characters per second in assist and suggest, and 18 after a 300 ms start delay in pretype and autosend (10.4)
    - The first message arrives after 500 ms and each later one after 1300 ms (10.5)
    - With reduced motion the Typewriter returns the whole reply at once. Extract a pure `typedLength(text, elapsedMs, cps, reduced)` from `components/useTypewriter.ts` if needed (4.15)
    - _Requirements: 4.15, 10.4, 10.5_
  - [ ] 6.5 Write `lib/inbox-summary.test.ts` for sending, results and restart
    - A sent reply carries the label "sent by the twin" or "sent by you" (4.9)
    - Both likeness scores come from `likeness()` in `lib/style.ts` and show side by side, with the user score absent when the user wrote nothing (4.10)
    - "Next message" records one outcome and moves to the next thread (4.11)
    - After the last thread the summary has the twin sent count, the twin ready first count, both average likeness numbers and a link to Who's real? (4.12)
    - "Run the inbox again" clears outcomes and returns to thread 0 (4.16)
    - _Requirements: 4.9, 4.10, 4.11, 4.12, 4.16_
  - [ ] 6.6 Write `lib/inbox-fallback.test.ts` for failed draft requests
    - When the draft request throws or returns no draft, the inbox uses the offline reply from `lib/fallback.ts` and never shows an empty reply (4.14)
    - Extract a pure `replyOrFallback(result, fallbackText)` from the page if the logic is inline
    - _Requirements: 4.14_
  - [ ] 6.7 Write `lib/inbox-copy.test.ts`, a source-contract test of `app/(app)/inbox/page.tsx`
    - The page says it is a practice inbox and that nothing is sent to anyone (4.1)
    - Twin whispers are lowercase and have no final period, and always say "twin" (10.1)
    - No string presents the twin as a human in any stage (10.3)
    - The "use what Mara really sent" button is offered per thread for the Demo_Twin and its text shows as the user's reply (7.5)
    - _Requirements: 4.1, 7.5, 10.1, 10.3_

- [ ] 7. Privacy and delete (existing behaviour)
  - [ ] 7.1 Write `lib/wipe.test.ts` for `wipeAll()`
    - Stub `localStorage`, `sessionStorage` and `fetch`. Seed `doppel.stats.v1`, `doppel.counted.v1`, other `doppel.*` keys, and one non-Doppel key
    - After `wipeAll()` every `doppel.` key is gone, the non-Doppel key stays, and `sessionStorage` is empty (9.2)
    - `replacement(getStats())` returns value 0 and the dormant stage (9.3)
    - _Requirements: 9.2, 9.3_
  - [ ] 7.2 Write `lib/privacy-contract.test.ts` for the browser-only rule
    - Scan `app/api/**` and `lib/client.ts` and assert none of them reads `doppel.stats`, `Stats`, `friendGuesses`, `replacement(`, or `doppel.haunt` (9.1, 11.29)
    - Assert `lib/replacement.ts` and `lib/haunt.ts` import nothing from `lib/server/`
    - _Requirements: 9.1, 11.29_
  - [ ] 7.3 Verify the Settings screen and add a source-contract test
    - After `wipeAll()` the screen offers a link back to the landing page (9.4)
    - The "On this device" list includes "Replacement meter and game scores" (9.5)
    - The tab bar or header in `components/Shell.tsx` links to Settings, so it is at most two taps from every `(app)` screen (9.6)
    - Fix any gap found in the smallest way and report it
    - _Requirements: 9.4, 9.5, 9.6_

- [ ] 8. Checkpoint, existing behaviour
  - Run `npm test` and `npm run typecheck`. Run `npm run fixtures` only if `lib/style.ts` or `lib/seed.ts` changed and the script exists in `package.json`.
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Haunt store
  - [ ] 9.1 Create `lib/haunt.ts`
    - Status 2 Dec: Kiro created `lib/haunt.ts` (run 9). The lead changed `HAUNT_INIT` so a stored choice wins, matching `resolveHaunt`. The comment line in `app/layout.tsx` is not added, so this stays open
    - Export `type Haunt = "full" | "calm" | "off"`, the pure `resolveHaunt(signals)` from design.md, `getHaunt()` as a thin wrapper that reads `matchMedia`, `navigator.hardwareConcurrency`, a WebGL2 probe (a throw counts as missing) and the stored value, and `setHaunt(h)`
    - `setHaunt` writes `doppel.haunt.v1` inside a `try`, then always sets `document.documentElement.dataset.haunt` and notifies subscribers
    - `subscribe(f)` adds the listener and a `storage` listener that sets the attribute from `getHaunt()` and notifies, for `doppel.haunt.v1` or a cleared store
    - `useHaunt()` uses `useSyncExternalStore` with the server snapshot `"full"`. Export a `SERVER_HAUNT` constant so a test can pin it
    - Export `nextHaunt(current, key)` for arrow key movement with wrap, used by the toggle
    - Set the attribute from `getHaunt()` when the module loads in the browser
    - Start the file with `"use client"`. Keep it free of any import from `lib/server/`, and make sure it never touches the Stats key
    - Keep the inline `HAUNT_INIT` script in `app/layout.tsx` as is, and add a one line comment there that it mirrors `resolveHaunt`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10, 11.11, 11.12, 11.13, 11.29, 11.30_
  - [ ] 9.2 Write `lib/haunt.test.ts` with example tests
    - A stored valid choice wins over every signal combination (11.3)
    - With no stored choice: reduced motion or more contrast gives `off` even with low cores or no WebGL2 (11.5), `hardwareConcurrency` of 4 gives `calm` and 5 gives `full` with WebGL2 and no motion signals (11.6, 11.7), missing WebGL2 gives `calm` (11.6)
    - A stored value that is not `full`, `calm` or `off`, or a throwing `getItem`, falls back to the automatic tier (11.4, 11.8)
    - `setHaunt` stores the value, sets the attribute, notifies, and still sets the attribute and notifies when `setItem` throws (11.2, 11.9)
    - A `storage` event for `doppel.haunt.v1` updates the attribute and notifies (11.11)
    - Loading the module sets the attribute from `getHaunt()` (11.10)
    - `SERVER_HAUNT` is `"full"` (11.12, 11.13)
    - `setHaunt` leaves `doppel.stats.v1` and `getStats()` unchanged (11.30)
    - _Requirements: 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10, 11.11, 11.12, 11.13, 11.30_
  - [ ] 9.3 Write property test for the automatic tier
    - **Property 12: Automatic haunt tier is a pure function of device signals**
    - Add it to `lib/haunt.test.ts` against `resolveHaunt` with generated booleans and core counts. Run at least 100 iterations
    - **Validates: Requirements 11.5, 11.6, 11.7**
  - [ ] 9.4 Write property test for a stored choice
    - **Property 13: A stored choice always wins over the automatic tier**
    - **Validates: Requirements 11.3**
  - [ ] 9.5 Write property test for bad storage
    - **Property 14: Invalid or unreadable storage falls back to automatic**
    - **Validates: Requirements 11.4, 11.8**
  - [ ] 9.6 Write test for set and notify
    - **Property 15: setHaunt always sets the attribute and notifies, even when storage write fails**
    - Run the six cases of three tiers by two storage outcomes with a small `document` and `localStorage` stub
    - **Validates: Requirements 11.2, 11.9**

- [ ] 10. Checkpoint, haunt store
  - Run `npm test` and `npm run typecheck`.
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 11. Haunt controls and styles
  - [x] 11.1 Create `components/HauntToggle.tsx`
    - A `role="radiogroup"` with the accessible name "Haunt: full / calm / off" and three `role="radio"` buttons named `full`, `calm`, `off`, each with `aria-checked` from `useHaunt()` (11.17, 11.19)
    - Show the three explanation lines from the requirements, word for word (11.18)
    - Roving tabindex: only the checked option has `tabIndex` 0. Arrow keys call `nextHaunt` with wrap and select the new option (11.20)
    - Tap, click and arrow key all call `setHaunt` (11.21)
    - When the browser reports reduced motion or more contrast and the stored choice is not `off`, show "Your browser asks for less motion. Doppel keeps ambient motion off either way." (11.26)
    - No haunt effect on its own options or text (11.25)
    - _Requirements: 11.17, 11.18, 11.19, 11.20, 11.21, 11.25, 11.26_
  - [x] 11.2 Create `components/haunt.module.css`
    - Use the rules in design.md. Every colour, radius, spacing, font and motion value comes from `:root` tokens, with no raw hex (11.23)
    - Each option is at least `var(--tap)` high and wide, and the group fits 390 px with no horizontal scroll (11.22)
    - The checked option has a filled dot marker plus a border, not colour alone (11.24)
    - Focus ring is `2px solid var(--phos)` (11.23)
    - Text uses `--ink`, `--ink-2` or `--dim` on `--bg` or `--panel` (11.24)
    - No `@keyframes`, `animation`, blur, glow or scanline rule (11.25)
    - _Requirements: 11.22, 11.23, 11.24, 11.25_
  - [x] 11.3 Mount the toggle in `app/(app)/settings/page.tsx`
    - Done by the lead (Claude Code). Note: mounted after "On the server", not before it
    - Add a `<section className="card stack">` after "On this device" and before "On the server", with a `<span className="label">Haunt</span>` heading and `<HauntToggle />`
    - _Requirements: 11.27_
  - [ ] 11.4 Verify haunt rules in `app/globals.css` and add `lib/haunt-css.test.ts`
    - Under `html[data-haunt="off"]` the raster `body::before` is hidden and every `@keyframes` and `animation` is neutralised (11.14)
    - The `@media (prefers-reduced-motion: reduce)` rule neutralises animation whatever `data-haunt` is. This is the closed item OI-8, so only a test is needed and no fix (11.16)
    - The calm rules are handled by Fix OI-7
    - _Requirements: 11.14, 11.16_
  - [ ] 11.5 Reset the haunt tier when `wipeAll()` finishes
    - After `wipeAll()` removes `doppel.haunt.v1`, set `document.documentElement.dataset.haunt` to the automatic tier from `getHaunt()` and notify subscribers
    - Write `lib/wipe-haunt.test.ts`: store `calm`, run `wipeAll()`, then `getHaunt()` equals the automatic tier and the attribute matches it
    - _Requirements: 11.28_
  - [ ] 11.6 Write `lib/haunt-toggle.test.ts`
    - `nextHaunt` moves forward and back, and wraps from last to first and first to last (11.20)
    - `components/haunt.module.css` has no hex value (11.23), has `min-height: var(--tap)` and width rules (11.22), and has no `@keyframes`, `animation`, `blur(`, `box-shadow` glow or `repeating-linear-gradient` (11.25)
    - Contrast of `--ink`, `--ink-2` and `--dim` on `--bg` and `--panel`, read from `app/globals.css`, is at least 4.5:1 (11.24)
    - `components/HauntToggle.tsx` has `role="radiogroup"`, three `role="radio"` and the three explanation lines (11.17, 11.18, 11.19), and imports `setHaunt` and `useHaunt` (11.21)
    - _Requirements: 11.17, 11.18, 11.19, 11.20, 11.21, 11.22, 11.23, 11.24, 11.25_

- [ ] 12. Checkpoint, haunt controls
  - Run `npm test` and `npm run typecheck`. Use a Vercel preview, not a local build, for a visual look at 390 px.
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. Fix OI-1: copy label and the Copy button
  - [ ] 13.1 Change the label and the button in `app/(app)/draft/page.tsx`
    - Set the label to exactly "drafted with Doppel" and append it on a new line on every copy
    - Remove the `labelOn` checkbox, because the rule gives the user no opt out
    - Put the label notice on the Copy button itself, for example `aria-label="Copy. Adds 'drafted with Doppel' on a new line."` plus visible small text, and remove the separate card that explained it
    - Put the string and the append logic in a pure `withLabel(text)` helper in `lib/counters.ts` or `lib/organs.ts`
    - _Requirements: 3.3, 3.4_
  - [ ] 13.2 Write `lib/draftlabel.test.ts`
    - `withLabel("hi")` equals "hi", a new line, and "drafted with Doppel"
    - The draft page source has no `labelOn` and no "drafted with my Doppel"
    - The Copy button source states the label before the tap
    - _Requirements: 3.3, 3.4_

- [ ] 14. Fix OI-2: Fool Theo copy says Theo is a formula
  - [ ] 14.1 Add the line to `BeTheHuman` in `app/(app)/play/page.tsx`
    - Near Theo's result add: "Theo is a formula standing in for a friend. Only Who's real? with a real person counts toward the honest fool rate."
    - Keep the existing "Practice only" line. Do not change the scoring or `Math.random()` noise
    - _Requirements: 6.5, 6.6_
  - [ ] 14.2 Write `lib/play-copy.test.ts`, a source-contract test
    - The play page contains the Theo formula line
    - `BeTheHuman` and `BeTheFriend` do not call `updateStats` with any replacement counter. They may only update `soloRounds` and `soloFooled`
    - _Requirements: 6.5, 6.6_

- [ ] 15. Fix OI-3: inbox and draft use the canonical organ label
  - [ ] 15.1 Add `mouthLabel(mode)` to `lib/organs.ts` and use it
    - Return "ORGAN: MOUTH (GPT-5.4-MINI)" for `model` and "ORGAN: MOUTH (OFFLINE, STITCHED FROM YOUR PHRASES)" for `offline`, matching `.kiro/steering/voice-and-tone.md`
    - In `app/(app)/inbox/page.tsx` line 175 show the label in every stage, including suggest, and keep "suggested, unasked" as an extra tag next to it
    - In `app/(app)/draft/page.tsx` use the same helper so both screens agree
    - _Requirements: 4.13, 3.5_
  - [ ] 15.2 Write `lib/organ-label.test.ts`
    - `mouthLabel("model")` and `mouthLabel("offline")` return the two exact strings
    - The inbox page source uses `mouthLabel`, contains no "stand-in" and no bare "mouth", and renders the label for the suggest stage too
    - _Requirements: 4.13, 3.5_

- [ ] 16. Fix OI-4: mark demo rooms with a flag, not the host name
  - [ ] 16.1 Add the `demo` flag to the room data
    - Add `demo?: boolean` to `RoomPublic` in `lib/types.ts` first, then to the create request
    - In `lib/server/db.ts` add the column with `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false`, because `CREATE TABLE IF NOT EXISTS` will not add it to an existing table
    - Accept and store it in `lib/server/rooms.ts` and `lib/server/validate.ts`, return it in the public room, and do not log it with any text
    - _Requirements: 6.4_
  - [ ] 16.2 Use the flag in the client
    - Status 2 Dec: the lead fixed OI-4 on the client instead: `markDemoRoom` and `isDemoRoom` in `lib/store.ts` record demo rooms, and the room page no longer checks `hostName === "Mara"`. No server `demo` flag exists, so 16.1 and 16.3 stay open
    - In `app/(app)/play/page.tsx` `open()` send `demo: true` when the twin is the Demo_Twin
    - In `app/(app)/r/[code]/page.tsx` replace both `room.hostName === "Mara"` checks (lines 77 and 125) with `room.demo`
    - Pass `room.demo` to `countRoomReveals` in `lib/counters.ts`
    - _Requirements: 6.4_
  - [ ] 16.3 Write `lib/counters-demo.test.ts`
    - A room with `demo: true` changes no counter
    - A real user's room with `hostName: "Mara"` and no `demo` flag does count
    - The room page source no longer contains `hostName === "Mara"`
    - _Requirements: 6.4_

- [ ] 17. Fix OI-5: privacy line on the replacement card
  - [ ] 17.1 Add the line to `ReplacementCard` in `components/Replacement.tsx`
    - Add: "Computed on this device, from your own use of the twin only." in sentence case, near the closing paragraph
    - _Requirements: 8.8_
  - [ ] 17.2 Add a test to `lib/meter-copy.test.ts`
    - The card source contains the on-device sentence
    - _Requirements: 8.8_

- [ ] 18. Fix OI-6: one haunt store, remove `useHauntTier`
  - [x] 18.1 Switch `components/TwinMonitor.tsx` to `useHaunt()` from `lib/haunt.ts` and delete `components/useHauntTier.ts`
    - Status 2 Dec: done by the lead: `components/useHauntTier.ts` is deleted, `TwinMonitor` was removed with the CRT look, and `components/SpiritPortrait.tsx` uses `useHaunt()`
    - Confirm with the code search tool that nothing else imports `useHauntTier`
    - Leave `components/guess.module.css` alone, as design.md says no action is needed there
    - _Requirements: 11.1, 11.12_
  - [ ] 18.2 Write `lib/haunt-single-store.test.ts`
    - `components/useHauntTier.ts` does not exist
    - No file under `app/` or `components/` imports `useHauntTier`, and `components/TwinMonitor.tsx` imports `useHaunt`
    - _Requirements: 11.1, 11.12_

- [ ] 19. Fix OI-7: calm tier rule in `app/globals.css`
  - [ ] 19.1 Add the calm rule next to the existing off rule
    - Add `html[data-haunt="calm"] .flicker, html[data-haunt="calm"] .caret::after, html[data-haunt="calm"] .shake { animation: none; }`
    - Confirm `body::before` has no `@keyframes` or `animation`, so the raster is static by construction. If it has one, add it to the calm selector
    - Add a rule so state changes use a fade at the calm tier
    - _Requirements: 11.15_
  - [ ] 19.2 Add a test to `lib/haunt-css.test.ts`
    - The calm rule exists and names `.flicker`, `.caret::after` and `.shake`
    - `body::before` has no `animation` in the base or calm rules
    - _Requirements: 11.15_

- [ ] 20. Final checkpoint
  - Run `npm test` and `npm run typecheck`. Run `npm run fixtures` only if `lib/style.ts` or `lib/seed.ts` changed and the script exists.
  - Deploy a Vercel preview with `vercel deploy --yes` for a visual check, and do not run a local build.
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional property tests of existing requirements (1, 2). Haunt property tests (9.3 to 9.6) and all Fix tasks are not optional.
- OI-8 is closed in design.md (the reduced motion rule exists and is correct), so it has no Fix task. Task 11.4 verifies it with a test.
- Task 1.2 holds the commit message reason for `fast-check`, as `.kiro/steering/tech.md` requires.
- `npm run fixtures` is not in `package.json` today. Run it only when `lib/style.ts` or `lib/seed.ts` change.
- Tasks 4.1, 5.1, 6.1 and 4.6 refactor without changing behaviour. If a new test fails on existing behaviour, report it instead of changing the weights, thresholds or copy.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "3.1", "4.1", "5.1", "7.1"] },
    { "id": 2, "tasks": ["2.2", "3.2", "4.2", "4.3", "4.4", "4.6", "5.2", "6.1", "7.2"] },
    { "id": 3, "tasks": ["2.3", "3.3", "4.5", "5.3", "5.4", "6.2", "6.5", "6.7", "7.3"] },
    { "id": 4, "tasks": ["2.4", "3.4", "6.3", "6.6"] },
    { "id": 5, "tasks": ["2.5", "6.4"] },
    { "id": 6, "tasks": ["2.6"] },
    { "id": 7, "tasks": ["2.7"] },
    { "id": 8, "tasks": ["2.8"] },
    { "id": 9, "tasks": ["2.9"] },
    { "id": 10, "tasks": ["8"] },
    { "id": 11, "tasks": ["9.1"] },
    { "id": 12, "tasks": ["9.2"] },
    { "id": 13, "tasks": ["9.3"] },
    { "id": 14, "tasks": ["9.4"] },
    { "id": 15, "tasks": ["9.5"] },
    { "id": 16, "tasks": ["9.6"] },
    { "id": 17, "tasks": ["10"] },
    { "id": 18, "tasks": ["11.1", "11.2", "11.4", "11.5"] },
    { "id": 19, "tasks": ["11.3", "11.6"] },
    { "id": 20, "tasks": ["12"] },
    { "id": 21, "tasks": ["13.1", "14.1", "16.1", "17.1", "18.1", "19.1"] },
    { "id": 22, "tasks": ["13.2", "14.2", "15.1", "16.2", "17.2", "18.2", "19.2"] },
    { "id": 23, "tasks": ["15.2", "16.3"] },
    { "id": 24, "tasks": ["20"] }
  ]
}
```
