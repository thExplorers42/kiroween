# Implementation Plan

All tests go in `lib/fallback.test.ts` and run with `npm test` (no network). Mara's brief comes from `briefFor(twin, q, null, 14)` with the seed twin in `lib/seed.ts`. Do not edit `INCOMING` or existing assertions in the test file. The only source file changed by the fix is `lib/fallback.ts`.

- [ ] 1. Record the baseline fixture from the UNFIXED code
  - **IMPORTANT**: Do this BEFORE editing `lib/fallback.ts`. The original function is gone once the fix lands, so this file is the only record of its output.
  - Do not edit `lib/fallback.ts` in this task. Use a throwaway script run with `node --experimental-strip-types` (delete it afterwards) to call `fallbackDrafts(briefFor(twin, q, null, 14), q, n)` with Mara's brief and `n = 3`
  - Use a fixed corpus of NON-open messages (cases where `isBugCondition` is false):
    - Real invitations: "wanna get dinner tonight?", "are you around this weekend?", "let's get coffee", "what time are we meeting for dinner?", "where should we eat tonight?"
    - Sad news: "my cat died today", "i'm so tired and stressed", "so me and alex broke up"
    - Thanks, greeting and news: "Thanks so much for yesterday", "Hey", "I got the job!!"
    - Yes/no questions: "Are you coming to dinner tonight?", "can you cover for me tomorrow?", "can you bring your charger?"
    - Statements and context-match case: "lmaooo only if theres pizza", plus a few plain statements
  - Also record each message at `n = 1` and `n = 9` so the distinct-draft behavior is pinned
  - Write the result to `lib/__fixtures__/fallback-baseline.json` as `{ message, n, drafts }` entries in a fixed order
  - Confirm the file is stable by running the script twice and diffing the output
  - Commit nothing that changes `lib/fallback.ts`. Confirm with `git diff --stat lib/fallback.ts` that it is untouched
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [ ] 2. Write bug condition exploration test
  - **Property 1: Bug Condition** - Open questions are answered as the person
  - **CRITICAL**: This test MUST FAIL on unfixed code. Failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior. It will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate the bug exists
  - **Scoped PBT Approach**: The bug is deterministic, so scope the property to the concrete failing questions, then add a small generated set built from fixed word lists and a `mulberry32`-style seed inside the test file (no new dependency)
  - Bug Condition from design: `isOpenQuestion(incoming) AND NOT proposesJointPlan(incoming)`, where the original classifier returns `invite`, `sad`, `question` or `generic`
  - Add tests in `lib/fallback.test.ts` that call `fallbackDrafts` with Mara's brief and assert no draft is an invite reply ("down", "can't tonight", "send me the details"), a sympathy reply ("sending u so much love") or generic filler ("yeah i get that", "fair enough"), for:
    - "what did you have for dinner?" (observed: `['toast', "i'm genuinely down send me the details", "can't tonight\ni'm so tired\nanother day?"]`)
    - "which coffee place do you like?" (observed: opens with "i'm genuinely down send me the details")
    - "what are you doing tonight?" (observed: invite reply)
    - "what's the worst gift you've ever gotten" (observed: "sending u so much love call me if u want")
    - "describe your perfect sunday" (observed: "yeah i get that")
    - "what would you do with a free plane ticket" (observed: "fair enough\nwe'll see")
  - Add a test that runs every question in `FRIEND_QUESTIONS` and `SOLO_ROUNDS` from `lib/seed.ts` (none carry a "?" in `SOLO_ROUNDS`) through `fallbackDrafts` with Mara's brief and `n = 3`, asserting no invite or sympathy draft
  - Add a reuse test: when a brief example's text overlaps an open question above the threshold, that text is the first draft verbatim (use Mara's sunday and plane-ticket examples, and a small hand-built brief with an example that has no `context`)
  - Add a determinism and distinctness test: for open questions and `n` from 1 to 9, two calls return identical arrays with `n` distinct drafts
  - Add the "What do you think about the new album?" case with an empty `examples` list: 3 distinct, lowercase, non-invite drafts
  - Add edge cases: "you have to eat one meal forever, what" (no "?"), "ok so what's your comfort film", "rate my new haircut, honestly"
  - Run `npm test` on UNFIXED code
  - **EXPECTED OUTCOME**: The new tests FAIL (this is correct, it proves the bug exists). The existing tests still pass
  - Document the counterexamples found, for example "fallbackDrafts(mara, 'what did you have for dinner?', 3) returns an invite reply instead of Mara's own dinner words"
  - Mark the task complete when the tests are written, run, and the failures are documented
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

- [ ] 3. Write preservation property tests (BEFORE implementing the fix)
  - **Property 2: Preservation** - Non-open messages are unchanged
  - **IMPORTANT**: Follow the observation-first methodology. The observations are the entries recorded in task 1
  - Non-bug condition: `NOT isBugCondition(input)`, meaning invitations, sad news, thanks, greetings, good news, yes/no questions, statements and context-matched reuse
  - Add tests in `lib/fallback.test.ts` that load `lib/__fixtures__/fallback-baseline.json` and assert `fallbackDrafts` returns exactly the recorded drafts, in order, for every entry
  - Add named checks so a failure points at the broken requirement:
    - "wanna get dinner tonight?", "are you around this weekend?", "let's get coffee", "what time are we meeting for dinner?" still answer from the invite bank
    - "my cat died today", "i'm so tired and stressed", "so me and alex broke up" still get a sympathy reply
    - "Thanks so much for yesterday" and "Hey" keep thanks and greeting replies, and "I got the job!!" keeps its news reply
    - "Are you coming to dinner tonight?", "can you cover for me tomorrow?" and "can you bring your charger?" keep their yes/no or invite replies
    - "lmaooo only if theres pizza" still returns that text first through `context` reuse (`lexicalScore >= 0.45`)
  - Add a small property test that generates non-open messages from fixed word lists (statements, joint-plan invitations with and without "?", yes/no questions that start with an auxiliary, sad and news phrases) and asserts determinism and `n` distinct drafts. The exact-output comparison uses the fixture, because the original function is gone after the fix
  - Keep the existing tests in `lib/fallback.test.ts` unchanged. They cover casing, punctuation, shorthand, at most 20 words, no standalone "you" and the likeness average of at least 70
  - Run `npm test` on UNFIXED code
  - **EXPECTED OUTCOME**: The preservation tests PASS (this confirms the baseline behavior to preserve)
  - Mark the task complete when the tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [ ] 4. Fix for open questions answered with invite, sympathy or filler replies

  - [ ] 4.1 Implement the fix in `lib/fallback.ts`
    - Extend `Intent` with `"open"` and add `BANK.open` with 8 short, neutral first-person skeletons that avoid "you" and "your" and contain no invitation, sympathy or agreement to a plan, for example `["Honestly", "it depends on the day"]`, `["Hmm hard one", "give me a sec"]`, `["Ok I don't know", "ask me again later"]`, `["Honestly I'd have to think", "too many options"]`
    - Add module-private `isOpenQuestion(t)` and `proposesJointPlan(t)` using the patterns in the design. Work on the lowercased, trimmed message, do not require a "?", accept the optional lead-in, accept the trailing question word rule, and let imperatives (describe, rate, tell me about) skip the second-person check
    - In `classify`, keep the thanks check first and insert `if (isOpenQuestion(t) && !proposesJointPlan(t)) return "open"` right after it, before the sad, invite, news, greeting, yes/no and question checks. Edit no other branch
    - Declare `const OPEN_REUSE_MIN` next to the other constants, starting at 0.25
    - In `fallbackDrafts`, after the existing `context` reuse step and only when `intent === "open"`, take `brief.examples` with `text.length <= 240`, score each with `lexicalScore(incoming, e.text)`, keep scores at or above `OPEN_REUSE_MIN`, sort by score descending with a tie-break on `e.text`, and push the best `e.text.trim()` verbatim. Do not pass it through `restyle()`
    - For the open intent, build `banks` as `[BANK.open]` without appending `BANK.generic`
    - Leave `restyle`, `assemble`, `fnv`, `mulberry32`, `fallbackVoiceNotes`, the other banks and the exported signatures untouched. Do not edit `lib/types.ts`. Keep the rng construction before any intent-specific work so non-open intents consume the same random stream
    - Calibrate `OPEN_REUSE_MIN` against Mara's brief: choose the lowest value at which the dinner, sunday and plane-ticket questions reuse an overlapping example while no unrelated question in `FRIEND_QUESTIONS` or `SOLO_ROUNDS` reuses a clearly unrelated one. Record the final value and the margin in a comment
    - If the likeness average in the existing test falls below 70, shorten or replace the skeletons. Do not relax the threshold
    - _Bug_Condition: isBugCondition(input) where isOpenQuestion(input.incoming) AND NOT proposesJointPlan(input.incoming)_
    - _Expected_Behavior: classify returns "open"; first draft is the closest overlapping example verbatim, otherwise restyled BANK.open skeletons; no invite, sad or generic reply; deterministic with n distinct drafts_
    - _Preservation: invite, sad, thanks, greeting, news, yes/no, question and generic replies, context-matched reuse, exports and determinism are unchanged_
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [ ] 4.2 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Open questions are answered as the person
    - **IMPORTANT**: Re-run the SAME tests from task 2. Do NOT write new tests
    - The tests from task 2 encode the expected behavior. When they pass, the expected behavior is satisfied
    - Run `npm test`
    - **EXPECTED OUTCOME**: The task 2 tests PASS (confirms the bug is fixed)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

  - [ ] 4.3 Verify preservation tests still pass
    - **Property 2: Preservation** - Non-open messages are unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 3. Do NOT write new tests and do NOT regenerate `lib/__fixtures__/fallback-baseline.json`
    - Run `npm test`
    - **EXPECTED OUTCOME**: The task 3 tests PASS, and the existing tests in `lib/fallback.test.ts` still pass (confirms no regressions)
    - Confirm all drafts for non-open messages are byte-identical to the baseline fixture
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [ ] 5. Checkpoint - Ensure all tests pass
  - Run `npm test` and confirm every test passes
  - Run `npm run typecheck` and confirm it reports no errors
  - Run `npm run fixtures` and confirm `lib/__fixtures__/mara-profile.json` shows no diff, since `lib/style.ts` is untouched
  - Ask the user if questions arise
