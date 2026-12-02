# Requirements Document

## Introduction

The MEMORY organ lets the twin answer the way the user answered before. It turns each of the user's own samples into a 256-dimension vector with text-embedding-3-small. The vectors are quantised to int8, encoded as base64 and stored in the browser inside `Twin.vectors`. When the user asks for a draft, MEMORY embeds the incoming message and selects the closest past messages as the examples in the `TwinBrief` that goes to the MOUTH. When the model is unavailable, MEMORY ranks by word and trigram overlap instead, so retrieval always returns examples.

This spec describes the code that exists in `lib/retrieve.ts`, `lib/client.ts`, `app/api/embed/route.ts`, `lib/server/ai.ts`, `lib/server/limit.ts`, `app/(app)/feed/page.tsx` and `app/(app)/draft/page.tsx`. Where the earlier hand-written draft disagreed with the code, the code won. The exceptions are the behaviours that break a rule in `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`. Those requirements state the rule, and the section "Rule conflicts with the current code" at the end lists them for the design phase.

Quantisation happens in `quantize()` in `lib/retrieve.ts`, which the server calls in `embed()` before it returns the vectors. The browser receives int8 base64, stores it and dequantises it for ranking. The brief for this feature said the quantising runs in the browser. The code runs it before the response leaves the server, and the vectors are never stored on the server. This spec follows the code, because no steering rule requires the quantising step itself to run in the browser.

## Glossary

- **Memory**: The MEMORY organ, made of Embed_Route, Embedding_Client, Retriever and the vector store inside Twin_Store.
- **Embed_Route**: The route `POST /api/embed` in `app/api/embed/route.ts`.
- **Embedding_Client**: The browser functions `embedAll` and `embedOne` in `lib/client.ts`.
- **Retriever**: The functions `topK`, `briefFor`, `lexicalScore`, `cosine`, `quantize` and `dequantize` in `lib/retrieve.ts`, and `briefWithMemory` in `lib/client.ts`.
- **Feed_Page**: The screen at `app/(app)/feed/page.tsx` that builds or updates the twin.
- **Draft_Page**: The screen at `app/(app)/draft/page.tsx` that writes drafts and shows what Memory pulled.
- **Twin_Store**: The localStorage persistence in `lib/store.ts`, including `saveTwin` and `wipeAll`.
- **Limiter**: `limitModel` in `lib/server/limit.ts`, with its numbers in `CAPS`.
- **Sample**: One message the user wrote, as typed in `lib/types.ts`, with optional `context`.
- **Vector**: A 256-dimension embedding stored as base64 of 256 signed int8 values, keyed by Sample id in `Twin.vectors`.
- **Query**: The incoming message a draft answers, or a fixed prompt when no message exists.
- **Query_Vector**: The Vector of the Query, or null when none is available.
- **Example**: One `{ text, context? }` entry in `TwinBrief.examples`.
- **Relevant**: A Sample whose score reaches the threshold: 0.3 when scored with vectors, 0.12 when scored lexically.
- **Offline_Result**: The response `{ vectors: [], mode: "offline" }` with status 200.
- **Mode**: The value `"model"` or `"offline"` that says whether a model produced the result.
- **Memory_Label**: The archival label `Fig. 3 · Memory, embeddings` when a Query_Vector was used, or `Fig. 3 · Memory, word overlap` when it was not.

## Requirements

### Requirement 1: Embed route validation

**User Story:** As a developer, I want the embed route to reject malformed input, so that only bounded, well-formed text reaches the model.

#### Acceptance Criteria

1. IF the request body is larger than 128,000 bytes, is not an object, or has no array in `inputs`, THEN THE Embed_Route SHALL respond with an `ApiError` carrying a 4xx status and the code `inputs_invalid` or the size error from `readJson`.
2. IF `inputs` holds fewer than 1 or more than 96 items, THEN THE Embed_Route SHALL respond with status 400 and the error code `inputs_count`.
3. IF any item in `inputs` is not a string, THEN THE Embed_Route SHALL respond with status 400 and the error code `inputs_invalid`.
4. IF any item in `inputs` is longer than 600 characters, THEN THE Embed_Route SHALL respond with status 400 and the error code `input_too_long`.
5. WHEN an item is empty or only whitespace after trimming, THE Embed_Route SHALL replace it with "." so the output keeps one Vector per input.

### Requirement 2: Embedding on the server

**User Story:** As a user, I want my messages embedded by a real model when one is available, so that retrieval matches meaning and not only shared words.

#### Acceptance Criteria

1. WHEN the key and resource are configured and the Limiter allows a call of weight 1, THE Embed_Route SHALL call the `text-embedding-3-small` deployment with `dimensions: 256` and a 10 second timeout.
2. WHEN the model answers, THE Embed_Route SHALL respond with status 200, `mode: "model"` and exactly one int8 base64 Vector per input, in input order.
3. IF the model returns a different number of rows than inputs, THEN THE Embed_Route SHALL respond with the Offline_Result.
4. IF the key is missing, THEN THE Embed_Route SHALL respond with the Offline_Result without calling the Limiter.
5. IF the Limiter returns `ip_minute`, `ip_day` or `global_day`, THEN THE Embed_Route SHALL respond with the Offline_Result.
6. IF the model call fails or exceeds 10 seconds, THEN THE Embed_Route SHALL respond with the Offline_Result.
7. THE Limiter SHALL allow 20 weighted model calls per IP hash per minute, 300 per IP hash per UTC day and 6,000 across all routes per UTC day, as set in `CAPS`.
8. IF Neon is unreachable, THEN THE Limiter SHALL apply the in-memory limits of 10 per minute and 100 per day per instance.

### Requirement 3: Vector format

**User Story:** As a developer, I want a compact, deterministic vector format, so that 2,000 samples fit in the browser and tests can pin the results.

#### Acceptance Criteria

1. THE Retriever SHALL define `DIMS` as 256.
2. WHEN `quantize` receives a vector, THE Retriever SHALL scale it to unit length, multiply each value by 127, round, clamp to the range -127 to 127 and return the base64 of the signed bytes.
3. WHEN `quantize` receives a zero vector, THE Retriever SHALL return a Vector of all zero bytes.
4. WHEN `dequantize` receives a Vector, THE Retriever SHALL return a `Float32Array` of the same length with each signed byte divided by 127.
5. FOR ALL random 256-dimension vectors, the cosine between the vector and `dequantize(quantize(vector))` SHALL be greater than 0.99 (round-trip property).
6. WHEN either input of `cosine` is a zero vector, THE Retriever SHALL return 0.
7. WHEN the two inputs of `cosine` differ in length, THE Retriever SHALL compare only the first `min(length a, length b)` values.

### Requirement 4: Building the index on the Feed_Page

**User Story:** As a user who just fed the twin, I want my messages indexed, so that drafts can reuse how I answered similar things.

#### Acceptance Criteria

1. WHEN the user builds or updates the twin with at least 5 samples, THE Feed_Page SHALL select the Samples that have no Vector and keep the newest 800 of them.
2. WHEN the Feed_Page keeps Samples for embedding, THE Embedding_Client SHALL embed `Sample.text` only, truncated to 600 characters, and SHALL leave `Sample.context` out of the embedded string.
3. WHEN the Embedding_Client embeds more than 96 texts, THE Embedding_Client SHALL send them to `/api/embed` in sequential batches of at most 96.
4. WHEN a batch returns `mode: "model"` with one Vector per input, THE Feed_Page SHALL store each Vector in `Twin.vectors` under its Sample id and SHALL keep every Vector the twin already had.
5. WHILE embedding runs, THE Feed_Page SHALL show the text "Memory: embedding d of n" and SHALL light the MEMORY organ through `using("memory", ...)`.
6. WHEN Samples are added to the pending list, THE Feed_Page SHALL keep at most the newest 2,000 pending Samples and SHALL drop pending Samples whose text already exists in the twin or the pending list.
7. WHEN the twin is saved, THE Twin_Store SHALL persist `Twin.vectors` together with the twin in localStorage.

### Requirement 5: Embedding failure during the build

**User Story:** As a user on a day the model budget is spent, I want the build to finish anyway, so that I still get a twin that retrieves by word overlap.

#### Acceptance Criteria

1. IF a batch answers `mode: "offline"`, returns a different number of Vectors than inputs, or the request fails, THEN THE Embedding_Client SHALL stop sending further batches and SHALL report `mode: "offline"`.
2. WHEN the Embedding_Client stops early, THE Feed_Page SHALL keep the Vectors from the earlier batches and SHALL save the twin, leaving the remaining Samples without a Vector.
3. IF the browser has no space to store the twin with its Vectors, THEN THE Twin_Store SHALL save the twin without `vectors` and SHALL return `droppedVectors: true`.
4. IF the browser has no space to store the twin even without Vectors, THEN THE Feed_Page SHALL show a storage error and SHALL keep the user on the Feed_Page.

### Requirement 6: Lexical scoring

**User Story:** As a user with no model available, I want retrieval by overlap, so that drafts still use my past messages.

#### Acceptance Criteria

1. IF the Query or the Sample text is empty after trimming, THEN THE Retriever SHALL return a `lexicalScore` of 0.
2. THE Retriever SHALL compute `lexicalScore` as 0.6 times the word similarity plus 0.4 times the trigram similarity, clamped to the range 0 to 1.
3. THE Retriever SHALL compute word similarity as the shared words divided by the square root of the product of the two word-set sizes, over lowercase Unicode words with a fixed stop-word list removed.
4. WHEN removing stop words empties either word set, THE Retriever SHALL compute word similarity over all words instead.
5. THE Retriever SHALL compute trigram similarity as the Dice coefficient of the character trigram sets of the two lowercased, punctuation-stripped strings.
6. WHEN a Sample has a `context`, THE Retriever SHALL use the larger of the `lexicalScore` against `text` and against `context`.
7. FOR ALL query and text pairs, `lexicalScore` SHALL return a value from 0 to 1 and SHALL return a higher value for a pair that shares more words than for a pair that shares none (metamorphic property).

### Requirement 7: Choosing examples

**User Story:** As a user drafting a reply, I want the twin to look at my most similar past messages, so that the draft matches how I would answer this kind of message.

#### Acceptance Criteria

1. WHEN `topK` receives a Query_Vector and a Sample has a Vector, THE Retriever SHALL score that Sample as 0.8 times the cosine of the two dequantised Vectors plus 0.2 times its lexical score, and SHALL treat it as Relevant at 0.3 or more.
2. WHEN the Query_Vector is null or a Sample has no Vector, THE Retriever SHALL score that Sample by its lexical score alone and SHALL treat it as Relevant at 0.12 or more.
3. WHEN `topK` ranks Relevant Samples, THE Retriever SHALL order them by score descending and break ties by position in `twin.samples`.
4. WHEN `topK` selects Samples, THE Retriever SHALL skip any Sample whose id was already taken or whose trimmed lowercase text matches a taken Sample.
5. WHEN fewer than `k` Relevant Samples are selected, THE Retriever SHALL fill the remaining places with evenly spaced unselected Samples in their original order, and then with any remaining unselected Samples in order.
6. IF `k` is 0 or less, or the twin has no Samples, THEN THE Retriever SHALL return an empty list.
7. THE Retriever SHALL return at most `k` Samples, and fewer when the twin holds fewer distinct texts than `k`.
8. FOR ALL identical twins, queries, Query_Vectors and `k`, `topK` SHALL return the same list in the same order (determinism property).

### Requirement 8: Building the brief

**User Story:** As a user, I want a compact brief of my voice sent with each request, so that the MOUTH sees my profile and my closest messages and nothing more.

#### Acceptance Criteria

1. WHEN `briefFor` builds a brief, THE Retriever SHALL return the twin name, the twin profile, the voice notes when present, and one Example per selected Sample in rank order.
2. THE Retriever SHALL cut each Example text to its first 400 characters and each Example context to its last 280 characters, and SHALL omit `context` when the Sample has none.
3. THE Retriever SHALL leave Sample ids, source fields and Vectors out of the brief.
4. WHEN `briefWithMemory` is called without a value for `k`, THE Retriever SHALL use 14.
5. WHEN the game builds a room brief, THE Retriever SHALL call `briefWithMemory` with `k` set to 20 and the fixed query "a friend asks you a personal question".
6. WHEN `describeVoice` builds a brief, THE Retriever SHALL call `briefFor` with an empty query, no Query_Vector and `k` set to 20.

### Requirement 9: Embedding the query at draft time

**User Story:** As a user drafting a reply, I want the incoming message matched by meaning when the model is up, and by words when it is not, so that I always get relevant examples.

#### Acceptance Criteria

1. WHEN a draft is requested and the twin has at least one Vector, THE Embedding_Client SHALL send the incoming message, cut to 600 characters, to `/api/embed` as one input and SHALL pass the returned Vector to `briefFor`.
2. WHEN a draft is requested and the twin has no Vectors, THE Retriever SHALL skip the embed request and rank lexically.
3. IF the embed request answers offline or fails, THEN THE Embedding_Client SHALL return null and THE Retriever SHALL rank lexically.
4. IF `dequantize` or `cosine` throws on a stored Vector or on the Query_Vector, THEN THE Retriever SHALL score that Sample lexically and SHALL still return a brief, so the draft flow continues (rule 16 of the consent and labelling steering).
5. WHERE the twin is the seeded demo twin Mara, THE Retriever SHALL rank lexically, because the demo twin has no Vectors.

### Requirement 10: Labelling Memory output

**User Story:** As a user, I want to see that Memory chose the examples and whether it used embeddings, so that I understand why a draft sounds the way it does.

#### Acceptance Criteria

1. WHEN the Draft_Page shows drafts, THE Draft_Page SHALL show a disclosure, closed by default, that lists the Examples Memory pulled with their context, and SHALL show how many there are.
2. WHEN the Draft_Page shows the disclosure, THE Draft_Page SHALL show the Memory_Label next to it, naming embeddings when a Query_Vector was used and word overlap when it was not (rule 5 of the consent and labelling steering).
3. WHEN the Embedding_Client reports `mode: "offline"` during a build, THE Feed_Page SHALL keep the notice "Memory is offline. Using word matching instead." on screen until the build finishes (rule 5 and rule 16 of the consent and labelling steering).
4. WHEN `saveTwin` returns `droppedVectors: true`, THE Feed_Page SHALL tell the user that Memory will use word overlap (rule 5 and rule 16 of the consent and labelling steering).
5. WHILE the Embedding_Client waits for a response, THE Draft_Page and THE Feed_Page SHALL light the MEMORY organ.

### Requirement 11: Privacy and logging

**User Story:** As a user, I want my messages to leave the browser only to be embedded and then be forgotten, so that Memory keeps my words private.

#### Acceptance Criteria

1. THE Embed_Route SHALL send `Cache-Control: no-store` on every response.
2. THE Embed_Route SHALL keep no input text and no Vector on the server after the response is sent. The Limiter SHALL store only counters keyed by the IP hash or the day.
3. IF an embedding call fails, THEN THE Embed_Route and `lib/server/ai.ts` SHALL log only `err.name` and the HTTP status, and SHALL leave out the error message (logging section of the consent and labelling steering).
4. THE Embed_Route SHALL log only the route name, Mode, status code, latency in milliseconds, the offline reason and counts, and SHALL leave out input text, Vectors, raw IPs and request headers.
5. WHEN the user runs delete everything, THE Twin_Store SHALL remove the twin together with `Twin.vectors` from localStorage.
6. THE Embed_Route SHALL send no user identifier to the model provider.

## Rule conflicts with the current code

The design phase lists these as open issues, each with a Fix task. The requirement that states the rule is in brackets.

1. The Draft_Page memory disclosure shows no Memory_Label and does not say whether embeddings or word overlap ranked the examples. `DraftResult` carries no retrieval mode. [10.2]
2. The Feed_Page sets "Memory is offline. Using word matching instead." and the next line sets "Mouth: describing your voice", so the notice is never readable. [10.3]
3. The Feed_Page ignores `droppedVectors` from `saveTwin`, so a twin that lost its Vectors gives no sign that retrieval changed. [10.4]
4. The embed route and `lib/server/ai.ts` log `e.message` on failure, and the shared handler in `lib/server/http.ts` logs the first 200 characters of `e.message`. The steering allows only `err.name` and the status. [11.3, 11.4]
5. `briefWithMemory` and `briefFor` are not guarded, so a corrupt stored Vector makes `atob` throw before the `try` in `draft()` and the draft flow ends without drafts. [9.4]

## Differences from the earlier draft

These items from the hand-written draft did not match the code and are not required: embedding `context` with `text`, a 2,000 sample embedding cap (the code embeds the newest 800 without a Vector), a limit of 10 embed requests per 10 minutes (the Limiter uses `CAPS`), a split-and-retry on a size error, a `Twin.lexicalOnly` field, Jaccard scoring, a 6 to 24 example bound (the code uses `k` and has no lower bound), a 0.97 cosine near-duplicate rule (the code drops identical lowercase text), a 30 ms ranking budget, and a similarity percentage beside each example. The design phase may propose any of them as follow-up work, outside the Fix tasks.
