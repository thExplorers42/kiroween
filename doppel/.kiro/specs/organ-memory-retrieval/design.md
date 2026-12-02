# Design Document

## Overview

The server only converts text to vectors. Storage and search stay in the browser. `app/api/embed/route.ts` calls the `text-embedding-3-small` deployment with `dimensions: 256`, quantises each vector to int8 and returns base64. `lib/retrieve.ts` holds the quantise and dequantise helpers, cosine ranking, the lexical fallback and `buildBrief()`, which assembles the `TwinBrief` for every MOUTH call.

## Architecture

```mermaid
sequenceDiagram
  participant UI as app/feed or app/draft
  participant R as lib/retrieve.ts
  participant API as app/api/embed/route.ts
  participant L as lib/server/limit.ts
  participant AI as lib/server/ai.ts
  UI->>API: EmbedRequest { inputs }
  API->>L: limit(req, "embed")
  alt allowed and key present
    API->>AI: embed(inputs, 256) with 10 s timeout
    AI-->>API: float[][]
    API-->>UI: EmbedResponse { vectors: int8 base64[], mode: "model" }
  else limited, capped, no key, timeout
    API-->>UI: { vectors: [], mode: "offline" }
  end
  UI->>R: rank(query, twin)
  R-->>UI: examples (6 to 24)
```

## Components and interfaces

### `app/api/embed/route.ts`

- Validates `EmbedRequest`: array, 1 to 96 items, each a string of 1 to 600 characters. Otherwise 400 `ApiError`.
- Calls `limit(req, "embed")`. On `{ ok: false }` returns offline.
- Calls `embed(inputs)` from `lib/server/ai.ts`, which posts to `${AZURE_FOUNDRY_OPENAI_V1}embeddings` with `model: "text-embedding-3-small"`, `dimensions: 256`.
- Quantises with `quantize()` from `lib/retrieve.ts` (pure, so both sides share it).
- Logs route, mode, count and latency only.

### `lib/retrieve.ts`

```ts
import type { Sample, Twin, TwinBrief } from "./types.ts";

export function quantize(v: number[]): string;        // scale = 127 / max|v|, store scale as float32 header + int8 body, base64
export function dequantize(b64: string): Float32Array;
export function cosine(a: Float32Array, b: Float32Array): number;
export function rankByVector(query: Float32Array, twin: Twin): { sample: Sample; score: number }[];
export function rankByWords(query: string, twin: Twin): { sample: Sample; score: number }[];
export function pickExamples(ranked: { sample: Sample; score: number }[], twin: Twin, min?: number, max?: number): TwinBrief["examples"];
export function buildBrief(twin: Twin, incoming: string, queryVector?: Float32Array): TwinBrief;
```

- The base64 layout is 4 bytes of float32 scale followed by 256 int8 values, 260 bytes before base64. 2,000 vectors are about 700 KB in localStorage.
- Vectors are dequantised once per session into a `Float32Array` cache keyed by twin id, so ranking does only dot products. Vectors are L2-normalised on dequantise, so cosine is a dot product.
- Lexical fallback uses a small stopword list and Jaccard over word sets. Context match gets weight 0.7, text match 0.3.
- Near-duplicate removal is greedy over the ranked list.
- The stable spread for padding picks samples by sorted id across the five length buckets in turn.

### Client embedding queue

`lib/embedQueue.ts` runs after `addSamples()`: finds samples without vectors, sends batches one at a time, writes vectors after each batch so a closed tab loses at most one batch, and emits progress for the MEMORY organ. On an offline answer it stops and sets `twin.lexicalOnly = true` (add the optional field to `Twin` in `lib/types.ts` first).

## Data models

- `EmbedRequest`, `EmbedResponse`, `Twin.vectors`, `TwinBrief.examples` from `lib/types.ts`.
- New optional field `Twin.lexicalOnly?: boolean`, added to `lib/types.ts` before the code that uses it.

## Error handling

| Case | Behaviour |
|---|---|
| 400 for size | Split batch in half, retry once, then skip those samples |
| Offline answer | Stop the queue, lexical mode, label changes to WORD OVERLAP |
| Network error | Retry once after 2 s, then lexical mode for this session |
| localStorage quota | Drop vectors of the oldest samples first, keep text |

## Testing strategy

- `lib/retrieve.test.ts`: quantise and dequantise round trip within 0.01 cosine of the float vector; cosine of a vector with itself is 1; lexical ranking puts the sample whose context shares the most words first; `pickExamples` always returns 6 to 24 items; same input gives the same output; a 2,000 vector ranking benchmark logs its time.
- The route is checked by the `privacy-audit` hook (limit applied, offline path, no input logging) and by the ship check, which confirms the "what it remembered" disclosure appears.
