# Design: medicine reminders

## Overview

Slot logic is pure and lives in `lib/status.ts`. The device runs a 30-second timer that calls the same functions to decide when to speak and when the huge button becomes I TOOK IT. The server calls them when building dashboard state and when evaluating alerts. Confirmations are `dose_taken` events; nothing else about the conversation is stored.

## Data model

```sql
meds(id uuid pk, household_id uuid fk, name text, dose_label text, times text[], active bool default true)
events(id bigserial pk, household_id uuid fk, kind text, at timestamptz, data jsonb)
  -- kind = 'dose_taken', data = { medId, slot: "HH:MM", date: "YYYY-MM-DD", via: "button" | "voice" }
households(..., tz text, grace_min int default 60)
alerts_sent(household_id uuid, key text, at timestamptz, primary key (household_id, key))
```

`date` is the slot's local date, stored so a late confirmation near midnight is attributed to the right day.

## Pure functions (`lib/status.ts`)

```ts
type SlotState = "upcoming" | "due" | "missed" | "taken";
interface Slot { medId: string; name: string; doseLabel: string; time: string; date: string;
                 state: SlotState; takenAt?: string; late?: boolean }

localParts(now: Date, tz: string): { date: string; hour: number; minute: number }
slotsForDay(meds: Med[], events: Event[], now: Date, tz: string, graceMin: number): Slot[]
dueSlots(slots: Slot[]): Slot[]
missedSlots(slots: Slot[]): Slot[]
isConfirmPhrase(text: string): boolean   // all 4 languages, negation aware; uses i18n.confirmPhrases
```

Rules:

- minutesLate = (local now minutes) - (slot minutes), same local date.
- taken if a matching `dose_taken` exists; `late = true` if its `at` is at or after slot + grace.
- else upcoming if minutesLate < 0; due if 0 <= minutesLate < grace; missed if minutesLate >= grace.

## Components

| Component | Role |
| --- | --- |
| `components/MedEditor.tsx` | Dashboard form: name, dose label, up to 6 time inputs, remove. |
| `components/DoseTimeline.tsx` | Today's slots in time order with state chips and words (not colour alone). |
| `components/BigButton.tsx` | Shows I TOOK IT while `dueSlots` is non-empty. |
| `AnsweringMachine` dose timer | Every 30 s: compute slots, speak on transition to due, manage 15-minute repeats. |
| `/api/household/[code]/meds` | GET list, PUT replace list (validated). |
| `/api/household/[code]/events` | POST `dose_taken` (and other events); runs alert evaluation after insert. |

## Sequence: reminder and confirmation

```
Device timer        AnsweringMachine          /api/.../events     alerts.ts
    | tick            |                             |                 |
    |---------------->| slotsForDay -> new due slot |                 |
    |                 | speak reminder, button = I TOOK IT            |
    |                 | listen 8 s                  |                 |
    |  elder: "ले ली" | isConfirmPhrase -> true     |                 |
    |                 | POST dose_taken via voice ->|                 |
    |                 |                             | insert event    |
    |                 |                             | evaluate ------>| (nothing missed)
    |                 | speak thanks, button = TALK |                 |
```

## Error handling

| Case | Behaviour |
| --- | --- |
| Device offline at confirmation | Queue in memory and localStorage, flush on reconnect; `at` is the original tap time. |
| Duplicate confirmation | Server checks for an existing event for `(medId, slot, date)` and returns 200 without inserting. |
| Med edited while a slot is due | Device refetches meds on heartbeat; a removed med drops out of `dueSlots`. |
| Clock skew on device | The device uses server time from the heartbeat response to correct its offset. |
| DST change | `localParts` uses `Intl.DateTimeFormat` so local hour and date are correct; a slot inside a skipped hour becomes due at the next valid minute. |

## Testing (`tests/status.test.ts`)

- Upcoming at slot minus 1 minute; due at slot time; due at grace minus 1; missed at exactly grace.
- Taken before slot time (early confirmation counts) and taken late after missed.
- Two meds at the same time both due; one confirmation covers both.
- Timezone: household in `Asia/Kolkata` with server in UTC; date boundary near local midnight.
- `isConfirmPhrase`: positives in en, hi (Devanagari and romanised), es, pl; negatives "I did not take it", "नहीं ली", "no la tomé", "nie wzięłam".
