# Design Document

## Overview

Memory is split along the line between model work and local work. The server turns text into vectors. The browser stores the vectors, ranks samples and builds the `TwinBrief`. This design describes the code that exists and adds the small changes needed to meet the steering rules (see Open issues).

Quantising to int8 happens in `quantize()` in `lib/retrieve.ts`. The server calls it from `embed()` in `lib/server/ai.ts` before it returns the response, so the browser receives int8 base64 and never sees floats. Nothing about the vectors is stored on the server.

## Architecture

```mermaid
sequenceDiagram
  participant F as Feed_Page (app/(app)/feed/page.tsx)
  participant D as Draft_Page (app/(app)/draft/page.tsx)
  participant C as lib/client.ts
  participant R as lib/retrieve.ts
  participant E as app/api/embed/route.ts
  participant L as lib/server/limit.ts
  participant A as lib/server/ai.ts
  participant S as lib/store.ts
  F->>C: embedAll(texts, onProgress)
  loop batches of 96
    C->>E: POST /api/embed { inputs }
    E->>E: validate (1 to 96 strings, 600 chars)
    alt key present
      E->>L: limitModel(req, 1)
      alt allowed
        E->>A: embed(inputs) 10 s timeout, dimensions 256
        A->>R: quantize(float vector)
        A-->>E: int8 base64[]
        E-->>C: { vectors, mode: "model" }
      else limited
        E-->>C: { vectors: [], mode: "offline" }
      end
    else no key
      E-->>C: { vectors: [], mode: "offline" }
    end
  end
  C-->>F: { vectors, mode }
  F->>S: saveTwin(twin with vectors)
  D->>C: draft(twin, incoming)
  C->>C: embedOne(incoming) when twin has vectors
  C->>R: briefFor(twin, incoming, queryVec, 14)
  R-->>C: TwinBrief
  C-->>D: DraftResult { drafts, mode, brief, memoryMode }
```

## Components and interfaces

### `app/api/embed/route.ts`

`POST` wrapped in `handle()` from `lib/server/http.ts`. Runtime `nodejs`, `dynamic = "force-dynamic"`.

- Reads the body with `readJson(req, 128_000)`. A larger body gives 413 `too_large`. A body that is not an object or has no array `inputs` gives 400 `inputs_invalid` (criterion 1.1).
- 1 to 96 items, otherwise 400 `inputs_count` (1.2). A non-string item gives 400 `inputs_invalid` (1.3). An item over 600 characters gives 400 `input_too_long` (1.4). Each item is trimmed and an empty result becomes "." (1.5).
- If `modelConfigured()` is false, returns the offline result before calling the Limiter (2.4).
- Calls `limitModel(req, 1)`. On `{ ok: false }` returns offline (2.5, 2.7, 2.8).
- Calls `embed(inputs)`. Any throw returns offline (2.3, 2.6). Otherwise returns `EmbedResponse` with `mode: "model"` (2.2).
- All responses go through `json()`, which sets `cache-control: no-store` (11.1).

### `lib/server/ai.ts`

`embed(inputs: string[]): Promise<string[]>` posts `{ model: "text-embedding-3-small", input, dimensions: 256 }` to `v1/embeddings` through `foundryFetch` with `TIMEOUTS.embed` of 10,000 ms (2.1). It sorts rows by `index`, throws `embed_count_mismatch` when the row count differs from the input count (2.3), and maps each row through `quantize()` (2.2).

### `lib/server/limit.ts`

`limitModel(req, weight = 1)` returns `LimitResult`. The `CAPS` values are `ipPerMinute: 20`, `ipPerDay: 300`, `globalPerDay: 6000`, `memPerMinute: 10`, `memPerDay: 100`. The in-memory windows apply when the Neon call throws (2.7, 2.8). No change is planned.

### `lib/retrieve.ts`

Existing exports, kept as they are:

```ts
export const DIMS = 256;
export function quantize(vec: number[] | Float32Array): string;
export function dequantize(b64: string): Float32Array;
export function cosine(a: Float32Array, b: Float32Array): number;
export function lexicalScore(query: string, text: string): number;
export function topK(twin: Twin, query: string, queryVec: string | null, k: number): Sample[];
export function briefFor(twin: Twin, query: string, queryVec: string | null, k?: number): TwinBrief;
```

- `quantize`: L2-normalise, multiply by 127, round, clamp to -127..127, `btoa` of the signed bytes. A zero vector uses a norm of 1 and gives all zero bytes (3.2, 3.3).
- `dequantize`: signed byte divided by 127 into a `Float32Array` (3.4).
- `cosine`: compares the first `min(a.length, b.length)` values, returns 0 for a zero vector (3.6, 3.7).
- `lexicalScore`: 0.6 times word similarity plus 0.4 times trigram Dice, clamped to 0..1. The word sets drop the `STOP` words and fall back to all words when a set empties (6.1 to 6.5).
- `topK`: for each sample the lexical score is the larger of text and context (6.6). With a query vector and a sample vector the score is `0.8 * cosine + 0.2 * lex`, relevant at `VEC_RELEVANT` 0.3. Otherwise the score is lexical, relevant at `LEX_RELEVANT` 0.12 (7.1, 7.2). Relevant samples sort by score descending then by index (7.3). `take()` skips a repeated id or repeated trimmed lowercase text (7.4). The fill pass takes evenly spaced unselected samples and then any remaining in order (7.5). `k <= 0` or no samples returns `[]` (7.6). The result has at most `k` items (7.7). Nothing is random, so results are deterministic (7.8).
- `briefFor`: maps each sample to `{ text: text.slice(0, 400), context?: context.slice(-280) }`, adds `voiceNotes` when present, and carries only the name, the profile and the examples (8.1 to 8.3).

Planned change for issue 5 (criterion 9.4): inside `topK`, wrap the `dequantize` of the query vector and of each sample vector in `try`/`catch`, and treat a result whose length is not `DIMS` as unusable. A failed query vector becomes `null`. A failed sample vector makes that sample lexical.

### `lib/client.ts`

Existing: `embedAll(texts, onProgress)`, `embedOne(text)`, `briefWithMemory(twin, query, k = 14)`, `draft(twin, incoming, opts)`, `describeVoice(twin)`.

- `embedAll` truncates each text to 600 characters, sends batches of 96 one after another through `using("memory", post<EmbedResponse>("/api/embed", { inputs }))`, and stops at the first batch that is offline, has a wrong vector count, or throws. It returns `{ vectors: (string | null)[], mode }` with the vectors of earlier batches kept (4.2, 4.3, 5.1, 5.2, 10.5).
- `embedOne` returns `res.vectors[0] ?? null`, and `null` on any failure (9.3).
- `briefWithMemory` embeds the query only when `twin.vectors` has a key (9.1, 9.2) and calls `briefFor` with `k = 14` (8.4). The game passes `k = 20` and a fixed query (8.5). `describeVoice` calls `briefFor(twin, "", null, 20)` (8.6). The demo twin has no vectors, so it ranks lexically (9.5).

Planned changes:

```ts
export type MemoryMode = "embeddings" | "overlap";
export async function briefWithMemoryMode(twin: Twin, query: string, k = 14): Promise<{ brief: TwinBrief; memoryMode: MemoryMode }>;
export type DraftResult = DraftResponse & { brief: TwinBrief; memoryMode: MemoryMode };
```

`briefWithMemory` stays and calls `briefWithMemoryMode`. `memoryMode` is `"embeddings"` only when a query vector was used. `draft()` fills it in both its model branch and its browser fallback branch.

For testing without a bundler, the pure batching and selection logic moves to `lib/embedBatches.ts` (no `"use client"`, `.ts` imports):

```ts
export const MAX_EMBED = 800;
export const BATCH = 96;
export const MAX_CHARS = 600;
export function pickUnembedded(samples: Sample[], vectors: Record<string, string>, max?: number): Sample[];
export async function embedInBatches(
  texts: string[],
  send: (inputs: string[]) => Promise<EmbedResponse>,
  onProgress?: (done: number, total: number) => void,
): Promise<{ vectors: (string | null)[]; mode: "model" | "offline" }>;
```

`embedAll` becomes a thin wrapper that supplies `send`. `MAX_EMBED` moves out of `app/(app)/feed/page.tsx` and the page imports it.

### `app/(app)/feed/page.tsx`

- `add()` removes texts already in the twin or pending list and keeps the newest `MAX_SAMPLES` (2,000) pending samples (4.6).
- `build()` needs 5 samples, computes the profile, calls `pickUnembedded` (4.1), then `embedAll` on `x.text` only (4.2), shows "Memory: embedding d of n" (4.5) and stores returned vectors by sample id while keeping the old ones (4.4). The twin is saved with its vectors (4.7). If `saveTwin` returns `ok: false` the page shows the storage error and stays (5.4).
- A build that ends offline still saves the twin (5.2). `saveTwin` retries without vectors when the first write fails and returns `droppedVectors: true` (5.3).

Planned change for issues 2 and 3: add a state `memoryNote: string | null`. After `saveTwin`, set it to "Memory is offline. Using word matching instead." when `embedAll` returned offline, or to "This browser is low on space. Memory will use word matching." when `droppedVectors` is true. When `memoryNote` is set, the page does not call `router.push`. It shows the note in a `role="status"` block with the Memory_Label and a "See the anatomy" link to `/anatomy?new=1`. When there is no note, the page navigates as before. The notice is not replaced by the "Mouth: describing your voice" line, which uses its own state.

### `app/(app)/draft/page.tsx`

The "Memory pulled n things you actually said" button opens a list of `res.brief.examples`, each with its `context` cut to 90 characters (10.1). Planned change for issue 1: render the Memory_Label under the button, `Fig. 3 · Memory, embeddings` when `res.memoryMode === "embeddings"` and `Fig. 3 · Memory, word overlap` otherwise, in a `.label` element so CSS uppercases it (10.2). The busy line "memory is pulling your past replies" stays and the MEMORY organ lights through `using("memory", ...)` (10.5).

### `lib/server/http.ts` and logging

Planned change for issue 4 (11.3, 11.4): add `class FoundryError extends Error { status: number }` in `lib/server/ai.ts`, thrown by `foundryFetch` with the HTTP status. The embed route logs one line with `{ route: "embed", mode, status, name, reason, count, ms }`, where `name` is `err.name` and `status` is the HTTP status when `err` is a `FoundryError`. `handle()` in `lib/server/http.ts` logs `e.name` only. Reasons use the set `no_key`, `rate_limited`, `daily_cap`, `timeout`, `bad_output`.

## Data Models

All shapes live in `lib/types.ts`. No change is planned there.

- `Sample`: `id`, `text`, `source`, optional `context`, optional `at`.
- `Twin.vectors?: Record<string, string>`: sample id to base64 of 256 signed bytes (344 characters). 800 vectors take about 275 KB of text before JSON overhead.
- `TwinBrief.examples: { text: string; context?: string }[]`.
- `EmbedRequest { inputs: string[] }` and `EmbedResponse { vectors: string[]; mode: "model" | "offline" }`.
- New client-only types `MemoryMode` and the extended `DraftResult` in `lib/client.ts`.

## Error handling

| Case | Behaviour | Criteria |
|---|---|---|
| Bad body, count, type or length | 400 or 413 `ApiError`, no model call | 1.1 to 1.4 |
| Key missing | Offline result, Limiter not called | 2.4 |
| Limiter denies (`ip_minute`, `ip_day`, `global_day`) | Offline result, status 200 | 2.5 |
| Model error, timeout, row count mismatch | Offline result, status 200 | 2.3, 2.6 |
| Offline batch or network error in `embedAll` | Stop, keep earlier vectors, `mode: "offline"` | 5.1, 5.2 |
| localStorage full | Save without vectors, show note | 5.3, 10.4 |
| localStorage full even without vectors | Storage error, stay on feed | 5.4 |
| Query embed fails | `embedOne` returns `null`, lexical ranking | 9.3 |
| Corrupt stored vector or query vector | Sample or query falls back to lexical | 9.4 |

## Correctness Properties

### Property 1: Quantise round trip

For all random 256-dimension vectors, `cosine(v, dequantize(quantize(v)))` is greater than 0.99.

**Validates: Requirements 3.5**

### Property 2: Lexical score bounds

For all query and text pairs, `lexicalScore` is within 0 and 1, and a pair with shared words never scores below a pair with none.

**Validates: Requirements 6.7**

### Property 3: Selection is distinct and bounded

For all twins, queries, query vectors and `k`, `topK` returns at most `k` samples, with no repeated id and no repeated trimmed lowercase text.

**Validates: Requirements 7.4, 7.7**

### Property 4: Selection is deterministic

For all identical inputs, `topK` returns the same list twice.

**Validates: Requirements 7.8**

### Property 5: Corrupt vectors do not break the brief

For all twins with corrupt stored vectors, `briefFor` still returns a brief, and its examples match the lexical result for those samples.

**Validates: Requirements 9.4**

### Property 6: Batches keep order and stop at failure

For all batch outcomes, `embedInBatches` returns one entry per input, and entries after the first failed batch are `null`.

**Validates: Requirements 4.3, 5.1, 5.2**

### Property 7: Input parsing codes

For all invalid `inputs` bodies, `parseEmbedInputs` throws a code from the set `inputs_invalid`, `inputs_count`, `input_too_long`, and for valid bodies it returns one non-empty string per input.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5**

## Testing strategy

Tests use `node:test` with the `.ts` import style, run by `npm test`, and need no network. There is no property-test library in the project, so property checks loop over many inputs from the seeded generator `rand()` already in `lib/retrieve.test.ts`.

- `lib/retrieve.test.ts` (extend): round trip over 200 random vectors with cosine above 0.99 (3.5); zero vector (3.3, 3.6); length mismatch (3.7); `lexicalScore` bounds, empty inputs, stop-word fallback, context winning over text, shared-word ordering (6.1 to 6.7); `topK` thresholds, tie order, duplicate skipping, fill order, `k <= 0`, fewer distinct texts than `k`, determinism over repeated calls (7.1 to 7.8); `briefFor` truncation, omitted `context`, no ids or vectors, voice notes (8.1 to 8.3); corrupt vector fallback (9.4).
- `lib/embedBatches.test.ts` (new): `pickUnembedded` skips embedded ids and keeps the newest 800 (4.1); text truncation and batch sizes of 96 (4.2, 4.3); stored order and kept vectors (4.4); stop at the first offline, mismatched or throwing batch with earlier vectors kept (5.1, 5.2); progress callback values.
- `lib/embedInputs.test.ts` (new, for a pure `parseEmbedInputs(body)` extracted from the route into `lib/embedInputs.ts`): every 400 code, trimming and the "." replacement (1.1 to 1.5).
- `lib/memory-contract.test.ts` (new): reads source text of `lib/server/ai.ts`, `lib/server/limit.ts` and `app/api/embed/route.ts` and asserts `dimensions: 256`, `embed: 10_000`, the `CAPS` numbers, the order "modelConfigured before limitModel", the `json()` use, and that no `console.*` call in the embed path prints a message or an input (2.1, 2.4, 2.7, 2.8, 11.1, 11.3, 11.4). Files under `lib/server/` import `server-only`, so the test reads them as text and does not import them.
- Manual or `doppel-qa` check at 390 px: the memory disclosure shows the Memory_Label in both modes, the feed notice stays readable, and the demo twin shows word overlap (9.5, 10.1 to 10.5). The Playwright walk also confirms that wiping data removes vectors (11.5).
- Privacy review by the `privacy-audit` hook covers 11.2 and 11.6, because the route stores nothing and sends no user field to the provider.

## Open issues

Each issue breaks a rule in `.kiro/steering/consent-and-labelling.md` and has a Fix task in `tasks.md`.

1. **Draft memory disclosure has no organ label or mode.** The disclosure in `app/(app)/draft/page.tsx` says "Memory pulled n things" and shows no `Fig. 3 · Memory` caption, and `DraftResult` does not say whether embeddings were used. Rule 5 and the labelling table in `voice-and-tone.md` require the label and the offline variant. Criterion 10.2. Fix task 10.
2. **Offline notice on the feed is overwritten.** `build()` sets "Memory is offline. Using word matching instead." and then sets "Mouth: describing your voice" in the same state, so the notice never shows. Rules 5 and 16 require the UI to say so. Criterion 10.3. Fix task 11.
3. **Dropped vectors are silent.** `saveTwin` returns `droppedVectors: true` when storage is full, and the Feed_Page ignores it. Rules 5 and 16 apply. Criterion 10.4. Fix task 11.
4. **Failure logging prints error messages.** The embed route and `lib/server/ai.ts` log `e.message`, and `handle()` in `lib/server/http.ts` logs 200 characters of it. The logging section allows `err.name` and the HTTP status only, because a `SyntaxError` from `res.json()` can echo response body text. Criteria 11.3 and 11.4. Fix task 12.
5. **A corrupt stored vector ends the draft flow.** `briefWithMemory` runs outside the `try` in `draft()`, and `dequantize` throws on invalid base64, so no drafts appear. Rule 16 requires every feature to fall back. Criterion 9.4. Fix task 13.
