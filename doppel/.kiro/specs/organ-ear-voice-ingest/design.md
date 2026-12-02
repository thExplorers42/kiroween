# Design Document

## Overview

The EAR is mostly built. `components/Recorder.tsx` records a `Blob`. `lib/client.ts` `transcribe()` posts it as multipart form data to `app/api/transcribe/route.ts`, which validates it, checks the rate limit, and calls `transcribe()` in `lib/server/ai.ts`. That function calls the `gpt-4o-transcribe-diarize` deployment and maps the answer with `mapSegments()`. The feed screen, `app/(app)/feed/page.tsx`, shows the transcript in the `SpeakerPick` component. When the user picks a speaker, that speaker's segments become `Sample` objects with `source: "voice"` in the pending list. "Build my twin" then saves them with `saveTwin()`, and the TONGUE and MEMORY organs treat them like any other sample.

This design keeps the code as it is, with four exceptions that break a hard rule (open issues OI-1 to OI-4) and one missing feature from the brief (upload, Requirement 2). It also extracts two pure functions so `npm test` can reach them.

Differences from the old draft that the code settled: the speaker labels are "A", "B", not "Speaker A"; the recording limit is 90 seconds and the upload limit is 8 MiB; the route uses `limitModel(req, 3)` with the shared `CAPS`, not a separate "6 per IP per hour" limit; the model timeout is 45 seconds; the sample note is `public/demo/voice-note.mp3` with `DEMO_VOICE_TRANSCRIPT` in `lib/seed.ts`; there is no playback, discard, "Is this you?" or "None of these is me" step; `context` is not set on voice samples; long runs are not split.

## Architecture

```mermaid
sequenceDiagram
  participant F as Feed_Screen (feed/page.tsx)
  participant R as Recorder.tsx
  participant C as lib/client.ts transcribe
  participant T as api/transcribe/route.ts
  participant L as lib/server/limit.ts
  participant A as lib/server/ai.ts
  participant M as gpt-4o-transcribe-diarize
  participant P as SpeakerPick
  R-->>F: onDone(blob, voice-note.webm)
  F->>C: transcribe(blob, filename)
  C->>T: POST multipart file
  T->>T: size, content type, file type checks
  T->>L: limitModel(req, 3)
  alt key set and limit ok
    T->>A: transcribe(file, audio.ext)
    A->>M: diarized_json, chunking auto, 45 s
    M-->>A: raw segments
    A-->>T: mapSegments result
    T-->>C: TranscribeResponse mode model
  else no key, limit hit, timeout, bad output
    T-->>C: segments empty, mode offline (target, see OI-1)
  end
  C-->>F: TranscribeResponse
  F->>P: segments and mode
  P-->>F: onPick(speaker)
  F->>F: add pending samples source voice
```

The sample note takes the same path. When the call fails, the feed screen substitutes `DEMO_VOICE_TRANSCRIPT` with `mode: "offline"`.

```mermaid
flowchart TD
  S[Sample note tapped] --> N[fetch /demo/voice-note.mp3]
  N --> Q[Client_Transcribe]
  Q -->|ok| X[TranscribeResponse model]
  Q -->|any failure| D[DEMO_VOICE_TRANSCRIPT offline]
  X --> P[SpeakerPick, demo flag set]
  D --> P
  P -->|pick| W[Notice: Mara's words, nothing added]
```

## Components and interfaces

### `components/Recorder.tsx` (Requirements 1, 7.1)

```ts
export function Recorder(props: { onDone: (blob: Blob, filename: string) => void; disabled?: boolean }): JSX.Element
```

- `MAX_SECONDS = 90`. A one second interval stops the recorder when the count reaches it (1.3).
- `start()` returns early with state `unsupported` when `MediaRecorder` or `navigator.mediaDevices.getUserMedia` is missing (1.6). A thrown error sets state `denied` (1.5).
- The type comes from `["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(MediaRecorder.isTypeSupported)`, else the browser default (1.1).
- `onstop` calls `stopAll()` (clears the timer and animation frame, stops every track) and then `onDone(new Blob(chunks, { type: mime }), "voice-note.m4a" | "voice-note.webm")` (1.4).
- `pulse("ear", 800)` runs at start. The level ring comes from an `AnalyserNode` peak (1.2).
- The idle hint reads "Up to 90 seconds. Audio is sent once to be transcribed, then dropped." (7.1).
- The button is disabled through the `disabled` prop, which the feed screen sets while `voiceBusy` is true (1.7).

### `app/api/transcribe/route.ts` (Requirement 3)

`POST` wrapped in `handle()` from `lib/server/http.ts`. `runtime = "nodejs"`, `dynamic = "force-dynamic"`, `maxDuration = 60`. Constants: `MAX_BYTES = 8 * 1024 * 1024` and the `EXT` table of 12 types (3.4).

Order of checks:

1. `content-length` above `MAX_BYTES + 64_000` gives 413 `too_large` (3.2).
2. Content type not multipart gives 400 `multipart_required`. `formData()` failure gives 400 `multipart_invalid`. Missing or string `file` gives `file_required`. Size 0 gives `file_empty`. Size above `MAX_BYTES` gives 413 (3.2, 3.3).
3. The type, split at `;`, trimmed and lowercased, must be in `EXT`, else 415 `unsupported_audio` (3.4).
4. `modelConfigured()` and `limitModel(req, 3)` (3.9, 3.10).
5. `transcribe(file, \`audio.${ext}\`)` and `json<TranscribeResponse>({ ...out, mode: "model" })`. `json()` sets `Cache-Control: no-store` (3.1, 3.5, 3.13).

Only `form.get("file")` is read, so extra form fields are ignored (7.2). The file is a `File` held in memory and handed to a `fetch` `FormData`. No `fs`, Blob storage or `db()` call exists on this path (3.11).

### `lib/server/ai.ts` (Requirements 3.1, 3.6, 3.7, 3.8)

```ts
export const TIMEOUTS = { chat: 12_000, embed: 10_000, tts: 20_000, transcribe: 45_000 } as const;
export type Segment = { speaker: string; text: string; start?: number; end?: number };
export function mapSegments(raw: RawSeg[]): Segment[];
export async function transcribe(file: Blob, filename: string): Promise<{ text: string; segments: Segment[] }>;
```

- `transcribe()` posts to `deployments/gpt-4o-transcribe-diarize/audio/transcriptions?api-version=2025-04-01-preview` through `foundryFetch()`, which adds the `api-key` header and aborts at `TIMEOUTS.transcribe`. It sends `file`, `response_format` and `chunking_strategy=auto`.
- The first attempt uses `diarized_json`. Only an error with message `foundry_400` triggers the second attempt with `json`. Any other error is rethrown.
- With no mapped segments and non-empty `text`, it returns `[{ speaker: "A", text }]` (3.8).
- `mapSegments()` skips empty text, labels speakers "A" to "Z" and then "S27" and so on by first appearance, merges consecutive same-speaker segments with a single space, keeps the earliest `start` and the latest `end`, rounds to two decimals and clamps `start` to 0 or more (3.7).

Extraction (Task 1.1): move `mapSegments`, `Segment` and `RawSeg` to `lib/segments.ts`, a pure file with no imports, and import them back into `ai.ts`. The reason is testing: `ai.ts` imports through the `@/` alias, which `node --test --experimental-strip-types` cannot resolve.

### `lib/client.ts` (Requirements 5.1, 6.3)

```ts
export async function transcribe(file: Blob, filename: string): Promise<TranscribeResponse>;
```

Builds `FormData` with `file`, posts to `/api/transcribe` inside `using("ear", ...)`, and throws `ApiFail(status, message)` for any non-OK status. `using()` in `lib/organs.ts` lights the EAR while the promise runs and marks it offline when the result has `mode: "offline"`.

### `app/(app)/feed/page.tsx` (Requirements 1.7, 2, 4, 5, 6)

State: `voice: TranscribeResponse | null`, `voiceBusy`, `voiceErr`, `pending: Sample[]`.

- `runTranscribe(blob, filename, demo = false)`: sets busy, calls `transcribe()`, and on failure with `demo` true sets `voice` to `DEMO_VOICE_TRANSCRIPT` with `mode: "offline"` and `pulse("ear", 900, true)` (5.2). With `demo` false it shows `voiceErr` (6.5).
- `useSampleNote()`: fetches `/demo/voice-note.mp3` and calls `runTranscribe(blob, "voice-note.mp3", true)` (5.1).
- `SpeakerPick`: lists segments, shows "Ear heard N voices", the tag "stored transcript" when offline, the question "Which voice is yours?" and one "Speaker X is me" button per speaker (4.2).
- The `onPick` callback builds samples from the picked speaker's trimmed non-empty segments and calls `add(samples, "ear")`. `add()` skips texts already present, keeps the last `MAX_SAMPLES = 2000`, and pulses the EAR and TONGUE (4.3, 4.4). It then calls `setVoice(null)`.
- When `ready && !consent`, the page returns the consent link before any tab renders (4.1).
- The transcript lives in `useState` only (4.5, 7.3).

Extraction (Tasks 1.2 and 1.4): move the segment-to-sample step into `samplesFromVoice(segments, speaker): Sample[]` in `lib/parse.ts`, next to `samplesFromChat`, and the dedupe and cap step of `add()` into `mergeSamples(existing, pending, incoming, max): Sample[]` in the same file, so both are testable. Behaviour does not change.

Error type (Task 5.1): `foundryFetch()` throws `FoundryError` with a numeric `status` in place of the `foundry_<status>` message, so the route can log `err.name` and the status without reading a message.

### Upload (Requirement 2, new)

Add a hidden `<input type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.webm,.aac">` and a button "Upload a voice note" in the Voice note tab. A new pure helper `checkAudioFile(file: { type: string; size: number }): { ok: true; ext: string } | { ok: false; reason: string }` in `lib/audio.ts` holds the type table and the 8 MiB limit. The route's `EXT` table and `MAX_BYTES` move into `lib/audio.ts` so the browser and the route share one definition. The helper strips parameters and lowercases the type like the route. On success the page calls `runTranscribe(file, file.name)`. Both paths go through the same route, so the server checks still apply.

### Sample note (Requirement 5)

- `public/demo/voice-note.mp3`, about 245 KB, well under the 8 MiB limit.
- `DEMO_VOICE_TRANSCRIPT` in `lib/seed.ts`: five merged segments, "A" is Mara, "B" is her sister Jo.
- Both speakers are fictional, so the sample note holds no real person's voice.
- Target behaviour (OI-3): `runTranscribe` records `demo` in state as `voiceIsDemo`. `onPick` checks it and, when true, calls no `add()`, closes the picker and shows the notice (5.3, 5.4).

### Labels (Requirement 6)

`SpeakerPick` header gets a `.label` element with the organ label in sentence case, for example "Fig. 1 · Ear, transcribe-diarize", and CSS uppercases it (6.1). For offline answers it shows the offline EAR label (6.2, OI-2). The idle and busy lines use `className="whisper caret"` with `role="status"` and the text "the ear is listening" (6.4). The offline and 4xx messages use `className="notice amber" role="alert"` (6.5, 6.6).

## Data models

No new shared types. Existing ones, all in `lib/types.ts`:

```ts
export type Sample = { id: string; text: string; source: "paste" | "whatsapp" | "text" | "voice" | "seed"; context?: string; /* ... */ };
export type TranscribeResponse = {
  segments: { speaker: string; text: string; start?: number; end?: number }[];
  text: string;
  mode: "model" | "offline";
};
```

Voice samples are `{ id: newId(), text, source: "voice" }` with no `context` and no timestamp. Audio is never a stored field. Nothing about the EAR is written to Neon: rooms are the only stored copy, and a room only holds a `TwinBrief`.

## Correctness Properties

*A property is a characteristic that should hold across all valid executions. These cover the pure functions only. The model call, the route and the browser APIs are checked with examples.*

### Property 1: Adjacent segments never share a speaker

For all raw segment lists, no two neighbouring segments in `mapSegments(raw)` have the same speaker.

**Validates: Requirements 3.7**

### Property 2: Speaker labels follow first appearance

For all raw segment lists with up to 26 distinct speakers, the labels in `mapSegments(raw)` are "A", "B", "C" and so on in order of first appearance, and the 27th speaker is "S27".

**Validates: Requirements 3.7**

### Property 3: Mapping keeps text and order

For all raw segment lists, joining the output texts with a single space gives the same string as joining the trimmed non-empty input texts with a single space, in the same order.

**Validates: Requirements 3.7**

### Property 4: Unusable input maps to nothing

For all raw segment lists whose texts are empty, whitespace or not strings, `mapSegments(raw)` returns `[]`, and `start` is never negative in any output.

**Validates: Requirements 3.7, 3.8**

### Property 5: Only the picked speaker becomes samples

For all segment lists and all chosen speakers, every sample from `samplesFromVoice(segments, me)` has `source: "voice"` and a text that came from a segment of `me`, the count equals the non-empty trimmed segments of `me`, and ids are unique.

**Validates: Requirements 4.3**

### Property 6: Merging samples skips duplicates and caps the list

For all existing, pending and incoming sample lists, `mergeSamples` adds no text that is already present, and the result holds at most the cap, keeping the last items.

**Validates: Requirements 4.4**

### Property 7: Audio file check matches the route table

For all types and sizes, `checkAudioFile` accepts a file exactly when its type, with parameters removed and lowercased, is in the shared table and its size is above 0 and at most 8 MiB.

**Validates: Requirements 2.2, 2.3, 3.4**

## Error handling

| Case | Behaviour today | Target |
|---|---|---|
| Permission denied | Recorder state `denied`, message points to the sample note | Same (1.5) |
| No `MediaRecorder` | State `unsupported`, same pointer | Same (1.6) |
| File too big (route) | 413 `too_large`, feed shows "couldn't hear that one" | Same (3.2, 6.5) |
| Wrong content type or empty | 400 codes | Same (3.3) |
| Unsupported audio type | 415 `unsupported_audio` | Same (3.4) |
| Model key missing | 503 `offline` | 200 offline body (3.10, OI-1) |
| Rate limit hit | 429 `rate_limited`, copy says "enough for today" | 200 offline body (3.10, OI-1) |
| Model timeout or error | 503 `offline`, `console.warn` with `e.message` | 200 offline body, log `err.name` and status (3.10, 3.12, OI-1, OI-4) |
| Model `diarized_json` rejected | One retry with `json`, one speaker | Same (3.6, 3.8) |
| Zero segments | Picker shows "Ear heard 0 voices" | Empty-state copy with next actions (6.6, OI-1) |
| Sample note fetch or call fails | Stored transcript shown, tagged | Same (5.2) |

## Testing strategy

Property-based testing fits the pure functions only. The model call, the route and the browser APIs use examples and a Playwright walk. The repo has no property-test library and the tech rules forbid new dependencies without a reason, so properties are written with the seeded generator pattern used by the sibling specs (a small mulberry32 helper in `lib/testkit.ts` if it exists by then, else inline in the test file), 100 iterations each. Tests import with the `.ts` extension and need no network.

`lib/segments.test.ts` (3.7, 3.8):

- Property, invariant: for random raw segments, no two adjacent output segments share a speaker.
- Property, invariant: output speakers are exactly "A", "B", "C" and so on in first appearance order, for up to 26 speakers; the 27th is "S27".
- Property, invariant: the output text joined by a space equals the non-empty input texts joined by a space after trimming, in order, when grouped by merge.
- Property, error conditions: input with only empty or non-string text returns `[]`; non-number `start` and `end` are omitted; `start` is never negative.
- Example: rounding of 1.005 style values to two decimals.

`lib/parse.test.ts` additions (4.3, 4.4):

- Property, invariant: `samplesFromVoice(segments, me)` returns only text of segments by `me`, every sample has `source: "voice"`, and ids are unique.
- Property, metamorphic: the count of samples for speaker X equals the count of non-empty trimmed segments of X.
- Example: whitespace-only segment is skipped; unknown speaker returns `[]`.

`lib/audio.test.ts` (2.2, 2.3, 3.4): table-driven examples for each supported type with parameters (`audio/webm;codecs=opus`), uppercase, an unsupported type, size 0, size exactly 8 MiB and 8 MiB plus 1.

Route and browser checks, as examples (Playwright at 390 px against a Vercel preview, per `.kiro/steering/tech.md`; no local server, the Mac overheats):

- Deny the microphone and confirm the denied message and the sample note button (1.5, 1.6).
- Run the sample note end to end: transcript shown with the EAR label, pick "Speaker A is me", confirm the notice and that "Collected" stays at 0 messages (5.1, 5.3, 5.4, 6.1).
- With the model key removed from the preview env, confirm status 200 and `mode: "offline"` from `/api/transcribe`, and the stored transcript path for the sample note (3.10, 5.2, 6.2, 6.6).
- Post a 9 MB file, a non-multipart body, a form with no file, an empty file, and a text file with type `text/plain`, and check 413, 400, 400, 400, 415 (3.2 to 3.4).
- Post a form with an extra `voice` field and confirm it is ignored (7.2).
- Check that no Vercel log line from the route contains transcript text (3.12), with the `privacy-audit` hook as the standing check (3.11, 3.12, 3.13, 7.1).
- With no consent record, open `/feed` and confirm no recorder renders (4.1).
- Reload after a pick and confirm the transcript is gone (4.5, 7.3).

The EAR's pulse, the 90 second stop, the level ring and the busy line (1.2, 1.3, 1.7, 6.3, 6.4) are checked in the same Playwright walk with Chromium's fake media flags `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`.

## Differences from steering that this spec keeps

The code is followed here, and `.kiro/steering/tech.md` should be updated to match:

- Upload limit: code 8 MiB (`MAX_BYTES`), tech.md says max 4 MB.
- Recording limit: code 90 seconds (`MAX_SECONDS`), tech.md says max 120 s.
- Model timeout: code 45 s, tech.md agrees.
- `lib/server/ai.ts` does not start with `import "server-only"` although tech.md requires it for every file in `lib/server/`. This is outside the EAR spec, so it is not an open issue here, but it is the reason `mapSegments` moves out of that file.

## Open issues

Each issue is a place where the code breaks a rule in `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`. Each has a Fix task in tasks.md.

### OI-1: the offline path is an error, not an answer

Rule: consent-and-labelling "Works with no model" rule 16 says that when a limit trips, the key is missing or a model times out, every feature falls back to a deterministic offline path and the UI says so. tech.md adds that `/api/transcribe` answers a `TranscribeResponse` with no segments and status 200.

Code: `app/api/transcribe/route.ts` answers `error(503, "offline")` for a missing key or a model failure and `error(429, "rate_limited")` for a limit. `app/(app)/feed/page.tsx` only has a fallback for the sample note. A user's own recording gets "The Ear couldn't hear that one", or "The Ear has had enough for today" even for the per-minute limit. A zero-segment answer would show a picker with no voices.

Requirements: 3.10, 6.2, 6.6. Fix task: 2.

### OI-2: the transcript carries no organ label

Rule: consent-and-labelling rule 5 says every model output shows the organ that made it, and the offline label shows when `mode` is `"offline"`.

Code: `SpeakerPick` shows "Ear heard N voices" and a "stored transcript" tag, but not `Fig. 1 · Ear, transcribe-diarize`. The `.kiro/steering/voice-and-tone.md` table has no offline label for the EAR, so the offline wording needs a decision. Proposed: `Fig. 1 · Ear, stored transcript`, to be added to that table in the same change.

Requirements: 6.1, 6.2. Fix task: 3.

### OI-3: the sample note can fill a user's twin with Mara's words

Rule: consent-and-labelling rule 1 says Doppel never builds a twin of someone else on purpose, and product.md gives judges the Mara twin so they can walk every beat with no data of their own.

Code: after the sample note, "Speaker A is me" adds Mara's lines to `pending` as `source: "voice"` samples. "Build my twin" then saves them into the user's own twin, and for a user with a real twin they would be merged into it.

Requirements: 5.3, 5.4. Fix task: 4.

### OI-4: the route logs `err.message`

Rule: the Server logging section of consent-and-labelling allows route name, mode, status code, latency, offline reason, counts and room code, and says that when a model call fails the log carries `err.name` and the HTTP status only, because SDK error messages can echo the prompt.

Code: `app/api/transcribe/route.ts` logs `e.message`. For a response that cannot be parsed, a `SyntaxError` message can include a piece of the model's body, which may hold the transcript. `handle()` in `lib/server/http.ts` also logs `e.message.slice(0, 200)` for unexpected errors; the transcribe route is its only EAR path, so the fix covers the route and notes `handle()` for the owner of that file.

Requirements: 3.12. Fix task: 5.
