# Requirements Document

## Introduction

The EAR lets people who talk more than they type feed their twin. The user records a voice note in the browser with `MediaRecorder`, or uploads one. The browser posts the audio once to `POST /api/transcribe`, which calls the `gpt-4o-transcribe-diarize` deployment and returns speaker-labelled segments. The user picks which speaker is them, and only that speaker's segments become samples with `source: "voice"`. Users with no microphone, such as judges, can run a bundled sample note whose transcript is also stored in the app.

This spec describes the code that exists in `components/Recorder.tsx`, `app/api/transcribe/route.ts`, `lib/server/ai.ts`, `lib/client.ts`, `app/(app)/feed/page.tsx` and `lib/seed.ts`. Where the code breaks a rule in `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`, the requirement states the rule, and design.md lists the gap as an open issue with a Fix task. Upload (Requirement 2) is in the brief but not yet in the code, so it has its own task.

Hard rules this organ carries: own voice only, consent before ingest, the user picks their own speaker, audio is never stored, no voice cloning, and a usable answer when the model is not available.

## Glossary

- **EAR**: The organ that turns voice into text. It is gpt-4o-transcribe-diarize behind `/api/transcribe`.
- **Recorder**: The client component `components/Recorder.tsx` that records a voice note with `MediaRecorder`.
- **Feed_Screen**: The page `app/(app)/feed/page.tsx`, with its Voice note tab.
- **Transcribe_Route**: The route handler `app/api/transcribe/route.ts`.
- **Transcriber**: The function `transcribe()` in `lib/server/ai.ts`, which calls the model with a timeout.
- **Segment_Mapper**: The function `mapSegments()` in `lib/server/ai.ts` that merges and relabels raw segments.
- **Client_Transcribe**: The function `transcribe()` in `lib/client.ts` that posts the audio and lights the EAR.
- **Speaker_Picker**: The component `SpeakerPick` in `app/(app)/feed/page.tsx` that shows the transcript and asks which voice is the user's.
- **Segment**: One speaker-labelled piece of text, `{ speaker, text, start?, end? }`, as in `TranscribeResponse` in `lib/types.ts`.
- **Speaker label**: A letter "A", "B", "C" and so on, given in order of first appearance. For the 27th speaker and beyond the label is "S27", "S28" and so on.
- **TranscribeResponse**: The shared type `{ segments, text, mode }` in `lib/types.ts`.
- **Mode**: `"model"` when gpt-4o-transcribe-diarize answered, `"offline"` when a stored or empty answer is used.
- **Sample note**: The bundled audio `public/demo/voice-note.mp3`, about 30 seconds, with two fictional speakers: Mara ("A") and her sister Jo ("B").
- **Stored transcript**: `DEMO_VOICE_TRANSCRIPT` in `lib/seed.ts`, the captured transcript of the sample note.
- **Pending samples**: The `pending` list in Feed_Screen, the samples collected but not yet saved into a twin by "Build my twin".
- **Consent**: The record `doppel.consent.v1` in localStorage, read through `useConsent()` in `lib/store.ts`.
- **Organ label**: The caps monospace label that names the organ and technology next to an output, as listed in `.kiro/steering/voice-and-tone.md`.

## Requirements

### Requirement 1: Record a voice note

**User Story:** As someone who talks more than I type, I want to record myself in the browser, so that my twin learns how I phrase things out loud.

#### Acceptance Criteria

1. WHEN the user taps the button labelled "Record a voice note", THE Recorder SHALL request the microphone with `getUserMedia({ audio: true })` and start a `MediaRecorder` using the first supported type from `audio/webm;codecs=opus`, `audio/mp4` and `audio/webm`, or the browser default when none is supported.
2. WHILE a recording is in progress, THE Recorder SHALL show the elapsed seconds against the 90 second limit, show a live input level from an `AnalyserNode`, and change the button label to "Stop recording".
3. WHEN the elapsed time reaches 90 seconds, THE Recorder SHALL stop the recording.
4. WHEN a recording stops, THE Recorder SHALL stop every microphone track and call `onDone` once with the audio `Blob` and the filename `voice-note.m4a` for an mp4 type or `voice-note.webm` for any other type.
5. IF the microphone permission is denied or `getUserMedia` fails, THEN THE Recorder SHALL show "Microphone blocked. Allow it in your browser, or use the sample note below."
6. IF `MediaRecorder` or `navigator.mediaDevices.getUserMedia` is missing, THEN THE Recorder SHALL show "This browser can't record. Use the sample note below."
7. WHILE a transcription is in progress, THE Feed_Screen SHALL disable the Recorder and the sample note button.

### Requirement 2: Upload a voice note

**User Story:** As someone with voice notes already on my phone, I want to upload one, so that I do not have to say it again.

#### Acceptance Criteria

1. WHERE the Voice note tab is open, THE Feed_Screen SHALL offer a file input labelled "Upload a voice note" for audio files.
2. WHEN the user picks a file whose type is in the Transcribe_Route type table (webm, mp4, m4a, aac, mp3, wav, ogg) and whose size is at most 8 MiB, THE Feed_Screen SHALL send the file through Client_Transcribe.
3. IF the picked file is larger than 8 MiB or its type is not in the Transcribe_Route type table, THEN THE Feed_Screen SHALL reject the file before upload and give a plain reason.

### Requirement 3: Transcription with speaker labels

**User Story:** As a user, I want the note split by who is speaking, so that only my words go into my twin.

#### Acceptance Criteria

1. WHEN a valid audio file is posted, THE Transcriber SHALL call the `gpt-4o-transcribe-diarize` deployment with `response_format` `diarized_json` and `chunking_strategy` `auto`, abort after 45 seconds, and THE Transcribe_Route SHALL answer `TranscribeResponse` with `mode: "model"`.
2. IF the `content-length` header is above 8 MiB plus 64,000 bytes or the file is larger than 8 MiB, THEN THE Transcribe_Route SHALL answer status 413 with `too_large`.
3. IF the request is not `multipart/form-data`, cannot be parsed, has no `file` part, or the file is empty, THEN THE Transcribe_Route SHALL answer status 400 with `multipart_required`, `multipart_invalid`, `file_required` or `file_empty` respectively.
4. IF the file type, with parameters removed and lowercased, is not one of `audio/webm`, `video/webm`, `audio/mp4`, `audio/m4a`, `audio/x-m4a`, `audio/aac`, `audio/mpeg`, `audio/mp3`, `audio/wav`, `audio/x-wav`, `audio/wave` or `audio/ogg`, THEN THE Transcribe_Route SHALL answer status 415 with `unsupported_audio`.
5. THE Transcribe_Route SHALL name the forwarded file `audio.<ext>` with the extension taken from the type table, and SHALL ignore the filename the client sent.
6. IF the model answers HTTP 400 to `diarized_json`, THEN THE Transcriber SHALL retry once with `response_format` `json`.
7. THE Segment_Mapper SHALL drop segments with no text, merge consecutive segments of the same speaker into one segment joined by a single space, relabel speakers by first appearance, and round `start` and `end` to two decimals with `start` at least 0.
8. IF the model returns no usable segments and a non-empty `text`, THEN THE Transcriber SHALL return one segment with speaker "A" holding the whole text.
9. THE Transcribe_Route SHALL count each model call as weight 3 through `limitModel(req, 3)`.
10. IF the model key is missing, `limitModel` returns `ok: false`, the model times out, or the model answer is unusable, THEN THE Transcribe_Route SHALL answer status 200 with `{ segments: [], text: "", mode: "offline" }`.
11. THE Transcribe_Route SHALL hold the audio in memory for the request only, and SHALL NOT write it to disk, Blob storage or Postgres.
12. THE Transcribe_Route SHALL log only the route name, mode, status code, latency in milliseconds, offline reason, `err.name` and the upstream HTTP status, and SHALL NOT log transcript text, audio, the model response body or `err.message`.
13. THE Transcribe_Route SHALL set `Cache-Control: no-store` on every response.

### Requirement 4: Pick which speaker is you

**User Story:** As a user who recorded a conversation, I want to choose which voice is mine, so that my twin never learns from the other person.

#### Acceptance Criteria

1. WHILE no Consent record exists, THE Feed_Screen SHALL show the consent link and SHALL NOT render the Recorder, the upload input or the Speaker_Picker.
2. WHEN a TranscribeResponse with at least one segment arrives, THE Speaker_Picker SHALL list every segment with its speaker label, show the number of voices heard, ask "Which voice is yours?" and offer one button "Speaker X is me" per speaker.
3. WHEN the user taps "Speaker X is me", THE Feed_Screen SHALL add one sample per segment of speaker X, with trimmed non-empty text, `source: "voice"` and a new id from `newId()`, SHALL add no sample for any other speaker, and SHALL close the Speaker_Picker.
4. WHEN voice samples are added, THE Feed_Screen SHALL skip any text equal to an existing or pending sample text and SHALL keep at most the last 2,000 pending samples.
5. THE Feed_Screen SHALL keep the transcript only in component state, so that a reload or Delete everything leaves no transcript behind.

### Requirement 5: The sample note for demos

**User Story:** As a judge with no microphone, I want to try the EAR with a ready-made note, so that I can see diarization work without my own voice.

#### Acceptance Criteria

1. WHEN the user taps "No mic? Use a sample voice note", THE Feed_Screen SHALL fetch `/demo/voice-note.mp3` and send it through Client_Transcribe as `voice-note.mp3`.
2. IF transcription of the sample note fails for any reason, THEN THE Feed_Screen SHALL show the stored transcript with `mode: "offline"`, light the EAR as offline, and tag the result "stored transcript".
3. WHEN the user picks a speaker from a sample note transcript, THE Feed_Screen SHALL add no sample to the pending samples or to any twin the user owns, because the sample note holds fictional speakers and Doppel builds a twin only from the user's own words.
4. WHEN the user picks a speaker from a sample note transcript, THE Feed_Screen SHALL show a notice that these are Mara's words, nothing was added, and the user can borrow Mara's twin or record their own note.

### Requirement 6: Labels, status and the offline path

**User Story:** As a user, I want to see what the EAR did and when it is not running, so that I know what produced my transcript.

#### Acceptance Criteria

1. WHILE a transcript with `mode: "model"` is shown, THE Speaker_Picker SHALL show the organ label `Fig. 1 · Ear, transcribe-diarize` next to the transcript.
2. WHILE a transcript with `mode: "offline"` is shown, THE Speaker_Picker SHALL show an offline EAR label in place of the model label.
3. WHEN Client_Transcribe runs, THE Feed_Screen SHALL light the EAR in the organ strip for the duration of the request and mark it offline when the answer has `mode: "offline"`.
4. WHILE a transcription is in progress, THE Feed_Screen SHALL show the status line "the ear is listening".
5. IF the Transcribe_Route answers a 4xx status, THEN THE Feed_Screen SHALL show "The Ear couldn't hear that one. Try a shorter note, or paste text instead." and keep the Paste and Chat export tabs usable.
6. WHEN the answer for the user's own recording or upload has `mode: "offline"` or no segments, THE Feed_Screen SHALL say the Ear is not listening right now and offer two next actions: use the sample note, or paste the text instead.

### Requirement 7: Privacy and no voice cloning

**User Story:** As a privacy-minded user, I want my audio to go nowhere beyond one transcription, so that the app cannot keep or imitate my voice.

#### Acceptance Criteria

1. THE Recorder SHALL tell the user before recording that the audio is sent once to be transcribed and then dropped, and THE Feed_Screen SHALL keep the audio `Blob` only in memory for the request.
2. THE Transcribe_Route SHALL read only the `file` part of the form, and no code path SHALL send the user's audio to a speech synthesis model or to `/api/speak`.
3. WHEN the user runs Delete everything, THE app SHALL leave no EAR data on the device, because the audio and transcript were never persisted and the samples live under `doppel.twin.v1`, which `wipeAll()` removes.
