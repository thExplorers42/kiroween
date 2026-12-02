# Implementation Plan

## Overview

The Memory code already exists. These tasks pin its behaviour with tests, extract the pure logic that cannot be tested in place, and fix the five rule conflicts listed in the open issues of `design.md` (tasks 10 to 13).

## Tasks

- [ ] 1. Vector format tests
  - [ ] 1.1 Extend `lib/retrieve.test.ts` with a round trip over 200 seeded random vectors, cosine above 0.99
    - _Requirements: 3.5_
  - [ ] 1.2 Add cases for `DIMS` equal to 256, a zero vector through `quantize`, `dequantize` length and scale, and `cosine` with a zero vector and with unequal lengths
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.6, 3.7_

- [ ] 2. Lexical scoring tests
  - [ ] 2.1 Add cases for empty query and empty text returning 0, bounds 0 to 1, and the stop-word fallback when a set empties
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  - [ ] 2.2 Add cases for the trigram term, context beating text, and a metamorphic check that more shared words never score lower than none
    - _Requirements: 6.5, 6.6, 6.7_

- [ ] 3. Selection and brief tests
  - [ ] 3.1 Add `topK` cases for the 0.8 and 0.2 weighting, the 0.3 and 0.12 thresholds, and a sample with no vector scored lexically while others use vectors
    - _Requirements: 7.1, 7.2_
  - [ ] 3.2 Add `topK` cases for tie order by index, duplicate id and duplicate text skipping, fill order, `k` of 0, an empty twin, fewer distinct texts than `k`, and identical output over repeated calls
    - _Requirements: 7.3, 7.4, 7.5, 7.6, 7.7, 7.8_
  - [ ] 3.3 Add `briefFor` cases for 400 and 280 character cuts, missing `context`, no ids or vectors in the brief, and voice notes
    - _Requirements: 8.1, 8.2, 8.3_

- [ ] 4. Embed input parsing
  - [ ] 4.1 Create `lib/embedInputs.ts` with `parseEmbedInputs(body: unknown): string[]` that throws a plain error carrying the code, and call it from `app/api/embed/route.ts` in place of the inline checks
    - Keep the codes `inputs_invalid`, `inputs_count`, `input_too_long` and the 128,000 byte cap in the route
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_
  - [ ] 4.2 Write `lib/embedInputs.test.ts` for every code, the 1 and 96 limits, 600 and 601 characters, trimming, and the "." replacement
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

- [ ] 5. Embed route contract
  - [ ] 5.1 Write `lib/memory-contract.test.ts` that reads the source of `lib/server/ai.ts`, `lib/server/limit.ts` and `app/api/embed/route.ts` as text
    - Assert `dimensions: 256`, the 10,000 ms embed timeout, the row count mismatch error, and quantising each row
    - _Requirements: 2.1, 2.2, 2.3, 2.6_
  - [ ] 5.2 Assert in the same test that `modelConfigured()` is checked before `limitModel`, that a denied limit and a thrown error both return the offline result, and that every response goes through `json()`
    - _Requirements: 2.4, 2.5, 11.1_
  - [ ] 5.3 Assert the `CAPS` numbers 20, 300, 6000, 10 and 100 and the in-memory fallback in `lib/server/limit.ts`
    - _Requirements: 2.7, 2.8_
  - [ ] 5.4 Assert that the route stores nothing and that no field identifying the user is sent in the `embed()` request body
    - _Requirements: 11.2, 11.6_

- [ ] 6. Batching logic
  - [ ] 6.1 Create `lib/embedBatches.ts` with `MAX_EMBED`, `BATCH`, `MAX_CHARS`, `pickUnembedded` and `embedInBatches`, and make `embedAll` in `lib/client.ts` a wrapper that supplies `send`
    - _Requirements: 4.1, 4.2, 4.3_
  - [ ] 6.2 Write `lib/embedBatches.test.ts` for newest-800 selection, skipping embedded ids, 600 character truncation, batches of 96, and progress values
    - _Requirements: 4.1, 4.2, 4.3_
  - [ ] 6.3 Add cases for vectors stored by sample id with old vectors kept, and for stopping at the first offline, mismatched or throwing batch with earlier vectors kept
    - _Requirements: 4.4, 5.1, 5.2_

- [ ] 7. Feed page behaviour
  - [ ] 7.1 Import `MAX_EMBED` from `lib/embedBatches.ts` in `app/(app)/feed/page.tsx`, use `pickUnembedded`, and embed `x.text` only
    - _Requirements: 4.1, 4.2_
  - [ ] 7.2 Keep the "Memory: embedding d of n" progress line and the `using("memory", ...)` wrapper, and store each returned vector under its sample id before `saveTwin`
    - _Requirements: 4.4, 4.5, 4.7_
  - [ ] 7.3 Check `add()` keeps the newest 2,000 pending samples and drops texts already present
    - _Requirements: 4.6_
  - [ ] 7.4 Check the build saves the twin after an offline stop, retries `saveTwin` without vectors on a full store, and shows the storage error when even that fails
    - _Requirements: 5.2, 5.3, 5.4_

- [ ] 8. Query embedding and brief sizes
  - [ ] 8.1 Check `briefWithMemory` embeds the incoming message cut to 600 characters only when `twin.vectors` has a key, and ranks lexically otherwise
    - _Requirements: 9.1, 9.2_
  - [ ] 8.2 Check `embedOne` returns `null` on an offline answer or a thrown error, and that the demo twin from `getDemoTwin()` ranks lexically
    - _Requirements: 9.3, 9.5_
  - [ ] 8.3 Check the default `k` of 14 in `briefWithMemory`, `k` of 20 with the fixed query in `app/(app)/play/page.tsx`, and an empty query with `k` of 20 in `describeVoice`
    - _Requirements: 8.4, 8.5, 8.6_

- [ ] 9. Draft page disclosure
  - [ ] 9.1 Check the memory disclosure is closed by default, shows the example count, and lists each example with its context cut to 90 characters
    - _Requirements: 10.1_
  - [ ] 9.2 Check the MEMORY organ lights while `embedOne` and `embedAll` wait
    - _Requirements: 10.5_
  - [ ] 9.3 Check `wipeAll()` in `lib/store.ts` removes the twin with its vectors, using a `doppel-qa` walk at 390 px
    - _Requirements: 11.5_

- [ ] 10. Fix: label the retrieval mode on the draft screen
  - [ ] 10.1 Add `MemoryMode` and `briefWithMemoryMode` to `lib/client.ts`, keep `briefWithMemory` as a wrapper, and add `memoryMode` to `DraftResult` in both the model and the browser fallback branches of `draft()`
    - _Requirements: 10.2_
  - [ ] 10.2 Render the Memory_Label under the disclosure button in `app/(app)/draft/page.tsx` in a `.label` element, "Fig. 3 · Memory, embeddings" or "Fig. 3 · Memory, word overlap"
    - _Requirements: 10.2_
  - [ ] 10.3 Cover both labels in a `doppel-qa` walk, using the demo twin for word overlap
    - _Requirements: 10.2_

- [ ] 11. Fix: keep the Memory notices readable on the feed screen
  - [ ] 11.1 Add `memoryNote` state to `app/(app)/feed/page.tsx`, set it when `embedAll` returns offline and when `saveTwin` returns `droppedVectors: true`, and keep it separate from the `building` line
    - _Requirements: 10.3, 10.4_
  - [ ] 11.2 When `memoryNote` is set, skip `router.push` and show the note in a `role="status"` block with the Memory_Label and a "See the anatomy" link to `/anatomy?new=1`
    - _Requirements: 10.3, 10.4_

- [ ] 12. Fix: log only the error name and status
  - [ ] 12.1 Add `FoundryError` with a `status` field to `lib/server/ai.ts` and throw it from `foundryFetch`
    - _Requirements: 11.3_
  - [ ] 12.2 Replace the `e.message` logging in `app/api/embed/route.ts` with one line of route, mode, status, `err.name`, reason, count and latency in milliseconds
    - Status 2 Dec: the route now logs `errKind(e)` (error name and status, no message). The other fields in the line (route, mode, reason, count, latency) are not added yet
    - _Requirements: 11.3, 11.4_
  - [ ] 12.3 Change `handle()` in `lib/server/http.ts` to log `e.name` only, and extend `lib/memory-contract.test.ts` to fail on any `.message` in the embed path logs
    - Status 2 Dec: `handle()` now logs `errKind(e)`, the error name and status only. The contract test is not written yet
    - _Requirements: 11.3, 11.4_

- [ ] 13. Fix: survive a corrupt stored vector
  - [ ] 13.1 Wrap the `dequantize` calls in `topK` in `lib/retrieve.ts` with `try`/`catch`, treat a length other than `DIMS` as unusable, and score the affected sample or the whole query lexically
    - Status 2 Dec: requirement 9.4 is met a different way: `briefWithMemory` in `lib/client.ts` catches a failure in `briefFor` and retries with word matching. `topK` itself is unchanged, so one bad vector drops the whole query to lexical ranking
    - _Requirements: 9.4_
  - [ ] 13.2 Add tests to `lib/retrieve.test.ts` for invalid base64 on one sample, a wrong length vector, and an invalid query vector, each still returning a full brief
    - _Requirements: 9.4_

- [ ] 14. Checkpoint
  - [ ] 14.1 Run `npm test` and `npm run typecheck`, then confirm every criterion in `requirements.md` appears in a task above
    - _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1, 6.1, 7.1, 8.1, 9.1, 10.1, 11.1_

## Notes

- Tests run with `npm test` in Node strip-types mode, so new `lib/*.ts` files import with the `.ts` extension and carry no `"use client"` or `server-only`.
- Files under `lib/server/` import `server-only`, so the contract test reads them as text.
- Tasks 10 to 13 are the Fix tasks for the open issues 1 to 5 in `design.md`.
- Run `npm run fixtures` only if `lib/style.ts` changes. These tasks do not touch it.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "2.1", "2.2", "3.1", "3.2", "3.3", "4.1", "5.1", "5.2", "5.3", "5.4", "6.1", "10.1", "12.1", "13.1"] },
    { "id": 1, "tasks": ["4.2", "6.2", "6.3", "7.1", "7.2", "7.3", "7.4", "8.1", "8.2", "8.3", "9.1", "9.2", "9.3", "10.2", "12.2", "13.2"] },
    { "id": 2, "tasks": ["10.3", "11.1", "12.3"] },
    { "id": 3, "tasks": ["11.2"] },
    { "id": 4, "tasks": ["14.1"] }
  ]
}
```
