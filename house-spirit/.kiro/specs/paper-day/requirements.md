# Requirements Document

## Status after the December 2026 rebuild

This spec is replaced. `lib/elder.ts` and the Paper day strip are gone, and the home screen is now the lantern night design (see `design-system.md`). The requirements below describe the retired look and are kept as history. Its tests (`tests/elder.test.ts`) no longer exist.

## Introduction

The Paper day rebuild replaces the painted-kitchen state machine (`lib/stage.ts`, removed) with two pure modules. `lib/elder.ts` decides what the kitchen tablet shows: the scene, the spirit's pose and mood, the house plate and the one big button. `lib/day.ts` builds today's timeline of tickets for the family view from `HouseStatus` and the event log. Neither module reads a clock, a database or the network, so both are unit tested with `node:test`.

The elder side follows `elder-ux.md`: one primary action per screen, and nothing frightening. The family side follows the product rule that the family sees signals, not recordings. The timeline reads only event kinds and counts that `privacy.md` already allows. No text or audio is added to events.

## Glossary

- **Elder_View**: the result of `elderView(input)` in `lib/elder.ts`: `scene`, `pose`, `mood`, `plate`, `big`, `tone`.
- **Big_Action**: the label role of the single huge button: `wake`, `fine`, `took` or `talk`.
- **Awake**: the tablet has been woken by a tap and is past the wake moment (`awake` true, `waking` false).
- **Wake_Moment**: the short period while the spirit wakes (`waking` true).
- **Taken_Beat**: the short confirmation scene after "I took it". It lasts `TAKEN_HOLD_MS` (6000 ms) from `takenAt`.
- **Day_Item**: one ticket on the family timeline, produced by `dayItems(status, events, tz)`.
- **Chat_Merge_Window**: 20 minutes between two `chat` events. Closer chats become one ticket.
- **Slot_Time**: the scheduled `dueAt` of a dose slot.
- **Today**: `status.today`, the household-local date key.

## Requirements

### Requirement 1: The big button has one fixed priority

**User Story:** As an elder, I want the one big button to do the most important thing, so that I never have to choose between buttons.

#### Acceptance Criteria

1. WHILE the tablet is Awake and a knock is pending, THE Elder_View SHALL set `big` to `fine` and `tone` to `sage`.
2. WHILE the tablet is Awake, no knock is pending, and a dose is due or missed, THE Elder_View SHALL set `big` to `took` and `tone` to `sage`.
3. WHILE the tablet is Awake, no knock is pending, and no dose is due or missed, THE Elder_View SHALL set `big` to `talk` and `tone` to `ink`.
4. WHEN a knock and a due or missed dose are both present, THE Elder_View SHALL set `big` to `fine`.
5. THE Elder_View SHALL choose `big` from the knock, dose and talk state only, so that the greeting, message playback and the Taken_Beat never change it.

### Requirement 2: The wake moment

**User Story:** As an elder, I want the spirit to wake when I touch the tablet, so that audio can start and I know it is listening.

#### Acceptance Criteria

1. WHILE the tablet is neither Awake nor in the Wake_Moment, THE Elder_View SHALL show scene `asleep`, mood `asleep`, plate `dusk` and `big` `wake`.
2. WHILE the Wake_Moment is active, THE Elder_View SHALL show scene `waking`, pose `wave`, mood `happy`, plate `day` and `big` `wake`.
3. WHILE the Wake_Moment is active, THE Elder_View SHALL show `waking` regardless of knock, dose, greeting or quiet inputs.
4. WHEN the tablet is Awake and the greeting is playing, THE Elder_View SHALL show scene `greeting`, pose `wave` and mood `happy`.

### Requirement 3: The missed-dose worried state

**User Story:** As an elder, I want the spirit to look concerned, not alarming, when a dose is missed, so that I am nudged without being scared.

#### Acceptance Criteria

1. WHILE a dose is missed and no knock, greeting or message playback is active, THE Elder_View SHALL show scene `missed`, mood `worried`, plate `dusk` and pose `idle`.
2. WHILE a dose is missed, THE Elder_View SHALL keep `big` as `took`.
3. WHILE a dose is due and not missed, THE Elder_View SHALL show scene `due`, mood `happy` and plate `day`.
4. WHILE the house is quiet and no dose is due or missed, THE Elder_View SHALL show scene `quiet` and mood `worried` with plate `day`.
5. THE Elder_View SHALL never return a mood other than `happy`, `worried` or `asleep`.

### Requirement 4: The taken beat

**User Story:** As an elder, I want a clear moment of thanks after I tap I TOOK IT, so that I know it worked.

#### Acceptance Criteria

1. WHEN `now - takenAt` is less than `TAKEN_HOLD_MS` and no dose is due or missed, THE Elder_View SHALL show scene `taken`, pose `wave` and mood `happy`.
2. WHEN `now - takenAt` equals `TAKEN_HOLD_MS` or more, THE Elder_View SHALL leave the Taken_Beat and show the scene its other inputs give.
3. WHILE a dose is still due or missed, THE Elder_View SHALL not show the Taken_Beat.
4. WHEN `takenAt` is null, THE Elder_View SHALL not show the Taken_Beat.
5. WHILE a knock is pending, THE Elder_View SHALL show scene `knock` in preference to the Taken_Beat.

### Requirement 5: Scene order among the remaining states

**User Story:** As an elder, I want what matters now to be what I see.

#### Acceptance Criteria

1. WHILE the tablet is Awake, THE Elder_View SHALL choose the scene in this order: `greeting`, `knock`, `messages`, `taken`, `missed`, `due`, `quiet`, `idle`.
2. WHILE message playback is active and nothing earlier in the order applies, THE Elder_View SHALL show scene `messages`.
3. WHEN no input applies, THE Elder_View SHALL show scene `idle`, pose `idle`, mood `happy`, plate `day`.

### Requirement 6: Timeline ordering

**User Story:** As a family member, I want today's tickets in time order, so that I can read the day from left to right.

#### Acceptance Criteria

1. THE Day_Item list SHALL be sorted by `at` ascending, with ties broken by `key`.
2. WHEN a dose is taken, THE Day_Item SHALL be placed at `takenAt` and show that clock time.
3. THE Day_Item for the first sign of the day SHALL be `wake` when a wake event came first, and `voice` when voice or chat came first, and only one such ticket SHALL appear.
4. THE Day_Item list SHALL include one ticket for each `message_played`, `knock`, `knock_answered` and `help` event of Today.
5. THE Day_Item for a knock SHALL carry the sender name in `detail`, and the Day_Item for an answer SHALL carry `voice` or `button`.

### Requirement 7: Chat merging

**User Story:** As a family member, I want one ticket for one conversation, so that the strip is not a log.

#### Acceptance Criteria

1. WHEN two `chat` events are less than 20 minutes apart, THE Day_Item list SHALL show one `chat` ticket at the first event's time.
2. THE merged `chat` ticket SHALL carry the summed duration of its events in `detail`.
3. WHEN two `chat` events are 20 minutes or more apart, THE Day_Item list SHALL show two `chat` tickets.
4. WHEN each later chat is less than 20 minutes after the previous chat, THE Day_Item list SHALL chain them into one ticket.

### Requirement 8: Doses stay at their time until taken

**User Story:** As a family member, I want a missed dose to stay where it was due, so that the gap is visible.

#### Acceptance Criteria

1. WHILE a dose is not taken, THE Day_Item SHALL be pinned at its Slot_Time and show the slot as its `time`.
2. THE Day_Item for a dose SHALL carry the medicine name, dose label, slot, state and `takenAt`.
3. THE Day_Item list SHALL include one dose ticket for each slot in `status.slots`.

### Requirement 9: Future doses

**User Story:** As a family member, I want upcoming doses shown as not yet, so that I do not read them as missed.

#### Acceptance Criteria

1. WHILE a dose slot state is `upcoming`, THE Day_Item SHALL set `future` to true.
2. WHILE a dose slot state is `taken`, `due` or `missed`, THE Day_Item SHALL set `future` to false.
3. THE Day_Item for every non-dose event SHALL set `future` to false.

### Requirement 10: Events from other days are excluded

**User Story:** As a family member, I want today's strip to show only today.

#### Acceptance Criteria

1. THE Day_Item list SHALL exclude events whose household-local date is not Today.
2. THE Day_Item list SHALL use the household timezone for that date test, so that an event just before local midnight belongs to the earlier day.
3. THE Day_Item list SHALL exclude events with an unparsable time.
4. THE Day_Item list SHALL exclude events more than 5 minutes after `status.now`.
5. THE Day_Item list SHALL exclude `heartbeat`, `dose_taken`, `alert` and `ack` events as tickets of their own, and doses SHALL come only from `status.slots`.
6. IF a `voice` event has zero seconds, THEN THE Day_Item list SHALL not use it as the first sign of the day.
