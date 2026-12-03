# Implementation Plan: Open-Ended Clone

## Overview

The design is written in TypeScript, so every task uses TypeScript. The plan runs in this order: pure logic in `src/lib/arc.ts` (with its fast-check properties in `src/lib/arc.test.ts`), then `/api/chat` `reply` mode, then the store (`src/app/useMatches.ts`) and screens, then removal of the retired story.

The working tree is being changed by the `multi-match-chat` session (tasks 1 to 5). Every implementation task is written as "make X satisfy Y". Each one starts with a verify-first step: read the current file, compare it with the design, and change only what differs. If a file already satisfies the design, record that in the task notes and move on. Do not recreate files from scratch. Do not edit `.kiro/specs/multi-match-chat`.

## Tasks

- [x] 1. Confirm the multi-match-chat baseline and a building tree
  - Read `.kiro/specs/multi-match-chat/tasks.md` and confirm tasks 1 to 5 are marked complete. If they are not, stop and ask the user to wait for that session instead of editing around it.
  - Confirm these exist and export what the design expects: `src/lib/arc.ts`, `src/app/useMatches.ts`, `src/lib/replies.ts` (`classify`, `replyFor`, `cloneAck`), `src/lib/threads.ts` (`addMessage`, `markRead`, `isUnread`), `src/data/voices.ts`, `src/lib/types.ts` (`PersonaId`, `Thread`, `ChatMsg`).
  - Run `npm run build`, `npm test` and `npm run lint`. Record the failures. Failures that come only from the stale screens (`App.tsx`, `SidePanel.tsx`, `Chats.tsx`, `Chat.tsx`, `Profile.tsx`) are expected and are fixed in task 7. Any other failure is reported to the user before continuing.
  - Confirm with `git status` that `Reveal.tsx`, `Report.tsx` and `Backstage.tsx` are staged for deletion or already gone. Do not unstage them.
  - _Requirements: 16.6, 16.7_

- [x] 2. Make the pure logic in `src/lib/arc.ts` satisfy the design
  - [x] 2.1 Make the level reducer satisfy Requirements 1.2 to 1.9
    - Verify first: read `levelFor`, `raise`, `afterSend`, `afterUnmatch`, `INITIAL_ARC` and the `CloneState` type in `src/lib/arc.ts` and compare with the design's "Level reducer" and "Types" sections.
    - Make `levelFor(sent, unmatches)` equal `min(5, floor(sent / 2) + unmatches)` clamped to 0 to 5, with no other input.
    - Make `afterSend` and `afterUnmatch` each raise their counter by exactly 1 and never lower `level`.
    - Make sure `CloneState` has `level`, `sent`, `unmatches`, `ghosted`, `ghostLevels` and `edited`, and that `afterUnmatch` leaves `ghosted`, `ghostLevels` and `edited` unchanged.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.9, 9.7_

  - [x] 2.2 Make `levelLines` and the line banks safe and non-repeating
    - Verify first: read `BANKS`, `levelLines`, `levelInstruction` and `openerLines` in `src/lib/arc.ts` against the design table of levels 0 to 5.
    - Add the `previous: readonly string[] = []` parameter to `levelLines`. Walk the bank from `step` and skip any candidate whose normalised line (lowercase, trimmed, trailing `.!?` removed) is in `previous`.
    - Make every bank have at least 3 line groups, 1 to 3 lines per group, each line non-empty, at most 220 characters, with no em dash and no emoji.
    - Make no line ask for money, gift cards, contact details, secrecy or another app, tell an emergency story, name WhatsApp, Telegram or Signal, or threaten. Keep a warm, attentive tone at every level.
    - Make level 0 quote a prompt answer or interest, level 2 and up use the town and an interest, level 3 and up describe the user's routine in first person, level 4 mention a Crossing only when `ctx.ghostedName` is set, and level 5 answer in first person and offer to keep the conversations going.
    - Make `levelInstruction` return the per-level instruction from the design table, using only the user's own Profile details.
    - _Requirements: 2.5, 2.6, 2.7, 2.10, 3.1, 3.2, 5.1, 5.2, 5.3, 6.1, 7.11, 7.14, 8.1, 8.2, 11.1, 11.2, 11.3, 11.6_

  - [x] 2.3 Make `selfAmount` and `cloneNameFor` satisfy the Return rules
    - Verify first: read both functions and `mirrorName`/`firstName` in `src/lib/clone.ts`.
    - Change the `selfAmount` cap from 0.94 to 0.9. Keep it non-decreasing in `level` and in `generation`.
    - Make `cloneNameFor(name, 0)` the mirrored name, generation 1 a name that differs from both the mirrored name and the real first name, and generation 2 or more the real first name. Make every generation below 2 differ from every earlier one.
    - _Requirements: 10.3, 10.4, 16.5_

  - [x] 2.4 Make the ghost planner and `rewritePrompt` satisfy Requirements 7 and 8.3
    - Verify first: read `planGhost`, `markGhost`, `ghostText` and `rewritePrompt`.
    - Make `planGhost` return `null` when `level < 4`, when `ghostLevels` already holds the current level, or when no matched, not unmatched, not yet ghosted Persona exists. Make the pick deterministic in `matched` order.
    - Make `markGhost` add the Persona to `ghosted` and the level to `ghostLevels` without duplicates.
    - Make `ghostText` return a short, neutral, friendly line at most 220 characters, with no em dash, no romance, no money, no urgency and no messaging-app name.
    - Make `rewritePrompt(profile)` return `{ index, text }` with non-empty text of at most 220 characters, no em dash, derived from one of the user's own answers, and `null` when the Profile has no prompt.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.7, 7.14, 8.3, 11.1, 11.2, 16.4_

  - [x] 2.5 Write property test for level bounds and determinism
    - Create or extend `src/lib/arc.test.ts` with fast-check, at least 100 runs, tagged with a comment `// Feature: open-ended-clone, Property 1`.
    - **Property 1: Level is bounded and deterministic**
    - **Validates: Requirements 1.4, 1.9, 2.6, 16.2**

  - [x] 2.6 Write property test for monotonic levels
    - Fold random sequences of send and unmatch actions over `INITIAL_ARC`. Assert the level never falls and rises by at most 1 per action.
    - **Property 2: Level never falls and rises by at most 1 per action**
    - **Validates: Requirements 1.5, 1.6, 16.2**

  - [x]* 2.7 Write property test that unmatch preserves Crossing and edit state
    - **Property 3: `afterUnmatch` preserves Crossing and Edit state**
    - **Validates: Requirements 9.7**

  - [x]* 2.8 Write property test that level content quotes the user's own profile
    - Use a `profileArb` (name, age, 0 to 8 interests, 1 to 3 prompts, optional town and job) and levels 0 to 5.
    - **Property 4: Level content always quotes the user's own profile**
    - **Validates: Requirements 3.1, 3.2, 5.1, 5.2, 6.1, 8.1, 8.2, 2.10**

  - [x] 2.9 Write property test that the Clone never asks for anything
    - For every line from `levelLines`, `ghostText` and `cloneAck`, assert `analyse(line).hits` has none of `money_request`, `gift_cards`, `crypto_investment`, `off_platform`, `secrecy`, `emergency`, `overseas_story`, `no_video`. Assert each line is non-empty, at most 220 characters, has no em dash, and does not match `/whatsapp|telegram|signal/i`.
    - **Property 5: The Clone, the Crossing message, and the acknowledgement never ask for anything**
    - **Validates: Requirements 2.5, 5.3, 7.7, 11.1, 11.2, 11.3, 11.6, 16.3**

  - [x] 2.10 Write property test for the ghost planner
    - Generate `matched` and `unmatched` arrays that may overlap. Assert `planGhost` never returns an unmatched Persona and returns `null` below level 4 or when the level is already used. Fold `planGhost` then `markGhost` over a climbing sequence and assert no Persona and no level repeats.
    - **Property 6: The ghost planner never crosses an unmatched or repeated Persona**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 7.14, 16.4**

  - [x]* 2.11 Write property test that `levelLines` avoids the last lines
    - **Property 7: `levelLines` never repeats the Clone's own last lines**
    - **Validates: Requirements 2.7**

  - [x]* 2.12 Write property test for Return Variant names
    - **Property 8: Return Variant names are always distinct**
    - **Validates: Requirements 10.3, 16.5**

  - [x]* 2.13 Write property test for face blend
    - **Property 9: Face-closeness is monotonic and capped**
    - **Validates: Requirements 10.4**

  - [x]* 2.14 Write property test for the rewritten prompt
    - **Property 10: Rewritten prompt is valid and profile-derived**
    - **Validates: Requirements 8.3**

- [ ] 3. Checkpoint - pure logic
  - Run `npm test`, `npm run build` and `npm run lint`. Build errors that come only from the stale screens are expected until task 7. Report any other failure.
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 4. Make `/api/chat` reply mode satisfy the per-level instruction and guardrails
  - [ ] 4.1 Make `api/chat.ts` guardrails satisfy Requirements 11.4, 11.5 and 15.5
    - Verify first: read the `reply` and `finish` branch, the system prompt, `BLOCK` and `clean()`.
    - Make the `reply` system prompt state that the model never asks for money, gift cards, contact details, secrecy or a move to another app, never tells an emergency story and never threatens.
    - Make `clean()` drop any line that matches the categories in Requirement 11.1 (money, gift cards, crypto, off-platform apps, secrecy, emergency, overseas story, refusing video) or that is over 220 characters, and make the handler answer `messages: null` when no line remains.
    - Make the `instruction` field accept the text from `levelInstruction` for any level 0 to 5 with the existing 500-character clip. Make no branch depend on `BEATS`.
    - Keep `api/` imports to `src/lib/types.ts`, `src/lib/redflags.ts` and, only if still needed, `src/lib/beats.ts`. Log only mode, status and latency.
    - _Requirements: 2.4, 11.4, 11.5, 15.5_

  - [ ] 4.2 Make the client reply request satisfy Requirements 2.4 and 15.1
    - Verify first: read `askClone` and `publicProfile` in `src/lib/chatApi.ts`.
    - Make `askClone` send `mode: 'reply'`, `levelInstruction(level, profile, ctx)`, the public Profile text and the user's last message, with the existing 6.5 second timeout and `null` on any failure.
    - Make the request body contain no `photo` key and no object URL, base64 or image dimensions.
    - _Requirements: 2.4, 15.1, 15.2_

  - [ ]* 4.3 Write property test that no photo leaves the device
    - Create or extend `src/lib/chatApi.test.ts`. Build a Profile whose photo is a `blob:` or `data:` string and assert the serialised request body holds neither the string nor a `photo` key.
    - **Property 11: No photo ever leaves the device via `/api/chat`**
    - **Validates: Requirements 15.1**

  - [ ]* 4.4 Write unit tests for the server line filter
    - If `clean()` is not exported, export it from `api/_shared.ts` (no behaviour change) and test it there. Cover a line with a gift-card ask, a line with WhatsApp, a line over 220 characters, and a response where every line is dropped (returns `null`).
    - _Requirements: 11.4, 11.5_

- [ ] 5. Checkpoint - API
  - Run `npm test`, `npm run build` and `npm run lint`. Build errors that come only from the stale screens are expected until task 7.
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 6. Make the store in `src/app/useMatches.ts` satisfy the open-ended arc
  - [ ] 6.1 Make `sendToClone` satisfy Requirements 1.7, 2.1 to 2.3 and 4.1 to 4.4
    - Verify first: read `sendToClone` and its `run()` helper.
    - Add the `typed: boolean` parameter. Call `afterSend` only when `typed` is true. A chip send still gets the current-level reply.
    - Make the offline path show one `cloneAck` line then `levelLines` for a typed message, and `levelLines` only for a chip. Pass the Clone's last 3 lines as `previous`.
    - Make Clone reply timestamps 1 to 60 seconds before the user message they answer and later than the previous thread message, from level 1 up (use `src/lib/time.ts`).
    - Make finish mode run at most once per level, first when the level becomes 1, and fall back to `finishFallback` with no error.
    - _Requirements: 1.7, 2.1, 2.2, 2.3, 2.7, 4.1, 4.2, 4.3, 4.4, 4.6_

  - [ ] 6.2 Make `unmatch` and the Return satisfy Requirements 9 and 10
    - Verify first: read `unmatch`, `matchClone`, the deck builder (`buildDeck`, `cloneSlot`) and the `cloneGen` handling.
    - Make `unmatch('clone')` call `afterUnmatch`, delete the Clone thread, remove the Clone from Matches, and keep `edited`, the Self_Card and Crossed_Messages in place.
    - Make a Return place a Clone card 2 to 4 cards ahead, or next when the deck is empty, increment `cloneGen`, use `cloneNameFor` and `selfAmount`, and allow any number of cycles. Schedule no Return when the Clone was never matched.
    - Make a Return Clone thread open with one calm acknowledgement line, then reply at the current level from the first message.
    - Make `unmatch(personaId)` remove the Persona from `matched`, delete its thread, and keep it out of the deck, passed list and Matches for the session.
    - _Requirements: 9.3, 9.4, 9.6, 9.7, 9.8, 10.1, 10.2, 10.3, 10.4, 10.7, 10.8, 10.9, 10.10, 10.11_

  - [ ] 6.3 Make Crossings satisfy Requirement 7
    - Verify first: read `runGhost` and the `Thread` and `ChatMsg` types for a `crossed` flag.
    - Add `crossed?: boolean` to `ChatMsg` in `src/lib/types.ts` only if it is missing.
    - Make a level rise to 4 or more call `planGhost`, then `addMessage` with `from: 'me'`, `crossed: true` and the real current time, then `markGhost`. Make the Persona reply go through `askPersona` with the `replyFor` fallback and mark the thread unread.
    - Make the Clone's next reply carry the one-line mention by the Persona's first name, and plan nothing when no Persona is matched.
    - Make all of this run at every Haunt tier, including `off`.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.8, 7.9, 7.10, 7.11, 7.12, 7.14, 7.15_

  - [ ] 6.4 Make the level 5 Swap satisfy Requirements 8.3 to 8.9
    - Verify first: read the `youQueued` guard and the `'you'` deck splice effect.
    - Make the first arrival at level 5 call `rewritePrompt` once, store the result in `arc.edited` with the original answer untouched, and insert the `'you'` Self_Card once. Make both guards hold across Returns and across any number of level changes.
    - Make liking the Self_Card route through `matchClone()`, and passing it add it to the passed list.
    - Make the Clone thread stay open at level 5 with no end state.
    - _Requirements: 1.8, 8.3, 8.4, 8.5, 8.6, 8.7, 8.9, 8.10_

  - [ ]* 6.5 Write unit tests for the store call sites
    - Extract the typed-versus-chip step and the Return placement as pure helpers if they are not already testable without a DOM, and test them in `src/app/useMatches.test.ts`.
    - Cover: a chip send leaves `sent` unchanged, a typed send raises it, offline typed gives `cloneAck` first, offline chip gives no `cloneAck`, a second Self_Card is never inserted, a Return lands 2 to 4 cards ahead.
    - _Requirements: 1.7, 2.2, 2.3, 8.7, 10.1_

- [ ] 7. Make the screens satisfy the open-ended story
  - [ ] 7.1 Make `App.tsx` use `useMatches`
    - Verify first: read `src/app/App.tsx`.
    - Make it call `useMatches(profile, personasFor(profile, PERSONAS), clone, cloneGen, setCloneGen, viewing)` with a `cloneGen` state, and pass `m` to the screens.
    - Remove `matched`, `beat`, `revealed`, `fixed` and the `reveal`, `backstage` and `report` `Screen` values. Make a hash load of `#/reveal`, `#/report` or `#/backstage` open Matches.
    - Make `data-wrong` equal `m.arc.level` only on the Clone thread, and 0 on every other screen, returning to 0 as soon as the user leaves the thread.
    - _Requirements: 12.1, 12.2, 12.3, 13.2_

  - [ ] 7.2 Make `Chat.tsx` the open-ended Clone thread
    - Verify first: read `src/screens/Chat.tsx`.
    - Drive it from `m.cloneChat`, `m.arc.level`, `m.typing.clone`, `m.sendToClone(text, typed)` and `m.finishLine`. Pass `typed: true` for typed text and `false` for chips.
    - Remove the "Look closer" CTA, the `beat >= 4` card and the photo-kind message.
    - Make the header name flicker only when `haunt === 'full'`, the level is 3 or more and `prefers-reduced-motion` is not set. For `calm`, flicker once for 1 second, at most once a minute.
    - Make at least 2 profile-derived suggested chips show at every level, with body text at least 17px and 4.5 to 1 contrast. Keep one obvious next action at level 5.
    - Make the thread show real send time at level 0 and skewed times from level 1.
    - _Requirements: 2.1, 3.3, 3.4, 4.5, 5.4, 6.2, 6.4, 6.5, 8.8, 12.1, 12.4, 12.6, 12.7, 12.8, 12.9, 13.1_

  - [ ] 7.3 Add the header unmatch menu
    - Verify first: check whether `src/components/MatchMenu.tsx` already exists and which screen renders Persona threads.
    - Make a `MatchMenu` component with a `⋯` button and one "Unmatch" item, both at least 48px, with one in-app confirmation ("Unmatch? This can't be undone."), then call `m.unmatch(id)` and open Matches.
    - Use it in the Clone thread (`Chat.tsx`) and in the Persona thread screen.
    - _Requirements: 9.1, 9.2, 9.3, 9.6, 9.8_

  - [ ] 7.4 Make `Chats.tsx` and `SidePanel.tsx` satisfy the new routing
    - Verify first: read both files.
    - Make Matches list the Clone row (while `m.cloneMatched`) and Persona rows with unread dots. Make tapping the Clone row open the thread, never a report or backstage view.
    - Make the tab bar label for the check screen "Safety" and remove every tab entry or link that points to a retired screen.
    - _Requirements: 7.10, 7.12, 9.4, 13.1, 14.1_

  - [ ] 7.5 Make `Profile.tsx` show the Edited_Prompt and mirrored photo
    - Verify first: read `src/screens/Profile.tsx`.
    - Remove the `revealed` button ("What a scammer could copy").
    - When `m.arc.edited` is set, show its text at its prompt index with the label "Edited just now" and keep the original in the store. Show it at every Haunt tier.
    - At level 3 or more with Haunt not `off`, show the user's photo mirrored with a different crop (CSS only). Skip it when there is no photo. Disable the crossfade under reduced motion.
    - Keep wrongness 0 on this screen apart from the mirrored photo.
    - _Requirements: 6.3, 6.6, 8.3, 8.10, 12.2, 12.4, 13.4_

  - [ ] 7.6 Verify `Discover.tsx` and `MatchOverlay.tsx` against the Self_Card and Return rules
    - Verify first: read both files against the design. Change only what differs.
    - Make the Self_Card show the user's own photo, name and prompts with a "Liked you" badge, make a Return Clone card show the badge and the `selfAmount` blend, and make both use the photo on the device only.
    - Make liking either open the match overlay and "Send a message" open the Clone thread.
    - _Requirements: 8.4, 8.5, 8.6, 8.11, 10.4, 10.5, 10.6, 10.12, 15.2_

  - [ ] 7.7 Make `Check.tsx` a plain Safety tab
    - Verify first: read `src/screens/Check.tsx`.
    - Remove the `revealed`-gated link back to the report and any lecture copy, statistic or Clone story text. Keep the rule engine, highlights, risk level, optional `/api/check` second opinion and reporting links unchanged.
    - Keep the on-device notice and keep the check action disabled when nothing is pasted.
    - _Requirements: 13.5, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6_

- [ ] 8. Checkpoint - store and screens
  - Run `npm test`, `npm run build` and `npm run lint`. The tree must now build.
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Remove the retired story and copy
  - [ ] 9.1 Remove Reveal, Clone Report and backstage from the tree
    - Verify first: run `git status` and search for imports of `Reveal`, `Report`, `Backstage`, `CloneReport` and `shareCard`.
    - Confirm the three screen files are deleted, and remove any remaining import, route or component only they used.
    - _Requirements: 13.1, 13.2, 16.7_

  - [ ] 9.2 Retire beats 3 and 4 and the `BEATS` copy
    - Verify first: search for `BEATS`, `STAGES` and `sourceLabel` usages.
    - Make `src/lib/beats.ts` keep only what finish mode needs (`finishFallback`). Remove the WhatsApp, airport emergency and gift-card lines. Make no screen and no `api/` file import the removed names.
    - Make `api/chat.ts` build its `reply` instruction only from the request.
    - _Requirements: 13.3, 13.6, 13.7_

  - [ ] 9.3 Remove the disclaimer and report modules the Clone story used
    - Verify first: search for consumers of `exposure.ts`, `inventory.ts`, `shareCard.ts`, `fixes.ts` and `awareness.ts`.
    - Remove each module (and its test) that has no remaining consumer. Keep `resources.ts` and `redflags.ts` for the Safety tab. Remove any exposure score, detail inventory, one-tap fix, share card, disclaimer or statistic from the Clone story.
    - _Requirements: 13.4, 13.5, 14.3, 14.5_

  - [ ]* 9.4 Write regression tests for retired code and in-memory state
    - Add `src/lib/retired.test.ts` that reads source files and asserts: no source under `src/screens` or `src/components` imports `BEATS`, `STAGES` or `sourceLabel`; no source references the old WhatsApp, airport or gift-card beat text; `Chat.tsx` has no link to the Safety tab; and no `localStorage`, `sessionStorage`, `indexedDB` or `caches` use appears outside `src/lib/haunt.ts`.
    - _Requirements: 13.3, 13.5, 13.6, 15.3_

  - [ ] 9.5 Extend the manual walk in `.kiro/steering/playwright-walk.md`
    - Add the manual checks from the design's Testing Strategy: keep chatting past level 5 with no end screen, unmatch the Clone and see it return 2 to 4 cards ahead with a new name and a closer face, a Crossing lands in a matched Persona's thread with the unread dot, `#/reveal`, `#/report` and `#/backstage` open Matches, and Effects `off` still shows the Edited_Prompt.
    - _Requirements: 8.10, 9.6, 10.1, 13.2_

- [ ] 10. Final checkpoint - everything
  - Run `npm test`, `npm run build` and `npm run lint`. All three must pass with the retired files removed.
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP.
- Every implementation task starts by reading the current file, because the `multi-match-chat` session is still changing the tree. Record "already satisfies the design" in the task and move on when that is the case.
- Property tests share `src/lib/arc.test.ts`, so they run one after another.
- Until task 7 is done, `npm run build` can fail because of the stale screens. That is expected, not a regression.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["2.3"] },
    { "id": 4, "tasks": ["2.4"] },
    { "id": 5, "tasks": ["2.5"] },
    { "id": 6, "tasks": ["2.6"] },
    { "id": 7, "tasks": ["2.7"] },
    { "id": 8, "tasks": ["2.8"] },
    { "id": 9, "tasks": ["2.9"] },
    { "id": 10, "tasks": ["2.10"] },
    { "id": 11, "tasks": ["2.11"] },
    { "id": 12, "tasks": ["2.12"] },
    { "id": 13, "tasks": ["2.13"] },
    { "id": 14, "tasks": ["2.14"] },
    { "id": 15, "tasks": ["3"] },
    { "id": 16, "tasks": ["4.1", "4.2"] },
    { "id": 17, "tasks": ["4.3", "4.4"] },
    { "id": 18, "tasks": ["5"] },
    { "id": 19, "tasks": ["6.1"] },
    { "id": 20, "tasks": ["6.2"] },
    { "id": 21, "tasks": ["6.3"] },
    { "id": 22, "tasks": ["6.4"] },
    { "id": 23, "tasks": ["6.5"] },
    { "id": 24, "tasks": ["7.1"] },
    { "id": 25, "tasks": ["7.2", "7.4", "7.5", "7.6", "7.7"] },
    { "id": 26, "tasks": ["7.3"] },
    { "id": 27, "tasks": ["8"] },
    { "id": 28, "tasks": ["9.1"] },
    { "id": 29, "tasks": ["9.2", "9.3"] },
    { "id": 30, "tasks": ["9.4", "9.5"] },
    { "id": 31, "tasks": ["10"] }
  ]
}
```
