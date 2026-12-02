# Requirements Document

## Introduction

The MEMORY lets the twin answer the way the user answered before. It embeds each sample with text-embedding-3-small at 256 dimensions on the server, quantises the vectors to int8, and keeps them in the browser inside `Twin.vectors`. At draft time it finds the user's past messages closest to the incoming message and sends them as examples in the `TwinBrief`. When the model is unavailable it falls back to word overlap, so retrieval always returns something.

## Glossary

- Vector: a 256-dim embedding stored as int8 base64, one per sample id.
- Query: the incoming message, plus its own embedding when available.
- Examples: the 6 to 24 `{ text, context }` pairs in `TwinBrief.examples`.

## Requirements

### Requirement 1: embedding the user's samples

**User Story:** As a user who just fed the twin, I want my messages indexed by meaning, so that drafts reuse how I actually answered similar things.

#### Acceptance Criteria

1. WHEN samples are added and the twin has samples without vectors, THE SYSTEM SHALL send them to `POST /api/embed` in batches of at most 96 strings of at most 600 characters, as `EmbedRequest`.
2. WHEN a sample has a `context`, THE SYSTEM SHALL embed `context` and `text` joined by a new line, so retrieval matches on what was being answered.
3. WHEN the embed route answers with `mode: "model"`, THE SYSTEM SHALL return one int8 base64 vector of 256 dims per input, in input order.
4. WHEN the client stores vectors, THE SYSTEM SHALL key them by sample id in `Twin.vectors` and SHALL not embed the same sample twice.
5. WHILE embedding runs, THE SYSTEM SHALL light the MEMORY organ and show progress as "indexed n of m".
6. IF the twin has more than 2,000 samples, THEN THE SYSTEM SHALL embed the 2,000 newest and use word overlap for the rest.

### Requirement 2: offline and limits

**User Story:** As a user on a day the model budget is spent, I want retrieval to still work, so that drafts still use my past messages.

#### Acceptance Criteria

1. IF the key is missing, the per-IP limit of 10 embed requests per 10 minutes is hit, the daily cap is hit, or the model takes longer than 10 s, THEN THE SYSTEM SHALL answer `{ vectors: [], mode: "offline" }` with status 200.
2. WHEN the embed route answers offline, THE SYSTEM SHALL mark the twin as lexical-only and label retrieval `ORGAN: MEMORY (WORD OVERLAP)`.
3. WHEN the embed route rejects a request for size, THE SYSTEM SHALL return 400 with `ApiError` and the client SHALL split the batch in half and retry once.
4. THE SYSTEM SHALL never log the input strings or the vectors.

### Requirement 3: retrieval at draft time

**User Story:** As a user drafting a reply, I want the twin to look at my most similar past replies, so that the draft matches what I'd say to this kind of message.

#### Acceptance Criteria

1. WHEN a draft is requested and the twin has vectors, THE SYSTEM SHALL embed the incoming message through `/api/embed` and rank samples by cosine similarity over the dequantised vectors.
2. WHEN the twin has no vectors or the query embedding is offline, THE SYSTEM SHALL rank by word overlap: Jaccard similarity of lowercase word sets of the incoming message against each sample's `context` first, then its `text`.
3. THE SYSTEM SHALL return between 6 and 24 examples, most relevant first, with near-duplicates removed (cosine 0.97 or more, or identical lowercase text).
4. WHEN fewer than 6 samples score above zero, THE SYSTEM SHALL fill the rest with a stable spread of samples across length buckets.
5. THE SYSTEM SHALL rank 2,000 vectors in under 30 ms on a mid-range phone.
6. THE SYSTEM SHALL return identical results for identical inputs.

### Requirement 4: showing what it remembered

**User Story:** As a user, I want to see which of my past messages the twin used, so that I understand why a draft sounds the way it does.

#### Acceptance Criteria

1. WHEN drafts are shown, THE SYSTEM SHALL offer a "what it remembered" disclosure listing the top 3 examples with their context, labelled with the MEMORY organ in use.
2. THE SYSTEM SHALL show the similarity as a whole percentage next to each remembered message.
