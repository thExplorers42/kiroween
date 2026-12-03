# Requirements Document

## Status after the December 2026 rebuild

Slot logic, grace time and the missed-dose alert still hold. The reminder is now a card with Yes or Later, where Later snoozes for 15 minutes, and a reminder is also pushed to her phone. The spoken reminder timer and the big I TOOK IT button of the old tablet are replaced.

## Introduction

The family sets up the elder's medicines and daily times on the Dashboard. When a time arrives, the spirit says so on the Device. The elder confirms by saying "I took it" in the station language or by tapping the huge button, which reads I TOOK IT while a dose is due. The Dashboard shows each of today's slots as taken, due, upcoming, or missed. A slot is missed when it is still unconfirmed `grace_min` minutes (default 60) after its time.

This document was reconciled against the built code. Where the code does not yet meet a requirement, the requirement stays and a **Known gap** note says so. Assumptions made during reconciliation:

- "Awake" means the elder has tapped the wake overlay on the Device. Browsers block speech before a tap, so the Device cannot speak a reminder while the overlay is showing.
- Demo households run on a Household_Clock that can be moved ahead. Real households always run on real time.
- This is a reminder aid, not a medical device. It does not replace a carer.

## Glossary

- **Med**: a row in `meds` with `name`, `dose_label`, `times` (list of `HH:MM`), and `active`.
- **Slot**: one Med at one time on one local date, identified by `(medId, "HH:MM", "YYYY-MM-DD")`.
- **Grace**: `households.grace_min`, whole minutes after the Slot time before it counts as missed. Default 60. Accepted range 15 to 240.
- **Local**: in the household timezone `households.tz`, evaluated at the Household_Clock time.
- **Household_Clock**: real time plus `households.clock_offset_min` minutes. The offset is 0 for real households.
- **Dashboard**: the family page at `/family/[code]`.
- **Device**: the grandparent page at `/home/[code]`.
- **Server**: the API routes under `app/api/*` and the pure logic in `lib/*`.
- **Due_Slot**: a Slot whose state is `due` or `missed`.
- **Confirmable_Slot**: a Due_Slot, or an `upcoming` Slot that starts within 90 minutes (`EARLY_MIN`) of the Household_Clock.
- **Confirm_Phrase**: a keyword match for "I took it" in the station language or English (`saysTookIt` in `lib/i18n.ts`).
- **Reminder**: one spoken line from the Device naming the elder and the Med names of all Due_Slots.

## Requirements

### Requirement 1: Manage medicines

**User Story:** As a family member, I want to set up my parent's medicines and times, so that the spirit reminds them at the right moments.

#### Acceptance Criteria

1. WHEN a family member opens the Medicines section of the Dashboard, THE Dashboard SHALL list every Med, active or not, with its name, dose label, times, and a "Remind about this" checkbox.
2. WHEN a family member saves the medicine list, THE Server SHALL keep at most 12 Meds, and for each Med at most 6 distinct times sorted ascending.
3. IF a Med has a blank name or no time when the family member presses Save, THEN THE Dashboard SHALL block the save and show a message beside that Med.
4. WHEN a family member unticks "Remind about this" and saves, THE Server SHALL store the Med with `active = false` and create no Slots for it.
5. WHEN a family member removes a Med and saves, THE Server SHALL delete that Med row.
6. THE Dashboard SHALL show the sentence "Reminders do not replace a carer or medical advice" inside the Medicines section.

> Known gap (1.2, 1.3): the Server silently drops a Med that has no name or no valid `HH:MM` time, and silently drops invalid times. It returns 400 only when the body is not a list. Name is limited to 60 characters and dose label to 60 characters (the first draft said 40). The browser time input prevents most invalid times, so the gap is reachable only through a direct API call.
>
> Known gap (1.5): the first draft said removal sets `active = false` and keeps history. The code deletes the row. Past `dose_taken` events keep their `medId` but point to nothing. A removed and re-added Med gets a new id, so its earlier history no longer matches. Renaming a Med also creates a new id, because ids are kept by case-insensitive name match.
>
> Known gap (1.6): the sentence appears on the landing page and in the Privacy card, not in the Medicines section, the Today's medicines card, or on the Device.

### Requirement 2: Slot states

**User Story:** As a family member, I want to see at a glance which doses were taken today, so that I know whether to call.

#### Acceptance Criteria

1. THE Server SHALL create one Slot for each time of each active Med for the current Local date.
2. WHEN a `dose_taken` event exists whose `data.medId`, `data.slot` and `data.date` equal the Slot's Med, time and Local date, THE Server SHALL set the Slot state to `taken` and return the event time as `takenAt`.
3. WHILE the Household_Clock is earlier than the Slot time and no matching event exists, THE Server SHALL set the Slot state to `upcoming`.
4. WHILE the Household_Clock is at or after the Slot time and less than Grace minutes after it and no matching event exists, THE Server SHALL set the Slot state to `due`.
5. WHEN the Household_Clock is exactly Grace minutes or more after the Slot time and no matching event exists, THE Server SHALL set the Slot state to `missed`.
6. THE Server SHALL compute Slot states in pure functions in `lib/status.ts` that take the Meds, events, `now`, the timezone and Grace as arguments and read no clock or database.
7. WHEN a confirmation arrives after a Slot was `missed`, THE Dashboard SHALL show that Slot as "Taken HH:MM" with the confirmation time in the household timezone.
8. WHEN the family sets Grace to an integer from 15 to 240, THE Server SHALL store it and use it for every later state computation.

> Known gap (2.7): the first draft asked for a `late` marker. The Slot has no `late` field and the Dashboard does not distinguish a late dose from an on-time one. Only the time is shown.
>
> Boundary coverage: tests cover `upcoming` at 07:00, `due` at 08:30 and `missed` at 09:00 for a 08:00 slot with Grace 60 (the exact boundary). The 59-minute case, simultaneous Slots, and the local-midnight boundary have no test.

### Requirement 3: Spoken reminder on the Device

**User Story:** As an elder, I want the spirit to tell me when it is time for my medicine, so that I do not have to remember.

#### Acceptance Criteria

1. WHILE the Device is awake and idle, WHEN a Slot is `due`, or is `missed` by less than 3 hours, THE Device SHALL speak one Reminder at its next 30-second check, in the station language.
2. WHILE any Slot is a Due_Slot, THE Device SHALL label the huge button with the station's "I took it" string, colour it green, and show the due Med names beneath it.
3. WHILE the same set of Due_Slots stays unconfirmed, THE Device SHALL speak the Reminder at most 3 times, with at least 15 minutes between them.
4. WHEN a Reminder ends, THE Device SHALL listen for 8 seconds for a spoken confirmation.
5. WHEN two or more Due_Slots exist, THE Device SHALL name every Med in one Reminder, and one confirmation SHALL confirm all of them.
6. WHEN the elder wakes the Device while a Due_Slot exists, THE Device SHALL speak the Reminder at its first check, 1.5 seconds after waking and greeting end.
7. WHILE the haunt tier is `calm` or `off`, or `prefers-reduced-motion: reduce` is set, THE Device SHALL show the I TOOK IT button without looping animation.

> Known gap (3.1): the spoken Reminder is `remind(name, meds)`: "{name}, it is time for your {med}. Press the big button when you have taken it." It does not say the dose label and does not offer the spoken "I took it" alternative. The voice and tone steering requires both. Only the English line was checked.
>
> Known gap (3.4): not built. After a Reminder the Device does nothing until the elder presses the button; it never opens the microphone on its own for a dose.
>
> Known limitation (3.1, 3.6): while the wake overlay is showing, the Device is silent and does not mention the due dose. The Reminder counter lives in `localStorage` per browser, so a second device with the same code counts separately.
>
> Not verified by test (3.2, 3.7): the green button and the loop-stop rules come from `app/home/home.css`. The reduced-motion rule for the ring animation was not confirmed line by line.

### Requirement 4: Confirmation by button

**User Story:** As an elder, I want to tap one big button to say I took my pill, so that it is easy even when I do not feel like talking.

#### Acceptance Criteria

1. WHEN the elder taps the huge button while any Slot is a Due_Slot, THE Device SHALL POST `{ kind: "dose_taken", via: "button" }` to `/api/household/[code]/events`.
2. WHEN the Server receives `dose_taken`, THE Server SHALL write one `dose_taken` event `{ medId, slot, date, via }` for each Confirmable_Slot.
3. WHEN the Server records one or more confirmations, THE Device SHALL speak the "taken" line naming the Med names, or the "taken late" line when any confirmed Slot was `missed`, and SHALL return the button to TALK once no Due_Slot remains.
4. IF no Slot is a Confirmable_Slot, THEN THE Server SHALL write no event and THE Device SHALL speak the "nothing due" line naming the next upcoming dose.
5. IF the POST fails, THEN THE Device SHALL speak the offline line and keep the button labelled I TOOK IT.

> Known gap (4.5): the first draft required a local queue with retry on the next heartbeat and a thanks line. Not built. The elder is told to try again and must tap again; nothing is queued, and the tap time is lost.
>
> Known gap (4.2, 4.4): the client sends no `medId`, `slot` or `date`; the Server derives them. Because the Server confirms Slots up to 90 minutes early, one tap can confirm an evening dose. Duplicate suppression works because a `taken` Slot is no longer confirmable. There is no unique index, so two truly simultaneous requests could both insert an event. A duplicate does not change Slot state.

### Requirement 5: Confirmation by voice

**User Story:** As an elder, I want to just say "I took it", so that I do not have to find a button.

#### Acceptance Criteria

1. WHEN `/api/chat` receives a transcript and the chat result has `action: "dose_taken"`, THE Server SHALL confirm every Confirmable_Slot with `via: "voice"` and reply with the fixed "taken" line instead of the model's text.
2. WHEN the chat model is unavailable and the transcript matches a Confirm_Phrase, THE Server SHALL return `action: "dose_taken"` and confirm as in criterion 1.
3. WHEN the chat model replies without an action, a Due_Slot exists, and the transcript matches a Confirm_Phrase, THE Server SHALL set the action to `dose_taken`.
4. IF the transcript contains a negation such as "not done", "नहीं ली है", "no la tomé" or "nie wzięłam", THEN THE Server SHALL NOT match it as a Confirm_Phrase.
5. IF no Slot is a Confirmable_Slot when a voice confirmation arrives, THEN THE Server SHALL write no event and reply with the "nothing due" line.
6. THE Server SHALL store no transcript text; the only event written by `/api/chat` is `chat` with `{ seconds, turns, source }`.

> Known gap (5.4): not met. `saysTookIt` is a plain regex per language with no negation check. By reading the patterns, "I'm not done", "नहीं ली है", "no la tomé" and "nie wzięłam" all match. The lang-*.md steering files require negation exclusion. `tests/i18n.test.ts` has positive cases and unrelated-question cases only.
>
> Known gap (5.1, 5.2): when the model itself returns `dose_taken` the Server does not check that a Slot is due, so a hallucinated action can confirm a Slot up to 90 minutes early.
>
> Drift (5.6): `/api/chat` writes event kind `chat`, and `.kiro/steering/privacy.md` lists `chat_turn` `{ count }`. Neither contains text. The steering table should be updated.

### Requirement 6: Missed dose alert

**User Story:** As a family member, I want a push notification when a dose is missed, so that I can call.

#### Acceptance Criteria

1. WHEN household state is evaluated and a Slot is `missed`, THE Server SHALL send one Web Push to each subscription of the household with the title "{elder} has not confirmed {med}" and a body that includes the Slot time and the Grace minutes.
2. THE Server SHALL claim the key `missed:<medId>:<HH:MM>:<YYYY-MM-DD>` in `alerts_sent` before sending, and SHALL send nothing for a key already claimed.
3. THE Dashboard SHALL show the rule as the sentence "Tell me if a dose is not confirmed [N] minutes after the dose time", where N is one of 15, 30, 45, 60, 90, 120, 180, 240.
4. WHILE a Slot is `due`, THE Server SHALL report house mood `watch` and send no push.
5. WHILE a Slot is `missed`, THE Server SHALL report house mood `alert`.
6. WHEN the daily cron runs, THE Server SHALL evaluate every non-demo household with an event in the last 3 days.

> Known limitation (6.1, 6.6): state is evaluated when the Device posts an event, when the Dashboard loads state, and once a day by cron. If the Device is off and nobody opens the Dashboard, the alert waits for the daily cron. Demo households are skipped by the cron.
>
> Known gap (6.2): the key is claimed before the push is sent. If push is not configured, or the family has no subscription yet, the alert is lost for good and is not retried after someone subscribes. Test coverage: the key string and `push: true` are tested in `tests/status.test.ts`, and `claimAlert` returning true once is tested in `tests/store.test.ts`. `dispatchAlerts` has no test.

### Requirement 7: Demo household clock

**User Story:** As a judge, I want to see a missed dose without waiting an hour, so that I can see the whole flow in under 30 seconds.

#### Acceptance Criteria

1. WHEN a demo household is created, THE Server SHALL seed Amlodipine at about 5 hours before now (taken, `via: "button"`), Metformin due 2 minutes before now, and Metformin 5 hours after now, all rounded as in `lib/demo.ts`.
2. WHEN a POST to `/api/household/[code]/demo-skip` names a demo household, THE Server SHALL add the requested minutes (10 to 300, default 150) to `clock_offset_min`, capped so the Household_Clock stays at or before 22:30 Local.
3. IF the household is not a demo household, THEN THE Server SHALL answer 403 and leave `clock_offset_min` unchanged.
4. IF fewer than 10 minutes remain before 22:30 Local, THEN THE Server SHALL answer 409 and leave `clock_offset_min` unchanged.
5. WHILE `clock_offset_min` is non-zero, THE Device and THE Server SHALL use the Household_Clock for Slot states, the LCD clock, and the stored `at` of new events.

> Not tested: `tests/` has no demo seed test and no demo-skip route test. The first draft had no requirement for this.
