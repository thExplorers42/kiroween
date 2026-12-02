# Requirements Document

## Introduction

The EAR lets people who talk more than they type feed the twin. The user records a voice note in the browser or uploads one. `app/api/transcribe/route.ts` sends it to gpt-4o-transcribe-diarize, which returns speaker-labelled segments. The user picks which speaker is them, and only that speaker's segments become samples. A bundled sample note lets judges try the EAR with no microphone.

The audio is never stored. The VOICE BOX never uses it. Doppel does not clone voices.

## Glossary

- Segment: one diarized piece of speech, `{ speaker, text, start, end }` from `TranscribeResponse`.
- Speaker pick: the user's choice of which speaker label is them.
- Sample note: a short bundled audio file of two fictional speakers, at `public/samples/mara-note.mp3`, with its known transcript in `lib/seed.ts`.

## Requirements

### Requirement 1: record a voice note

**User Story:** As someone who sends voice notes more than texts, I want to record myself talking, so that the twin learns how I actually phrase things.

#### Acceptance Criteria

1. WHEN the user taps "Record", THE SYSTEM SHALL ask for microphone permission and record with `MediaRecorder`, preferring `audio/webm;codecs=opus` and falling back to `audio/mp4` on Safari.
2. WHILE recording, THE SYSTEM SHALL show elapsed time, a live level meter, a "Stop" button and the EAR organ lit.
3. WHEN recording reaches 120 seconds, THE SYSTEM SHALL stop on its own and say so.
4. IF microphone permission is denied or `MediaRecorder` is missing, THEN THE SYSTEM SHALL say "No microphone. Try the sample note or upload a file." and show both options.
5. WHEN recording stops, THE SYSTEM SHALL let the user play it back, discard it, or send it for transcription.

### Requirement 2: upload a voice note

**User Story:** As someone with voice notes already on my phone, I want to upload one, so that I don't have to say it again.

#### Acceptance Criteria

1. WHEN the user picks a file of type `audio/*` up to 4 MB, THE SYSTEM SHALL accept it for transcription.
2. IF the file is larger than 4 MB or not audio, THEN THE SYSTEM SHALL reject it before upload with a plain reason.

### Requirement 3: transcription with speaker labels

**User Story:** As a user, I want the note split by who is speaking, so that only my words go into my twin.

#### Acceptance Criteria

1. WHEN audio is sent to `POST /api/transcribe` as multipart form data, THE SYSTEM SHALL call gpt-4o-transcribe-diarize with `chunking_strategy: auto` and return `TranscribeResponse` with `mode: "model"`.
2. THE SYSTEM SHALL normalise speaker labels to "Speaker A", "Speaker B" and so on, in order of first appearance.
3. THE SYSTEM SHALL keep the audio only in memory for the call and SHALL never write it to disk, Blob storage or Postgres, or log it.
4. IF the key is missing, the limit of 6 per IP per hour or the daily cap is hit, or the model takes longer than 30 s, THEN THE SYSTEM SHALL return `{ segments: [], text: "", mode: "offline" }` with status 200.
5. WHEN the answer is offline, THE SYSTEM SHALL tell the user the EAR is resting and offer the sample note's known transcript or typing the note instead.
6. THE SYSTEM SHALL label the transcript `ORGAN: EAR (TRANSCRIBE-DIARIZE)`.

### Requirement 4: pick which speaker is you

**User Story:** As a user who recorded a conversation, I want to choose which voice is mine, so that the twin never learns from the other person.

#### Acceptance Criteria

1. WHEN a transcript has more than one speaker, THE SYSTEM SHALL show each speaker with their first two segments and a segment count, and ask "Which one is you?".
2. WHEN a transcript has one speaker, THE SYSTEM SHALL ask "Is this you?" with yes and no.
3. WHEN the user picks a speaker, THE SYSTEM SHALL add only that speaker's segments as samples with `source: "voice"`, setting `context` to the previous segment from another speaker.
4. WHEN segments are added, THE SYSTEM SHALL split segments longer than 40 words at sentence ends, so spoken runs look like messages.
5. WHEN the user answers "no" or cancels, THE SYSTEM SHALL discard the transcript and add nothing.
6. THE SYSTEM SHALL show a reminder under the picker: "Only pick yourself. Doppel learns from your own words."

### Requirement 5: the sample note for demos

**User Story:** As a judge with no microphone, I want to try the EAR with a ready-made note, so that I can see diarization work.

#### Acceptance Criteria

1. WHEN the user taps "Try the sample note", THE SYSTEM SHALL play `public/samples/mara-note.mp3` and send it through the same transcription path.
2. WHEN transcription of the sample note is offline, THE SYSTEM SHALL use its known transcript from `lib/seed.ts` and label it as the stored transcript.
3. WHEN the sample note is transcribed, THE SYSTEM SHALL add its samples only to the Mara demo twin, never to the user's own twin.
