# Implementation Plan: Scam Backstage

## Overview

Build the Backstage screen in this order: static data and pure logic first (with property tests close to the code), then the screen, then styling and wiring into the existing app. The screen only renders values returned by `src/lib/backstage.ts` and copy from `src/data/backstage.ts`. `App.tsx` already defines the `backstage` screen id, the `console` frame class and `?skip=backstage`, and `Reveal.tsx` already navigates to it, so wiring is limited to mounting the new component.

Notes on the current repo: `package.json` has Vitest but no `fast-check`, no React Testing Library and no jsdom. Styles live in `src/styles/app.css` (there is no `tokens.css` yet), so Backstage tokens go there as custom properties.

## Tasks

- [x] 1. Add test tooling and static Backstage data
  - [x] 1.1 Add `fast-check` as a dev dependency
    - Run `npm install -D fast-check` so the property tests in tasks 2.x can run under `vitest run`
    - _Requirements: 6.14_

  - [x] 1.2 Create `src/data/backstage.ts` with citations and static copy
    - Define the `Citation` type and `CITATIONS` for `debruine2002`, `debruine2005` and `pankajakshan2026` with all fields (`id`, `authors`, `title`, `journal`, `year`, `volume`, `pages`, `doi`, `url`, `checked`), using the PubMed Central URLs from the requirements and `https://arxiv.org/abs/2512.16280`
    - Export `FACE_EXPLANATION` (lead, own-reading line "A con needs trust more than it needs attraction.", scope note that the studies used edited photographs in a lab and were not about scammers), limited to the findings the requirements list for each source
    - Export `STAGE_FLAG_IDS` (mirroring, love_bombing, isolation to `off_platform` and `secrecy`, emergency, money to `money_request` and `gift_cards`) as ids only, never copying `FLAGS` strings
    - Export `STAT_LABELS` and `PRECOGNITION_COPY` (staged-effect explanation, planned-in-advance explanation, `scriptedClaim` tied to `pankajakshan2026`, closing `mirroring` flag id)
    - Export the UI strings for the stage labels ("Script line", "Sent to you", "You reached this stage", "Not reached in your chat", "Script only, no profile detail"), the skipped-chat line, the external-link notice and the button labels
    - Use plain English, second person, no em dashes, no shaming wording
    - _Requirements: 3.5, 3.7, 3.8, 3.9, 3.10, 4.5, 4.6, 4.8, 4.10, 4.11, 5.4, 5.5, 5.6, 5.7, 5.8, 5.10, 6.12, 7.1, 7.2, 7.3, 7.4, 7.7, 8.14, 8.15_

- [x] 2. Implement Backstage logic in `src/lib/backstage.ts`
  - [x] 2.1 Implement `formatBuildTime(buildMs)`
    - Return `"under 1 s"` for non-finite or negative input, whole-number `ms` below 1000, and one-decimal `s` from 1000 up
    - _Requirements: 2.1, 2.2, 2.4, 6.4_

  - [x]* 2.2 Write property test for `formatBuildTime`
    - **Property 8: `formatBuildTime` renders a single correct bucket for every input**
    - **Validates: Requirements 2.1, 2.2, 2.4, 6.4**

  - [x] 2.3 Implement `getStageTimeline(profile, chat, beat)`
    - Define `StageSource`, `ReachedState`, `TimelineLine` and `StageTimelineEntry`
    - Import `STAGES`, `BEATS` and `Source` from `src/lib/beats.ts`; do not duplicate their strings
    - Use Actual_Lines (`from` is `them`, has `stage`, `kind` not `photo` or `finish`) in chat order when present, else the Scripted_Lines for that stage
    - Derive Stage_Reached from the last stage with an Actual_Line, else from `beat` (0 and 1 to mirroring, 2 to love_bombing, 3 to isolation, 4 to money); mark earlier stages `passed` and later stages `not_reached`
    - Keep the function free of clock, DOM, `window` and network access
    - _Requirements: 4.1, 4.3, 4.4, 4.10, 4.11, 4.12, 6.1, 6.7, 6.8, 6.11, 6.13, 9.5_

  - [x]* 2.4 Write property tests for `getStageTimeline`
    - **Property 2: Stage timeline is deterministic**
    - **Property 3: Stage timeline always has five non-empty, ordered entries**
    - **Property 4: Exactly one stage is reached, and every earlier stage is passed**
    - **Property 5: A stage shows Actual_Lines when they exist, otherwise Scripted_Lines**
    - Add one `fc.assert` block per property, at least 100 runs, with generators for `Profile`, `ChatMsg[]` and `beat`, and a comment tag naming each property
    - **Validates: Requirements 4.1, 4.3, 4.4, 4.10, 4.11, 6.1, 6.6, 6.7, 6.8, 9.5**

  - [x] 2.5 Implement `getPrecognition(chat)` and `getDetailCount(timeline)`
    - Use the same early-timestamp test as `Chat.tsx` for "Sent before your message"; a `finish` message that is precognitive counts toward `finished`
    - Count distinct `Source` values across all `uses` arrays for the Detail_Count
    - _Requirements: 2.5, 5.1, 5.2, 6.2, 6.3, 6.11_

  - [x]* 2.6 Write property tests for `getPrecognition` and `getDetailCount`
    - **Property 1: Finished, precognitive and sender counts are ordered**
    - **Property 6: Detail count is a bounded, consistent tally of sources in use**
    - **Validates: Requirements 6.2, 6.3, 6.5, 6.9**

  - [x] 2.7 Add a helper that builds the Source_Chip labels for a line
    - Return `sourceLabel(source, profile)` for each `uses` tag in tag order, so the component renders chips without composing labels itself
    - _Requirements: 4.7, 6.10_

  - [x]* 2.8 Write property test for Source_Chip labels
    - **Property 7: Every rendered Source_Chip label matches `sourceLabel` for a tag the line actually carries**
    - **Validates: Requirements 4.7, 6.10**

  - [x]* 2.9 Write example unit tests in `src/lib/backstage.test.ts`
    - Cover `getStageTimeline` for an empty (skipped) chat, a chat ending before `money`, and a chat that reaches `money`
    - Cover `getPrecognition` for no messages, one `finish` message, and out-of-order timestamps
    - Cover `formatBuildTime` for `0`, `999`, `1000`, `1999.6`, `NaN`, `-5` and `Infinity`
    - Assert that every `STAGE_FLAG_IDS` id exists in `FLAGS`
    - _Requirements: 4.13, 4.14, 4.15, 4.18, 6.14_

- [x] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Build the Backstage screen
  - [x] 4.1 Create `src/screens/Backstage.tsx` shell with the action bar
    - Read `profile`, `clone`, `chat`, `beat` and `buildMs` from `useStore()` and keep no local copy
    - Render one `h1` focused on mount (`tabIndex={-1}` and a ref), five `section` elements each with `aria-labelledby` and an `h2`, and a fixed bottom bar with the single primary button "See your Clone Report" (`go('report')`) and the "Back to the reveal" link (`go('reveal')`)
    - Memoize logic calls with `useMemo`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 6.15, 8.9, 8.10, 8.11, 8.12_

  - [x] 4.2 Implement the build stats section
    - Show "Built in" via `formatBuildTime` with "Measured on this device" (hidden when the value is the "under 1 s" fallback), "Public details used" from `getDetailCount`, "Photos uploaded" as 0, and "Your photo never left this device."
    - Render each stat as a labelled pair (`dl`/`dt`/`dd`) so a screen reader announces label then value
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_

  - [x] 4.3 Implement the face section
    - Render stranger (`STRANGER`, `self` 0), blend (`self` 0.62) and the user's own `<img>`, with visible captions "Stranger", "Blend", "You" and descriptive `alt` text
    - Render static only: no pointer-following, glitch or animation props
    - Show the explanation, the two attributed findings with year, author, journal and links, the scope note, and "Made on this device from your photo. Nothing was uploaded."
    - Add an `onError` handler that swaps the "You" thumbnail for a text placeholder without hiding the other sections; rely on the `UncannyFace` Canvas2D fallback for WebGL loss
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 7.1, 7.4_

  - [x] 4.4 Implement the playbook timeline section
    - Render an `ol` of five stages in `STAGES` order with `name` and `what`, the "Script line" or "Sent to you" label, the lines as plain text nodes (no `dangerouslySetInnerHTML`, no mirror styling), and Source_Chips with an icon shape plus text, or "Script only, no profile detail" when a line has no tags
    - Mark Stage_Reached with "You reached this stage" and `aria-current="step"`, and later stages with "Not reached in your chat", while still showing their Scripted_Lines
    - Show each stage's red flag names and "What to do" lines looked up from `FLAGS` through `STAGE_FLAG_IDS`
    - Add inline SVG icons for the chips (no icon pack) and mark decorative ones `aria-hidden="true"`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.11, 4.12, 4.13, 4.14, 4.15, 4.16, 4.17, 4.18, 6.13, 8.12_

  - [x] 4.5 Implement the precognition section
    - Show "{n} messages were stamped before yours." (singular for 1) and "{m} of them finished your sentence before you sent it.", or the skipped-chat line when there are none
    - Show the staged-effect and planned-in-advance explanations
    - Render the `pankajakshan2026` claim with its citation only when that citation exists and has a `checked` date; otherwise omit the sentence and its number
    - Finish with the `mirroring` name and "What to do" line from `FLAGS`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 7.5, 7.8_

  - [x] 4.6 Implement the citation list and external link behaviour
    - Render each citation link with `target="_blank"`, `rel="noopener noreferrer"` and adjacent text that the link leaves Unmatch
    - Add no network request, storage write, analytics or third-party script anywhere in the screen
    - _Requirements: 7.1, 7.6, 7.7, 9.1, 9.2, 9.3, 9.7_

- [x] 5. Style the control room and handle motion
  - [x] 5.1 Add Backstage styles and tokens to `src/styles/app.css`
    - Define control-room custom properties (near-black background, cold white text, one cool accent, no coral) and use them for all Backstage colours
    - Set body text to 17 px or larger, contrast of at least 7:1 for body text and 4.5:1 for other text, interactive targets of at least 48 by 48 px, and a visible focus ring of at least 3:1
    - Lay out cleanly at 390 px with no horizontal scroll, and keep the bottom bar fixed inside the device frame while content scrolls above it
    - _Requirements: 1.5, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.13_

  - [x] 5.2 Add section reveal motion with reduced-motion handling
    - Reveal each section with a fade and a rise of at most 12 px over at most 600 ms, with at most one scan effect that flashes no more than 3 times per second
    - Under `prefers-reduced-motion: reduce`, show all content at once with no entrance animation, no scan lines and no stat count-up
    - _Requirements: 8.7, 8.8_

- [x] 6. Wire Backstage into the app
  - [x] 6.1 Mount `Backstage` in `src/app/App.tsx`
    - Import and render the screen for `screen === 'backstage'`, keeping the existing `console` class, `data-wrong="5"` and `?skip=backstage` behaviour
    - Confirm `Reveal.tsx` still sets `screen` to `backstage` from "See how the con was built" and that `Report` is reached from the primary button
    - Confirm `startOver` clears `chat` and `beat` and revokes the photo object URL so the next visit shows Scripted_Lines
    - _Requirements: 1.1, 1.2, 1.4, 1.8, 9.6_

  - [ ]* 6.2 Write component tests for the screen
    - Add `jsdom` and `@testing-library/react` as dev dependencies and set the Vitest environment for the test file only
    - Cover one primary button and one secondary link, focus on the `h1`, labelled stat pairs, Face_Strip captions and `alt` text, the photo `onError` placeholder, `aria-current="step"` only on Stage_Reached, exact `FLAGS` strings on flag stages, the precognition claim present and omitted cases, citation link attributes, and reduced-motion on and off
    - Spy on `fetch`, `XMLHttpRequest`, `localStorage` and `sessionStorage` and assert zero calls through a full render and both button taps
    - _Requirements: 1.3, 1.6, 1.7, 2.8, 3.2, 3.3, 3.11, 4.10, 4.11, 4.13, 4.14, 4.15, 4.16, 4.17, 5.7, 5.8, 5.9, 7.6, 7.7, 8.7, 8.8, 9.1, 9.2, 9.3_

- [x] 7. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests validate the eight correctness properties in `design.md` and live in `src/lib/backstage.test.ts`
- Run tests once with `npm test` (`vitest run`), not in watch mode
- Requirements 7.5 and 7.8 are met by data and copy choices in tasks 1.2, 4.5 and 4.6: no scam-loss statistic is added, and each research claim is edited only together with its `checked` date

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.3"] },
    { "id": 2, "tasks": ["2.2", "2.5", "2.7"] },
    { "id": 3, "tasks": ["2.4", "2.6", "2.8"] },
    { "id": 4, "tasks": ["2.9"] },
    { "id": 5, "tasks": ["3"] },
    { "id": 6, "tasks": ["4.1"] },
    { "id": 7, "tasks": ["4.2"] },
    { "id": 8, "tasks": ["4.3"] },
    { "id": 9, "tasks": ["4.4"] },
    { "id": 10, "tasks": ["4.5"] },
    { "id": 11, "tasks": ["4.6"] },
    { "id": 12, "tasks": ["5.1"] },
    { "id": 13, "tasks": ["5.2"] },
    { "id": 14, "tasks": ["6.1"] },
    { "id": 15, "tasks": ["6.2"] },
    { "id": 16, "tasks": ["7"] }
  ]
}
```
