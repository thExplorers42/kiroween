# Requirements Document

## Introduction

The TONGUE and the GUT turn a user's own writing into a twin. The GUT (`lib/parse.ts`) digests pasted text and WhatsApp `.txt` exports into `Sample[]`. The TONGUE (`lib/style.ts`) measures those samples into a deterministic `StyleProfile` and scores any text with `likeness()`. The anatomy screen (`app/anatomy/page.tsx`) draws the profile as a specimen card, the first beat of the horror arc: the user sees how they write, as numbers.

Everything here runs in the browser with no model, so it works offline and is fully testable.

## Glossary

- Sample: one message the user wrote, type `Sample` in `lib/types.ts`.
- StyleProfile: the measured style, type `StyleProfile` in `lib/types.ts`.
- Likeness: a 0 to 100 integer from `likeness(text, profile)` saying how much a text looks like the profile.
- Seed corpus: Mara's samples in `lib/seed.ts`, described in `.kiro/steering/mara-persona.md`.

## Requirements

### Requirement 1: paste and plain text ingest

**User Story:** As a tired person with a backlog of chats, I want to paste a block of my own messages, so that I can build a twin in under a minute.

#### Acceptance Criteria

1. WHEN the user pastes text into the feed box and taps "Feed it", THE SYSTEM SHALL split it into one sample per non-empty line with `source: "paste"`.
2. WHEN a line is longer than 600 characters, THE SYSTEM SHALL keep the first 600 characters and drop the rest.
3. WHEN the same text already exists as a sample, THE SYSTEM SHALL skip it and count it as a duplicate.
4. WHEN a `.txt` file that is not a WhatsApp export is uploaded, THE SYSTEM SHALL treat it like pasted text with `source: "text"`.
5. WHEN ingest finishes, THE SYSTEM SHALL show how many samples were added, how many were duplicates and how many were dropped, labelled `ORGAN: GUT (CHAT PARSER)`.
6. IF consent has not been recorded, THEN THE SYSTEM SHALL redirect to `/consent` and save nothing.

### Requirement 2: WhatsApp export ingest

**User Story:** As someone whose real voice lives in WhatsApp, I want to upload an exported chat and keep only my own lines, so that the twin learns from me and not from my friends.

#### Acceptance Criteria

1. WHEN a WhatsApp `.txt` export is uploaded, THE SYSTEM SHALL detect both the Android format `12/31/24, 21:04 - Name: text` and the iOS format `[31/12/2024, 21:04:11] Name: text`.
2. WHEN the export is parsed, THE SYSTEM SHALL list the distinct sender names with their message counts and ask the user to pick which one is them.
3. WHEN the user picks a sender, THE SYSTEM SHALL keep only that sender's messages as samples with `source: "whatsapp"`, set `at` from the timestamp, and set `context` to the previous message from another sender when it is within 6 hours.
4. THE SYSTEM SHALL join continuation lines that have no timestamp to the message above them.
5. THE SYSTEM SHALL drop system lines and media placeholders such as `<Media omitted>`, `image omitted`, `This message was deleted` and `Messages and calls are end-to-end encrypted`.
6. THE SYSTEM SHALL never store lines from other senders except as the `context` of one of the user's samples.

### Requirement 3: deterministic style profile

**User Story:** As a user, I want my style measured the same way every time, so that the anatomy and the likeness meter are honest and repeatable.

#### Acceptance Criteria

1. WHEN `computeProfile(samples)` runs on the same samples in any order, THE SYSTEM SHALL return a deep-equal `StyleProfile`.
2. THE SYSTEM SHALL fill every field of `StyleProfile` as documented in `lib/types.ts`, with rates as numbers from 0 to 1 rounded to 3 decimals.
3. THE SYSTEM SHALL rank `signatureWords` by how much more often the user uses a word than a built-in list of the 2,000 most common English words predicts, and SHALL exclude words that appear in fewer than 3 samples.
4. THE SYSTEM SHALL rank `signaturePhrases` from 2 and 3 word sequences that appear in at least 3 samples, keeping the top 8.
5. THE SYSTEM SHALL recognise laughs that match `ha(ha)+`, `he(he)+`, `lol+`, `lmao+`, `lmfao`, `rofl` and `😂`/`😭` used as laughs, and SHALL report each spelling separately.
6. THE SYSTEM SHALL count shorthand from a fixed list that includes `u`, `ur`, `tbh`, `idk`, `rn`, `ngl`, `imo`, `btw`, `omw`, `bc`, `pls`, `thx`.
7. WHEN there are fewer than 20 samples, THE SYSTEM SHALL still compute a profile and SHALL mark the anatomy as "thin specimen".
8. WHEN `npm run fixtures` runs, THE SYSTEM SHALL write the profile of the Mara seed corpus to `lib/__fixtures__/mara-profile.json`, and `npm test` SHALL fail when the computed profile differs from that file.

### Requirement 4: likeness score

**User Story:** As a user picking a draft, I want a number that says how much each draft sounds like me, so that I can trust the one I send.

#### Acceptance Criteria

1. WHEN `likeness(text, profile)` runs, THE SYSTEM SHALL return an integer from 0 to 100 with no randomness and no network.
2. THE SYSTEM SHALL compute likeness as a weighted mix of length fit, casing fit, punctuation fit, emoji fit, laugh and shorthand use, opener fit and signature word overlap, with the weights in one exported constant.
3. WHEN the user's own held-out messages are scored against a profile built from their other messages, THE SYSTEM SHALL average 70 or more on the Mara seed corpus.
4. WHEN a formal sentence such as "Certainly, I would be delighted to attend." is scored against Mara's profile, THE SYSTEM SHALL return 35 or less.
5. THE SYSTEM SHALL return a short list of reasons with the score, such as "too long for you" or "you never use periods", for the meter's detail view.

### Requirement 5: the anatomy view

**User Story:** As a new user, I want to see my twin's anatomy as a specimen card, so that I understand what it learned and feel how closely it sees me.

#### Acceptance Criteria

1. WHEN a twin exists, THE SYSTEM SHALL show the anatomy at `/anatomy` as a stack of specimen cards: vital signs (samples, words, average length), length histogram, punctuation and casing rates, laughs, shorthand, emoji, openers, signature words and phrases.
2. THE SYSTEM SHALL draw the organ diagram with all seven organs, and SHALL light an organ while it works and dim it when it is idle or unused.
3. THE SYSTEM SHALL label every card `ORGAN: TONGUE (STYLOMETRY)` and the parse summary `ORGAN: GUT (CHAT PARSER)`.
4. THE SYSTEM SHALL show one twin whisper drawn from the profile, such as "you laugh in hahaha. never lol", written in lowercase.
5. WHEN no twin exists, THE SYSTEM SHALL show an empty state that says "No specimen yet. Feed it at least 20 messages." with one button to `/feed`, and a second button "Look at Mara instead".
6. WHILE the viewport is 390 px wide, THE SYSTEM SHALL show every card in one column with no horizontal scroll.
7. THE SYSTEM SHALL expose each rate as text, not only as a bar, so a screen reader can read it.
