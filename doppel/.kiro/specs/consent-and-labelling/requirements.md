# Requirements Document

## Introduction

A tool that writes in your voice can be misused. This spec turns the hard rules in `.kiro/steering/consent-and-labelling.md` into features: the consent screen, the organ labels on every output, one-tap delete of everything, and the rate limits and daily cap that keep the app usable when the budget runs out. Each requirement here is tested or checked by a hook, because these are the parts judges and users must be able to trust.

## Glossary

- Organ label: the archival caps label naming the organ that produced an output, listed in `.kiro/steering/voice-and-tone.md`.
- Everything: every `doppel.*` localStorage key, every hosted room in Neon for this browser's host tokens, and in-memory state.
- Daily cap: 3,000 model calls per UTC day across all routes.

## Requirements

### Requirement 1: consent before ingest

**User Story:** As a user, I want to be told plainly what Doppel does with my words before I give it any, so that I can decide.

#### Acceptance Criteria

1. WHEN a user without `doppel.consent.v1` opens `/feed`, THE SYSTEM SHALL redirect to `/consent`.
2. THE SYSTEM SHALL show three statements with a checkbox each: "These are my own messages.", "My twin lives in this browser. Rooms I host are deleted after 24 hours.", "When I share something the twin wrote, it says so."
3. WHILE any box is unticked, THE SYSTEM SHALL keep "Continue" disabled.
4. WHEN all three are ticked and the user taps "Continue", THE SYSTEM SHALL store `doppel.consent.v1` as `{ v: 1, at: <unix ms> }` and go to `/feed`.
5. THE SYSTEM SHALL not require consent to view the Mara demo, because no user data is ingested.
6. THE SYSTEM SHALL say that voice notes must be the user's own voice and that Doppel never clones a voice.

### Requirement 2: every output names its organ

**User Story:** As someone reading something the twin wrote, I want to know which part made it, so that nothing machine-made passes as human by accident.

#### Acceptance Criteria

1. THE SYSTEM SHALL render organ labels with one component, `components/OrganLabel.tsx`, taking `organ` and `mode` and producing the exact label text from the steering table.
2. WHEN `mode` is `"offline"`, THE SYSTEM SHALL show the offline variant of the label.
3. THE SYSTEM SHALL show an organ label next to every draft, likeness score, transcript, voice description, retrieval list, spoken audio and revealed game answer.
4. WHEN a draft is copied, THE SYSTEM SHALL append a new line and "drafted with Doppel".
5. THE SYSTEM SHALL never show a twin output as human after a game reveal.

### Requirement 3: one-tap delete of everything

**User Story:** As a user who changed their mind, I want to delete everything in one tap, so that nothing of me is left.

#### Acceptance Criteria

1. THE SYSTEM SHALL show a "Delete everything" control in the header menu on every screen, reachable in at most two taps.
2. WHEN the user taps it, THE SYSTEM SHALL ask once to confirm, in red, naming what will be deleted with counts: samples, hosted rooms.
3. WHEN the user confirms, THE SYSTEM SHALL call `DELETE /api/rooms/{code}` for every room in `doppel.rooms.v1`, then remove every `doppel.*` key from localStorage and sessionStorage, then go to `/` with a one-line "Deleted." notice.
4. IF a room delete fails because the room is already gone, THEN THE SYSTEM SHALL treat it as deleted.
5. IF a room delete fails for any other reason, THEN THE SYSTEM SHALL still clear local data and tell the user the room will delete itself by its expiry time.
6. WHEN `wipeAll()` finishes, THE SYSTEM SHALL leave zero `doppel.*` keys, checked by a test.

### Requirement 4: rate limits and the daily cap

**User Story:** As the person paying for the models, I want limits per visitor and per day, so that one visitor or a spike cannot spend the budget, and the app keeps working past the limit.

#### Acceptance Criteria

1. THE SYSTEM SHALL key limits by SHA-256 of the first `x-forwarded-for` hop plus a salt that changes each UTC day, and SHALL never store the raw IP.
2. THE SYSTEM SHALL apply these limits: draft and voice 20 per 10 minutes, embed 10 per 10 minutes, transcribe 6 per hour, speak 20 per hour, room creates 10 per hour, room polls 120 per minute.
3. THE SYSTEM SHALL count every model call against a global cap of 3,000 per UTC day in the Neon `usage` table.
4. WHEN a model route is over a limit or the cap, THE SYSTEM SHALL return its offline answer with status 200, not an error.
5. WHEN `DATABASE_URL` is missing, THE SYSTEM SHALL fall back to an in-memory per-instance limiter and a cap of 300 per instance per day.
6. THE SYSTEM SHALL delete `usage` rows older than 7 days when it writes a new day's first row.

### Requirement 5: what the server may log

**User Story:** As a user, I want my messages kept out of server logs, so that pasting them is safe.

#### Acceptance Criteria

1. THE SYSTEM SHALL log through one helper, `log(route, fields)` in `lib/server/log.ts`, whose type allows only route, mode, status, latency, offline reason, counts, sizes and room code.
2. THE SYSTEM SHALL never pass request body text, model output, IPs, tokens or keys to `console` in any file under `app/api/` or `lib/server/`.
3. THE SYSTEM SHALL set `Cache-Control: no-store` on every API response that carries user text.
