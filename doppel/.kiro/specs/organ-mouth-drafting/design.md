# Design Document

## Overview

The browser builds a `TwinBrief` with `briefWithMemory()` in `lib/client.ts` (which calls `briefFor()` in `lib/retrieve.ts`) and posts it to `app/api/draft/route.ts`. The route calls gpt-5.4-mini through `generateDrafts()` in `lib/server/ai.ts`, scores each draft with `likeness()` from `lib/style.ts`, and answers a `DraftResponse`. Every failure path ends in `fallbackDrafts()` from `lib/fallback.ts`, either on the server inside `generateDrafts()` or in the browser inside `draft()` in `lib/client.ts` when the request itself fails. The same shared modules run on both sides, which is why `lib/style.ts`, `lib/retrieve.ts` and `lib/fallback.ts` stay free of DOM and Node APIs.

`app/api/voice/route.ts` with `generateVoiceNotes()` writes `Twin.voiceNotes`, a short text description, not audio. `app/api/speak/route.ts` with `speak()` is the VOICE BOX: it turns a draft into mp3 audio in a stock voice. The inbox in the escalation-and-replacement spec reuses `generateDrafts()` with `count: 1`; that reuse is out of scope here except where it shares code paths.

This design also records where the current code does not follow `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`. Those are listed in Open issues at the end, one entry per issue, each with a stable id for a matching Fix task in tasks.md.

## Architecture

```mermaid
sequenceDiagram
  participant D as app/(app)/draft/page.tsx
  participant C as lib/client.ts
  participant R as lib/retrieve.ts
  participant API as app/api/draft/route.ts
  participant L as lib/server/limit.ts
  participant AI as lib/server/ai.ts
  participant T as lib/style.ts
  participant F as lib/fallback.ts
  participant SP as app/api/speak/route.ts

  D->>C: draft(twin, incoming, { steer, count: 3 })
  C->>R: briefWithMemory -> briefFor(twin, incoming, queryVector?)
  C->>API: POST { twin: brief, incoming, steer?, count: 3 }
  API->>L: limitModel(req, 1)
  alt key present and limiter allows
    API->>AI: generateDrafts(brief, incoming, opts)
    AI->>AI: chat(gpt-5.4-mini, draftSystem/draftUser, 12 s, json, maxTokens 300+200*count)
    AI->>AI: parseDrafts, polish, dedupe
    AI->>F: offlineTexts() fills any missing slot
    AI->>T: likeness(text, brief.profile) per draft
    AI-->>API: { drafts, mode }
    API-->>C: DraftResponse
  else no key, limited, timeout, or no usable drafts
    API->>AI: generateDrafts (same call) falls through to offlineTexts()
    AI->>F: fallbackDrafts(brief, incoming, count)
    AI->>T: likeness(text, brief.profile) per draft
    AI-->>API: { drafts, mode: "offline" }
    API-->>C: DraftResponse
  end
  C-->>D: DraftResult { drafts, mode, brief }
  Note over C: if the POST itself throws, C runs fallbackDrafts() and likeness() locally instead

  D->>C: speak(text, voice)
  C->>SP: POST { text (<=600 chars), voice }
  alt key present and limiter allows
    SP->>AI: speak(text, voice) -> gpt-4o-mini-tts, 20 s
    SP-->>C: 200 audio/mpeg
  else no key, limiter rejects, or synthesis fails
    SP-->>C: 503 or 429 with { error }
    Note over C: speak() returns null; the page currently stops here (see OI-4)
  end
```

## Components and interfaces

### `app/api/draft/route.ts`

`POST` handler wrapped in `handle()` from `lib/server/http.ts`.

- Reads the body with `readJson(req, 96_000)`, rejects non-objects with `bad("body_invalid")`.
- `sanitizeBrief(body.twin)` from `lib/server/validate.ts` rebuilds the `TwinBrief`.
- `str(body.incoming, "incoming", LIMITS.incoming, { required: true })`, `LIMITS.incoming` is `1500`.
- `str(body.steer, "steer", LIMITS.steer)`, `LIMITS.steer` is `120`.
- `count`: accepts only `undefined`, `1` or `3`, else `bad("count_invalid")`.
- `lengthHint`: a finite number from 1 to 200, else `bad("lengthHint_invalid")`; converted to a string like `"about 6 words"`.
- `offline = !modelConfigured() || !(await limitModel(req, 1)).ok`.
- Calls `generateDrafts(twin, incoming, { count, steer, lengthHint, offline })` and returns `json<DraftResponse>(out)`.

### `app/api/voice/route.ts`

- Reads the body with `readJson(req, 96_000)`.
- `sanitizeBrief(body.twin)`.
- `samples`: array of strings, at most `MAX_SAMPLES = 40`, each at most `LIMITS.exampleChars = 600`; `bad("samples_too_many")` or `bad("sample_too_long")` otherwise. Empty samples after trim are dropped.
- When `samples` is empty after filtering, falls back to `twin.examples.map(e => e.text)`.
- `offline = !modelConfigured() || !samples.length || !(await limitModel(req, 1)).ok`.
- Calls `generateVoiceNotes(twin, samples, { offline })` and returns `json<VoiceResponse>(...)`.

### `app/api/speak/route.ts`

- Reads the body with `readJson(req, 8_000)`.
- `text = str(body.text, "text", 600, { required: true })`.
- `voice`: must be a string in `STOCK_VOICES`, else `bad("voice_invalid")`.
- Does not check for extra keys (see OI-5).
- `if (!modelConfigured()) return error(503, "offline")`.
- `if (!(await limitModel(req, 3)).ok) return error(429, "rate_limited")`.
- Calls `speak(text, voice)` from `lib/server/ai.ts`; on success returns `audio/mpeg` with `cache-control: no-store` and `x-doppel-label: synthetic stock voice`; on throw, `console.warn("[doppel] tts failed:", e instanceof Error ? e.message : "unknown")` then `error(503, "offline")`.

### `lib/server/ai.ts`

- `modelConfigured()`: true when `AZURE_FOUNDRY_KEY` and `AZURE_FOUNDRY_RESOURCE` are set.
- `chat(messages, opts)`: posts to `v1/chat/completions` on `gpt-5.4-mini`, `TIMEOUTS.chat = 12_000`, `max_completion_tokens: opts.maxTokens ?? 800`. Line 69 calls `(await res.json())` directly; a non-JSON success body throws a raw `SyntaxError` whose message can quote the response text (see OI-6).
- `speak(text, voice)`: posts to `v1/audio/speech` on `gpt-4o-mini-tts`, `TIMEOUTS.tts = 20_000`, `response_format: "mp3"`, throws `tts_empty` if the buffer is under 100 bytes.
- `draftSystem(brief, count)` / `draftUser(incoming, steer, lengthHint)`: build the prompt from `profileFacts(brief.profile)`, `brief.voiceNotes` when present, and `examplesBlock(brief)`; the user message wraps `incoming` in `<incoming_message>` tags and strips any literal closing tag, instructing the model to treat it as data.
- `polish(text, brief)`: strips wrapping quotes, removes dashes unless examples use them, straightens quotes unless examples use curly ones, lowercases when `profile.lowercaseRate >= 0.85`, drops a trailing period when `profile.periodEndRate < 0.1`.
- `parseDrafts(raw)`: parses `{"drafts":[...]}`, accepts string items or `{text}` items, drops empty strings, caps each at 1000 characters.
- `score(texts, brief)`: maps each text through `likeness(text, brief.profile)` inside a `try`/`catch`, clamping to 0 to 100; on throw, likeness is 0 and the draft is still returned (requirement 2.6).
- `offlineTexts(brief, incoming, count)`: calls `fallbackDrafts()` in a `try`/`catch`; on throw or empty output returns `["ok"].slice(0, count)` (requirement 5.10).
- `generateDrafts(brief, incoming, opts)`, lines 318 to 354: when `!opts.offline && modelConfigured()`, calls `chat()` with `maxTokens: 300 + 200 * count`, polishes and dedupes (case-insensitive) the parsed drafts. If the model drafts are nonempty but fewer than `count`, it pads from `offlineTexts()` **and still returns `mode: "model"`** (OI-3). Only when the model returns zero usable drafts, or the call throws, does it fall through to `{ drafts: score(offlineTexts(...)), mode: "offline" }`. On throw it logs `console.warn("[doppel] draft model failed:", e instanceof Error ? e.message : "unknown")`, which can carry a message built from response text (OI-6).
- `generateVoiceNotes(brief, samples, opts)`: when online, asks for exactly 3 sentences, strips numbering, replaces dashes with commas, slices to 600 characters; same `console.warn(..., e.message)` pattern on failure (OI-6). Offline path calls `fallbackVoiceNotes(brief.profile, brief.name)` in a `try`/`catch`, defaulting to `""`.

### `lib/server/http.ts`

- `readJson(req, maxBytes)`: rejects bodies over the byte cap with `HttpError(413, "too_large")`, and invalid JSON with `bad("invalid_json")` (a 400, matching requirement 7.4 under a different code name than `body_invalid`).
- `handle(fn)`: catches `HttpError` and returns its status and code; any other error is logged as `console.error("[doppel] route error:", e instanceof Error ? e.message.slice(0, 200) : "unknown")` (OI-6) and answered as a generic 500.
- `ipHash(req)`: `sha256("doppel-ip:" + clientIp(req)).slice(0, 32)`, the only caller identity sent to the Limiter.

### `lib/fallback.ts`

- `fallbackDrafts(brief, incoming, n)`: deterministic via `mulberry32(fnv(...))` seeded from the incoming text and twin name. Reuses a past example when `lexicalScore(incoming, example.context) >= 0.45` and `example.text.length <= 240`. Otherwise classifies intent, assembles a skeleton sized to `clamp(profile.avgWords, 2, 25)` words, and restyles it with the profile's casing, laughs, shorthand, punctuation, emoji and stretch rates. Dedupes after stripping case and non-alphanumerics.
- `fallbackVoiceNotes(profile, name)`: builds a description purely from `StyleProfile` numbers; returns `"Not enough writing yet to describe a voice."` when `profile.sampleCount` is 0.

### `lib/client.ts`

- `briefWithMemory(twin, query, k = 14)`: embeds the query when the twin has vectors, then `briefFor(twin, query, qv, k)`.
- `draft(twin, incoming, opts)`: builds the brief, posts to `/api/draft` inside `using("mouth", ...)`. On any network or server failure it calls `pulse("mouth", 900, true)` and runs `fallbackDrafts()` and `likeness()` locally, returning `mode: "offline"`.
- `describeVoice(twin)`: builds a brief of 20 examples via `briefFor(twin, "", null, 20)`, posts `{ twin: brief, samples: brief.examples.map(e => e.text) }` to `/api/voice`; on failure returns `fallbackVoiceNotes()` with `mode: "offline"`.
- `speak(text, voice)`: posts `{ text: text.slice(0, 600), voice }` to `/api/speak` inside `using("voicebox", ...)`; returns an object URL on `r.ok`, otherwise `null` on a non-200 response or a thrown error. There is no `speechSynthesis` fallback anywhere in `app/`, `lib/` or `components/` (OI-4).

### `app/(app)/draft/page.tsx`

- `LABEL = "· drafted with my Doppel"` (note: product copy elsewhere says "drafted with Doppel"; this file's text differs and is optional, see OI-1).
- `labelOn` state, default `true`, toggled by a checkbox; `copy(i)` appends `\n${LABEL}` only `if (labelOn)`.
- The copy button text is `"Copy"` / `"Copied"`; it never states the label text before the tap (OI-1).
- The drafts header reads `` `Three drafts · written by ${res.mode === "model" ? "MOUTH gpt-5.4-mini" : "a stand-in built from your phrases"}` ``, not the exact `Mouth_Label` / `Offline_Mouth_Label` strings (OI-2).
- `<Meter value={score} label={`like ${twin.name}`} compact />` has no adjacent Tongue_Label text (OI-2).
- `say(i)`: calls `speak()`; if it returns `null`, shows `"The voice box is offline right now. The drafts still work."` and stops; it never shows the Voice_Box_Label while audio is queued or playing, and has no system-voice fallback (OI-4).
- The VOICE BOX sentence (`"VOICE BOX uses a synthetic stock voice..."`) is a static paragraph inside the settings card below the drafts, not tied to playback state (OI-2, OI-4).

### `app/(app)/anatomy/page.tsx`

- Line 67: `{twin.voiceNotes && <blockquote>...<span className="label"> · mouth, describing you</span></blockquote>}` shows the same text regardless of the `mode` the notes were generated with; `Twin` has no field recording that mode (OI-2).

### `app/(app)/feed/page.tsx`

- Line 126: `t.voiceNotes = (await describeVoice(t)).notes;` keeps only `.notes` and drops `.mode` from the `VoiceResponse`, so the mode the voice description was produced in is lost before it ever reaches the anatomy page (OI-2).

### `components/Meter.tsx`

- Pure function of `value`, `label`, `compact`, `tone`. Clamps and rounds with `Math.max(0, Math.min(100, Math.round(value)))`. Sets `role="meter"`, `aria-valuemin={0}`, `aria-valuemax={100}`, `aria-valuenow={v}`, `aria-label={`${v}% ${label}`}`. Shows a continuous fill bar (`scaleX(v/100)`) with tick marks at 20/40/60/80, not the 20-cell design described in `design-system.md` (see Doc drift).

## Data models

```mermaid
classDiagram
  class TwinBrief {
    name: string
    profile: StyleProfile
    voiceNotes?: string
    examples: Example[]
  }
  class Example {
    text: string
    context?: string
  }
  class DraftRequest {
    twin: TwinBrief
    incoming: string
    steer?: string
    count?: 1 | 3
    lengthHint?: number
  }
  class Draft {
    text: string
    likeness: number
  }
  class DraftResponse {
    drafts: Draft[]
    mode: "model" | "offline"
  }
  class VoiceRequest {
    twin: TwinBrief
    samples: string[]
  }
  class VoiceResponse {
    notes: string
    mode: "model" | "offline"
  }
  class SpeakRequest {
    text: string
    voice: StockVoice
  }
  TwinBrief "1" --> "*" Example
  DraftRequest --> TwinBrief
  DraftResponse --> Draft
```

All five types (`TwinBrief`, `DraftRequest`, `Draft`, `DraftResponse`, `VoiceRequest`, `VoiceResponse`, `SpeakRequest`, `StockVoice`) are defined once in `lib/types.ts` and imported by both client and server code, per the structure rule that `lib/types.ts` is the contract. `sanitizeBrief()` and `sanitizeProfile()` in `lib/server/validate.ts` are the only place a `TwinBrief` is rebuilt from untrusted input; `LIMITS` in the same file is the single source for every size cap the Draft_Service and Voice_Service enforce.

The `Twin` type (browser-only, `lib/types.ts`) carries `voiceNotes?: string` with no accompanying mode field, which is the root cause of OI-2's feed/anatomy gap.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system, essentially a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Fallback drafts are deterministic

For all `TwinBrief` values and incoming strings, calling `fallbackDrafts(brief, incoming, n)` twice with the same arguments returns the same list of drafts in the same order.

**Validates: Requirements 5.5**

### Property 2: Fallback drafts are distinct and within count

For all `TwinBrief` values, incoming strings and requested counts `n`, `fallbackDrafts(brief, incoming, n)` returns exactly `n` drafts, and no two drafts are equal after removing case and non-alphanumeric characters.

**Validates: Requirements 5.6**

### Property 3: Lowercase profile yields lowercase drafts

For all `StyleProfile` values with `lowercaseRate > 0.6`, every draft returned by `fallbackDrafts()` for any incoming string is entirely lowercase.

**Validates: Requirements 5.9**

### Property 4: Likeness score is always in range

For all strings and all `StyleProfile` values, `Math.max(0, Math.min(100, Math.round(likeness(text, profile))))` as computed by `score()` is an integer between 0 and 100 inclusive, even when `likeness()` throws.

**Validates: Requirements 2.5, 2.6**

### Property 5: Meter clamps and rounds any value

For all numbers, `Meter`'s displayed value and `aria-valuenow` equal `Math.max(0, Math.min(100, Math.round(value)))`.

**Validates: Requirements 2.5**

### Property 6: Fallback voice notes come from profile numbers alone

For all `StyleProfile` values with `sampleCount > 0`, `fallbackVoiceNotes(profile, name)` returns a nonempty string built only from fields of `profile` and `name`, and for `sampleCount === 0` it returns exactly `"Not enough writing yet to describe a voice."`.

**Validates: Requirements 6.8**

Reflection on redundancy: an earlier draft also considered "fallback draft length matches profile average" and "fallback draft reuses a close-context example first" as separate properties. The length check is subsumed by the distinctness test above (the "distinct and within count" property) and adds no new failure mode beyond what that test and the unit test for context reuse already cover, so it is folded in as an assertion rather than kept as its own property. The context-reuse behavior is a specific example (given this context and this incoming text, the first draft is that example) rather than a universal property, so it stays a unit test, already present in `lib/fallback.test.ts`, not a property.

## Error handling

| Condition | Where | Status | Body / behavior |
|---|---|---|---|
| Body over byte cap | `readJson()` | 413 | `{ error: "too_large" }` |
| Invalid JSON | `readJson()` | 400 | `{ error: "invalid_json" }` |
| Body not an object | route | 400 | `{ error: "body_invalid" }` |
| `incoming` missing/blank | `str()` | 400 | `{ error: "incoming_required" }` |
| `incoming` too long | `str()` | 400 | `{ error: "incoming_too_long" }` |
| `count` not 1/3/undefined | route | 400 | `{ error: "count_invalid" }` |
| `lengthHint` out of range | route | 400 | `{ error: "lengthHint_invalid" }` |
| `steer` too long | `str()` | 400 | `{ error: "steer_too_long" }` |
| `samples` not an array | route | 400 | `{ error: "samples_invalid" }` |
| too many / too long samples | route | 400 | `{ error: "samples_too_many" }` / `{ error: "sample_too_long" }` |
| `text` missing/blank (speak) | `str()` | 400 | `{ error: "text_required" }` |
| `text` too long (speak) | `str()` | 400 | `{ error: "text_too_long" }` |
| `voice` missing/invalid | route | 400 | `{ error: "voice_invalid" }` |
| extra key in speak body | route | none today | should be 400, see OI-5 |
| no model key (draft/voice) | `generateDrafts`/`generateVoiceNotes` | 200 | `mode: "offline"`, fallback content |
| no model key (speak) | route | 503 | `{ error: "offline" }` |
| limiter rejects (draft/voice, weight 1) | route | 200 | `mode: "offline"` |
| limiter rejects (speak, weight 3) | route | 429 | `{ error: "rate_limited" }` |
| model timeout/throw/empty output | `generateDrafts`/`generateVoiceNotes` | 200 | falls back, `mode: "offline"` |
| `fallbackDrafts()` throws | `offlineTexts()` | 200 | `["ok"]` padding, `mode: "offline"` |
| `likeness()` throws | `score()` | 200 | that draft's likeness is 0 |
| unexpected error in handler | `handle()` | 500 | `{ error: "internal" }`, logs `err.name`-equivalent message slice only |
| speak synthesis throws | route | 503 | `{ error: "offline" }` |
| browser `fetch` to `/api/draft` fails | `lib/client.ts` `draft()` | n/a | local `fallbackDrafts()` + `likeness()`, `mode: "offline"` |
| browser `fetch` to `/api/speak` fails or non-200 | `lib/client.ts` `speak()` | n/a | returns `null`; page shows a static offline message today (OI-4) |

Every response from the Draft_Service, Voice_Service and Speak_Service carries `cache-control: no-store` through `json()` and the raw `Response` constructed in `speak/route.ts`.

## Testing strategy

Tests run with `npm test`, which is `node --test --experimental-strip-types lib/*.test.ts`, no network, no bundler. The feature has two layers:

- **Pure logic in `lib/`**: `fallbackDrafts()`, `fallbackVoiceNotes()`, `likeness()`, `score`-shaped helpers conceptually inside `generateDrafts`/`generateVoiceNotes` (the model call itself is excluded from unit tests since it needs network; `polish()`, `parseDrafts()`, `offlineTexts()` are exported only implicitly through `generateDrafts`, so they are exercised indirectly via `fallbackDrafts` tests and would need export if direct unit coverage is wanted).
- **Route and UI behavior**: validation, labelling and status codes. These are example-based, not property-based, because they test specific contract rules (a given bad input yields a given error code) rather than a universal transformation.

PBT is appropriate for `fallbackDrafts()` and `fallbackVoiceNotes()` because they are pure functions over a large input space (arbitrary incoming text, arbitrary `StyleProfile` values) with universal invariants (determinism, distinctness, length bounds, casing rules). It is not appropriate for `generateDrafts()`'s model branch (external network call), for the route handlers (thin validation plus status codes, best covered by example-based tests), or for `components/Meter.tsx` (simple clamping logic, already fully covered by a handful of boundary examples).

### Unit and integration tests

- `lib/fallback.test.ts` (existing): deterministic output, lowercase/period rules, formal-writer capitals, context reuse, Mara corpus average likeness of 70 or more (requirement 5.13). New property tests above are added in `lib/fallback.props.test.ts`, `lib/drafts.test.ts` and `lib/meter.test.ts`. They use plain `node:test` and a small seeded generator in `lib/testkit.ts` (a mulberry32 generator plus helpers that build random profiles and texts). Each property runs at least 100 iterations with fixed seeds, so a failure is reproducible, and is tagged with a comment in the form `// Feature: organ-mouth-drafting, Property N: <text>`. This deviates from the earlier idea of adding `fast-check`: the properties here are simple, the inputs are easy to generate by hand, and `tech.md` says tests run with `node --test` and that new dependencies need a strong reason. None was found, so no dependency is added.
- To make the pure parts reachable from `node --test`, the tasks move `polish()`, `parseDrafts()`, `score()`, `offlineTexts()`, the prompt builders and the mode decision out of `lib/server/ai.ts` into `lib/drafts.ts` (no `server-only`, imports with `.ts` extensions), extract the clamp and band logic of `components/Meter.tsx` into `lib/meter.ts`, move the label strings into `lib/labels.ts`, and add `parseDraftRequest()`, `parseVoiceRequest()` and `parseSpeakBody()` to `lib/server/validate.ts`. `lib/server/validate.ts` and `lib/server/http.ts` switch to `.ts` import extensions so tests can load them. Behaviour does not change except for OI-1 to OI-6.
- Route-level example tests (new, alongside existing `lib/*.test.ts` files, for logic extracted to testable functions where possible, since the route handlers themselves depend on `Request`/`Response` and environment variables): each 400/413/429/503 condition in the Error handling table, one example per condition.
- `components/Meter.tsx`: example tests for the four band words at their boundaries (39, 40, 59, 60, 79, 80) and for out-of-range inputs (-5, 150, 50.5).
- Manual or scripted check: with `AZURE_FOUNDRY_KEY` unset, `/api/draft`, `/api/voice` and `/api/speak` all answer without throwing (offline paths), confirming requirement 5.1 and the `/api/speak` 503 path end to end; this is an integration check, not a unit test, since it depends on environment configuration.

## Open issues

### OI-1: Copy label is optional and the button does not state it

**Rule**: `consent-and-labelling.md` item 6, "Copy to clipboard appends a new line and 'drafted with Doppel'. The button says so before you tap it."

**Evidence**: `app/(app)/draft/page.tsx` line 14 (`const LABEL = "· drafted with my Doppel";`), line 30 (`const [labelOn, setLabelOn] = useState(true);`), line 47 (`const t = texts[i] + (labelOn ? \`\n${LABEL}\` : "");`), line 122 (`<button className="btn sm primary" onClick={() => copy(i)}>{copied === i ? "Copied" : "Copy"}</button>`).

**Fix**: Remove `labelOn` and its checkbox. Always append the label. Change the button label to state the label text before the tap, for example `"Copy, labelled"`, and change `LABEL` to the exact copy from the rule, `"drafted with Doppel"`.

### OI-2: Organ labels are missing or reworded in four places

**Rule**: `consent-and-labelling.md` item 5 and `voice-and-tone.md`'s labelling table (`Fig. 5 · Mouth, gpt-5.4-mini`, `Fig. 5 · Mouth, offline, stitched from your phrases`, `Fig. 4 · Tongue, stylometry`).

**Evidence**:
- `app/(app)/draft/page.tsx` line 106: `` `Three drafts · written by ${res.mode === "model" ? "MOUTH gpt-5.4-mini" : "a stand-in built from your phrases"}` ``. Reworded, not the exact label text.
- `app/(app)/draft/page.tsx` line 120: `<Meter value={score} label={`like ${twin.name}`} compact />`. No Tongue label text next to the meter.
- `app/(app)/anatomy/page.tsx` line 67: `<span className="label"> · mouth, describing you</span>`. Same text for both `"model"` and `"offline"` voice notes, and lowercase/reworded rather than the Mouth_Label / Offline_Mouth_Label pair.
- `app/(app)/feed/page.tsx` line 126: `t.voiceNotes = (await describeVoice(t)).notes;`. Drops `.mode`, so the anatomy page has no mode to show a correct label from even if it wanted to.

**Fix**: Add `Twin.voiceNotesMode?: "model" | "offline"` to `lib/types.ts`, set it alongside `voiceNotes` in `feed/page.tsx`. Render the exact `Mouth_Label` / `Offline_Mouth_Label` / `Tongue_Label` strings (as literal text, in sentence case, styled by the existing `.label` CSS class per `voice-and-tone.md` section 1) in `draft/page.tsx` next to the drafts header and next to each `Meter`, and in `anatomy/page.tsx` next to the voice notes blockquote, switching on the stored mode.

### OI-3: Offline-padded drafts are still labelled as model drafts

**Rule**: `consent-and-labelling.md` item 5, "When `mode` is `offline`, show the offline label... Never hide the mode."

**Evidence**: `lib/server/ai.ts`, inside `generateDrafts()` (around the block starting `if (texts.length) { if (texts.length < count) { for (const f of offlineTexts(...))`), the function pads missing slots from `offlineTexts()` and still returns `mode: "model"` for the whole response.

**Fix**: Track whether any slot was filled by `offlineTexts()` inside that branch; if so, return `mode: "offline"` for the whole response, matching requirement 1.11.

### OI-4: Read-aloud has no offline fallback and no label during playback

**Rule**: `consent-and-labelling.md` item 7, "Read-aloud is announced as a stock voice that is not yours, before and while it plays," and the tech.md offline-fallback table's `/api/speak` row, "HTTP 204, and the client uses `speechSynthesis` with a default system voice."

**Evidence**: `lib/client.ts` `speak()` (around line 101 to 112) returns `null` on any non-200 response or thrown error, with no `speechSynthesis` call anywhere in `app/`, `lib/` or `components/` (confirmed by search). `app/(app)/draft/page.tsx` line 55 shows a static notice, `"The voice box is offline right now. The drafts still work."`, only on failure, and the VOICE BOX sentence at the bottom of the settings card is a fixed paragraph, not tied to when audio is queued or playing.

**Fix**: In `lib/client.ts` `speak()`, on a non-200 response or thrown error, return a sentinel (for example `{ mode: "offline" }`) instead of `null`. In `draft/page.tsx` `say()`, on that sentinel, call `window.speechSynthesis.speak(new SpeechSynthesisUtterance(text))` with a default system voice when `"speechSynthesis" in window`, else show the "read-aloud is unavailable, the drafts still work" notice (requirement 4.13). Show the Voice_Box_Label (or the system-voice variant of it) from the moment `say()` is called until playback ends, not only as a static paragraph.

### OI-5: Speak route accepts extra keys

**Rule**: `consent-and-labelling.md` item 15, "`/api/speak` accepts exactly `{ text, voice }`... Any other key returns 400."

**Evidence**: `app/api/speak/route.ts` lines 12 to 17 read `body.text` and `body.voice` and never check `Object.keys(body)` against `["text", "voice"]`.

**Fix**: After `isObj(body)`, add a check that every key in `body` is one of `"text"` or `"voice"`, calling `bad("body_invalid")` otherwise.

### OI-6: Server logs can echo model output or response text

**Rule**: `consent-and-labelling.md`, "Server logging": "When a model call fails, log `err.name` and the HTTP status only, because SDK error messages can echo the prompt."

**Evidence**: `lib/server/ai.ts` inside `generateDrafts()`'s catch block and inside `generateVoiceNotes()`'s catch block, both call `console.warn("[doppel] draft model failed:", e instanceof Error ? e.message : "unknown")` / `console.warn("[doppel] voice model failed:", e instanceof Error ? e.message : "unknown")`. `app/api/speak/route.ts` line 30 calls `console.warn("[doppel] tts failed:", e instanceof Error ? e.message : "unknown")`. `chat()` in `lib/server/ai.ts` (around line 69) calls `(await res.json())` directly; a non-JSON body throws a `SyntaxError` whose message can quote the response text, and that message then reaches one of the `console.warn` calls above. `lib/server/http.ts`'s `handle()` logs `e.message.slice(0, 200)` for unexpected errors, which can likewise carry quoted response or request-derived text.

**Fix**: Replace every `e.message` in these five call sites with `e instanceof Error ? e.name : "unknown"` and, where available, the HTTP status already carried in the error (for example the `foundry_${status}` pattern already used in `foundryFetch()`, which can be parsed for the status instead of logged as a raw message). Wrap `res.json()` in `chat()`, `embed()` and `transcribe()` in a `try`/`catch` that rethrows a fixed `Error("bad_output")` so a `SyntaxError` with quoted body text never reaches a log call.

## Doc drift to settle, not rule breaks

The code was followed when requirements.md was written; `tech.md` and `design-system.md` describe different numbers or components. No code change is needed for these:

- Speak text limit: code allows 600 characters (`app/api/speak/route.ts`), `tech.md` says 400.
- Speak offline answer: code returns 503 or 429 (`app/api/speak/route.ts`), `tech.md` says HTTP 204.
- Draft output tokens: code uses `300 + 200 * count`, 900 for three drafts (`lib/server/ai.ts`), `tech.md` says a maximum of 400.
- Voice notes length: `tech.md` says a 3-line description, `fallbackVoiceNotes()` returns one paragraph of up to three sentences.
- Likeness meter: `design-system.md` describes a 20-cell meter in `components/LikenessMeter.tsx`; the code has `components/Meter.tsx`, a continuous bar with band words.
- An older draft of this spec described "rescore below 50 and retry," "sort by likeness," "tap meter for reasons," "voice chosen in settings, default sage," "limit of 20 drafts per IP per 10 minutes" and "204 on speak failure." None of these exist in the code and they are not carried forward.
