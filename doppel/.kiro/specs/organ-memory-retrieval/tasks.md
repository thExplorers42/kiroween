# Implementation Plan

- [ ] 1. Shared vector helpers
  - [ ] 1.1 Write `quantize`, `dequantize` and `cosine` in `lib/retrieve.ts`
    - float32 scale header plus 256 int8 values, L2-normalise on dequantise
    - _Requirements: 1.3_
  - [ ] 1.2 Add round-trip and self-cosine tests to `lib/retrieve.test.ts`
    - _Requirements: 1.3, 3.6_

- [ ] 2. Embed route
  - [ ] 2.1 Add `embed(inputs)` to `lib/server/ai.ts` with the 10 s timeout and `dimensions: 256`
    - _Requirements: 1.1, 1.3, 2.1_
  - [ ] 2.2 Write `app/api/embed/route.ts`: validate, `limit(req, "embed")`, call, quantise, answer offline on any failure
    - Log route, mode, count and latency only
    - _Requirements: 1.1, 1.3, 2.1, 2.3, 2.4_

- [ ] 3. Client embedding queue
  - [ ] 3.1 Add `lexicalOnly?: boolean` to `Twin` in `lib/types.ts`
    - _Requirements: 2.2_
  - [ ] 3.2 Write `lib/embedQueue.ts`: batch by 96, context plus text input, write after each batch, skip embedded ids, cap at 2,000 newest
    - _Requirements: 1.1, 1.2, 1.4, 1.6_
  - [ ] 3.3 Handle 400 by splitting once, offline by switching to lexical mode, network error by one retry
    - _Requirements: 2.2, 2.3_
  - [ ] 3.4 Show "indexed n of m" on the feed screen and pulse the MEMORY organ
    - _Requirements: 1.5_

- [ ] 4. Ranking
  - [ ] 4.1 Write `rankByVector` with a per-session `Float32Array` cache
    - _Requirements: 3.1, 3.5_
  - [ ] 4.2 Write `rankByWords` with context weight 0.7 and text weight 0.3
    - _Requirements: 3.2_
  - [ ] 4.3 Write `pickExamples` with near-duplicate removal and the length-bucket spread for padding
    - _Requirements: 3.3, 3.4_
  - [ ] 4.4 Write `buildBrief` and tests: 6 to 24 examples, deterministic, context-first lexical ranking, 2,000 vector timing
    - _Requirements: 3.3, 3.5, 3.6_

- [ ] 5. Show what it remembered
  - [ ] 5.1 Add the "what it remembered" disclosure to the draft screen with similarity percentages and the right MEMORY label
    - _Requirements: 2.2, 4.1, 4.2_
