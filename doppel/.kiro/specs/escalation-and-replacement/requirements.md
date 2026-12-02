# Requirements Document

## Introduction

This spec is the product arc: the twin that takes your place. On day 1 the twin drafts when asked. Then it suggests replies nobody asked for. Then it pre-types before you finish reading. Then, in Who's real?, your friends start picking it as you. A persistent replacement meter shows how far along that arc the user is, across sessions.

The meter is computed by a pure function, `replacement()` in `lib/replacement.ts`, over local counters kept in `Stats` in `lib/store.ts`. It never leaves the browser and resets to zero with Delete everything. The inbox (`app/(app)/inbox/page.tsx`) is a simulated practice inbox fed by `INBOX_THREADS` in `lib/seed.ts`. Nothing in it is sent to anyone.

## Glossary

- Stats: `ReplacementInput` plus solo game and likeness history, stored under `doppel.stats.v1`.
- Stage: one of `STAGES` in `lib/replacement.ts`: dormant, drafting, suggesting, pre-typing, winning, replaced, each with a threshold and one line of copy.
- Twin first: an inbox reply the twin finished before the user started typing theirs.
- Suggested: an inbox reply the twin offered without the user asking.

## Requirements

### Requirement 1: the replacement score

**User Story:** As a user, I want one number that says how much of my talking the twin now does, so that I can see the arc and decide where to stop.

#### Acceptance Criteria

1. WHEN `replacement(input)` runs, THE SYSTEM SHALL return `{ value, stage, parts }` where `value` is an integer from 0 to 100, with no randomness, time or network.
2. THE SYSTEM SHALL weight the parts as drafts used 10, drafts offered unasked 10, replies finished first 20, replies sent 25, friends who picked the twin 35.
3. THE SYSTEM SHALL saturate each count part: drafts used at 5, drafts offered at 3, replies finished first at 5.
4. THE SYSTEM SHALL compute replies sent as `inboxByTwin / inboxReplies`, and 0 when `inboxReplies` is 0.
5. THE SYSTEM SHALL scale the friends part by `friendPickedTwin / friendGuesses` and by confidence `min(1, friendGuesses / 5)`, doubled and capped at 1, so a single lucky round adds at most 14.
6. WHEN every counter is 0, THE SYSTEM SHALL return value 0 and stage dormant.
7. WHEN any counter is above 0, THE SYSTEM SHALL return at least stage drafting.
8. THE SYSTEM SHALL pick the highest stage whose threshold is at or below the value: drafting 1, suggesting 20, pre-typing 40, winning 60, replaced 85.

### Requirement 2: counting what the twin does

**User Story:** As a user, I want the meter to move only on things that really happened, so that it is honest.

#### Acceptance Criteria

1. WHEN the user copies a draft on the draft screen, THE SYSTEM SHALL add 1 to `draftsCopied`.
2. WHEN an inbox thread finishes, THE SYSTEM SHALL add 1 to `inboxReplies`, add 1 to `inboxByTwin` if the user sent the twin's reply, add 1 to `twinFirst` if the twin finished first, and add 1 to `suggested` if the twin offered the reply unasked.
3. WHEN a hosted game round is revealed, THE SYSTEM SHALL add 1 to `friendGuesses` and add 1 to `friendPickedTwin` if the friend picked the twin's answer as human.
4. WHILE the active twin is the Mara demo, THE SYSTEM SHALL not change any replacement counter. The solo game against Mara SHALL update only `soloRounds` and `soloFooled`.
5. THE SYSTEM SHALL keep the last 50 likeness readings of the user's replies and the twin's replies for the inbox comparison.

### Requirement 3: the inbox escalates

**User Story:** As a user who batches replies, I want the inbox to show the twin getting ahead of me thread by thread, so that I feel the arc and still keep control.

#### Acceptance Criteria

1. WHEN the inbox opens, THE SYSTEM SHALL say it is a practice inbox and that nothing is sent to anyone.
2. WHEN the user is on the first thread, THE SYSTEM SHALL draft only when the user taps "Draft".
3. WHEN the user reaches the middle threads, THE SYSTEM SHALL offer a draft unasked, as a whisper such as "want me to answer this one".
4. WHEN the user reaches the later threads, THE SYSTEM SHALL start typing the twin's reply as soon as the message arrives, before the user can finish reading.
5. WHEN both replies exist, THE SYSTEM SHALL score both with `likeness()` and show them side by side, and the user SHALL choose which one to send.
6. WHEN the inbox is finished, THE SYSTEM SHALL show a summary: how many replies were the twin's, its average likeness against the user's, and the replacement meter.
7. WHERE the user prefers reduced motion, THE SYSTEM SHALL show the twin's reply whole instead of typing it.

### Requirement 4: the meter is always visible

**User Story:** As a user, I want to see the meter wherever I am, so that the arc is never hidden.

#### Acceptance Criteria

1. THE SYSTEM SHALL show a header chip "replaced {value}%" on every app screen, linking to the full card on the anatomy screen.
2. THE SYSTEM SHALL show a full card with the value, the stage name, the stage line, the five-step arc with the current stage marked, and each part as earned out of its weight.
3. WHEN the value is 60 or more, THE SYSTEM SHALL switch the card to the phosphor accent.
4. THE SYSTEM SHALL give the chip an accessible name with the value and stage, for example "Replacement meter 42 percent, stage pre-typing".
5. WHEN the user deletes everything, THE SYSTEM SHALL reset every counter, so the meter shows 0 and dormant.
