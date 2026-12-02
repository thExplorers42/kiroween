# Design Document

## Overview

A client recorder (`components/Recorder.tsx`) produces a `Blob`. The feed screen posts it as `FormData` to `app/api/transcribe/route.ts`, which forwards it to the `gpt-4o-transcribe-diarize` deployment on the Azure OpenAI deployments endpoint and maps the answer to `TranscribeResponse`. The browser shows `components/SpeakerPicker.tsx`, then turns the chosen speaker's segments into `Sample[]` with `samplesFromSegments()` in `lib/parse.ts` and saves them through `addSamples()` in `lib/store.ts`. After that the TONGUE and MEMORY pick them up like any other samples.

## Architecture

```mermaid
sequenceDiagram
  participant U as app/feed/page.tsx
  participant Rec as components/Recorder.tsx
  participant API as app/api/transcribe/route.ts
  participant L as lib/server/limit.ts
  participant AI as lib/server/ai.ts
  participant P as components/SpeakerPicker.tsx
  participant S as lib/store.ts
  U->>Rec: record or upload or sample note
  Rec-->>U: Blob (webm/opus or mp4)
  U->>API: multipart file
  API->>L: limit(req, "transcribe")
  alt allowed and key present
    API->>AI: transcribe(blob, 30 s)
    AI-->>API: diarized segments
    API-->>U: TranscribeResponse mode "model"
  else offline
    API-->>U: { segments: [], text: "", mode: "offline" }
  end
  U->>P: segments
  P-->>U: chosen speaker or cancel
  U->>S: addSamples(samplesFromSegments(segments, speaker))
```

## Components and interfaces

### `components/Recorder.tsx`

```ts
type Props = { onDone: (audio: Blob) => void; maxSeconds?: number }; // default 120
```

- Picks the first supported type from `["audio/webm;codecs=opus", "audio/mp4"]` with `MediaRecorder.isTypeSupported`.
- Level meter from an `AnalyserNode`, drawn as 12 phosphor cells, frozen under reduced motion.
- Stops all tracks on stop and unmount, so the browser mic indicator goes off.
- Start, Stop, Play, Discard and Send are 44 px buttons.

### `app/api/transcribe/route.ts`

- `export const runtime = "nodejs"` and `maxDuration = 60`.
- Reads `formData()`, takes `file`, checks `size <= 4 * 1024 * 1024` and `type.startsWith("audio/")`. Otherwise 400.
- Calls `limit(req, "transcribe")`.
- `transcribe()` in `lib/server/ai.ts` posts to `https://${AZURE_FOUNDRY_RESOURCE}.openai.azure.com/openai/deployments/gpt-4o-transcribe-diarize/audio/transcriptions?api-version=2025-04-01-preview` with `file`, `response_format=diarized_json` and `chunking_strategy=auto`. If `diarized_json` is rejected, it retries once with `json` and returns one speaker.
- Maps raw speaker ids to "Speaker A", "Speaker B" by first appearance. Rounds `start` and `end` to 0.1 s.
- Logs route, mode, segment count, speaker count, audio size in KB and latency. Never the text.

### `lib/parse.ts` addition

```ts
export function samplesFromSegments(
  segments: TranscribeResponse["segments"],
  me: string,
): Sample[];
```

Merges consecutive segments from the same speaker, splits runs over 40 words at `.`, `?` or `!`, sets `context` to the previous other-speaker segment, ids from FNV-1a like other samples.

### `components/SpeakerPicker.tsx`

Radio cards, one per speaker, with the first two segments quoted and a count. A "None of these is me" option discards everything.

### Sample note

- `public/samples/mara-note.mp3`: about 25 seconds, two fictional speakers, Mara and her sister, generated with two different stock TTS voices so no real person's voice is used. The script and the generation command go in `lib/seed.ts` as comments.
- `lib/seed.ts` exports `MARA_NOTE_TRANSCRIPT: TranscribeResponse` with `mode: "offline"` for the offline path.

## Data models

`TranscribeResponse` and `Sample` from `lib/types.ts`. `source: "voice"` already exists. No new types.

## Error handling

| Case | Behaviour |
|---|---|
| Permission denied or no `MediaRecorder` | Message plus "Try the sample note" and "Upload a file" |
| File too big or not audio | Rejected in the browser before upload |
| Offline answer | "The ear is resting." Offer the stored transcript for the sample note, or a text box to type the note |
| Zero segments from the model | "Didn't catch any words. Try again closer to the mic." |
| Model returns one speaker for a two-person note | Picker shows "Is this you?", the user can cancel |

## Testing strategy

- `lib/parse.test.ts`: `samplesFromSegments` keeps only the chosen speaker, sets context, splits long runs, produces stable ids.
- Recorder and permission paths are checked in the ship check with Playwright: deny the microphone permission and confirm the fallback options show; run the sample note end to end.
- The `privacy-audit` hook checks that the transcribe route never writes audio and never logs text.
