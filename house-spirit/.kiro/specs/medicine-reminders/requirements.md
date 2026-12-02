# Requirements: medicine reminders

## Introduction

The family sets up the elder's medicines and daily times on the dashboard. When a time arrives, the spirit says so on the device. The elder confirms by saying "I took it" in their language or by tapping the huge button, which reads I TOOK IT while a dose is due. The dashboard shows each of today's slots as taken, due, upcoming, or missed. A slot is missed when it is not confirmed `grace_min` minutes (default 60) after its time.

This is a reminder aid, not a medical device. It does not replace a carer.

## Glossary

- **Med**: a row in `meds` with a name, a dose label (for example "1 tablet"), and one or more daily times.
- **Slot**: one med at one time on one local date, identified by `(medId, "HH:MM", "YYYY-MM-DD")`.
- **Grace**: `households.grace_min`, minutes after the slot time before it counts as missed. Default 60.
- **Local**: in the household timezone `households.tz`.

## Requirement 1: manage medicines

**User story:** As a family member, I want to set up my parent's medicines and times, so that the spirit reminds them at the right moments.

### Acceptance criteria

1. WHEN a family member opens the medicines editor THE SYSTEM SHALL list active meds with name, dose label, and times.
2. WHEN a family member saves a med THE SYSTEM SHALL require a name of 1 to 60 characters, a dose label of 0 to 40 characters, and 1 to 6 times in `HH:MM` 24-hour format.
3. IF a time is not valid `HH:MM` THEN THE SYSTEM SHALL reject the save and highlight the field.
4. WHEN a family member removes a med THE SYSTEM SHALL set `active = false` and keep past `dose_taken` events.
5. THE SYSTEM SHALL show "Reminders do not replace a carer or medical advice" next to the editor.

## Requirement 2: slot states

**User story:** As a family member, I want to see at a glance which doses were taken today, so that I know whether to call.

### Acceptance criteria

1. THE SYSTEM SHALL compute each of today's slots for active meds in the household timezone.
2. WHEN a `dose_taken` event exists for the slot's med and time on that local date THE SYSTEM SHALL mark the slot taken.
3. WHILE local now is before the slot time THE SYSTEM SHALL mark an unconfirmed slot upcoming.
4. WHILE local now is at or after the slot time and less than `grace_min` minutes after it THE SYSTEM SHALL mark an unconfirmed slot due.
5. WHEN local now is `grace_min` minutes or more after the slot time and the slot is unconfirmed THE SYSTEM SHALL mark it missed.
6. THE SYSTEM SHALL compute slot states in pure functions in `lib/status.ts` that take data and `now` as arguments.
7. THE SYSTEM SHALL treat a confirmation that arrives after a slot is missed as taken late and show the confirmation time.

## Requirement 3: spoken reminder on the device

**User story:** As an elder, I want the spirit to tell me when it is time for my medicine, so that I do not have to remember.

### Acceptance criteria

1. WHEN a slot becomes due THE SYSTEM SHALL speak a reminder with the med name and dose label in the station language and say how to confirm.
2. WHILE a slot is due and unconfirmed THE SYSTEM SHALL relabel the huge button I TOOK IT and make it glow (steady glow under reduced motion).
3. WHILE a slot is due and unconfirmed THE SYSTEM SHALL repeat the reminder every 15 minutes, at most 3 times.
4. WHEN the reminder ends THE SYSTEM SHALL listen for 8 seconds for a spoken confirmation without a tap.
5. WHEN two or more slots are due at once THE SYSTEM SHALL name all of them in one reminder and one confirmation SHALL confirm all of them.
6. IF the device was off when a slot became due THEN THE SYSTEM SHALL speak the reminder on wake while the slot is still due.

## Requirement 4: confirmation by button

**User story:** As an elder, I want to tap one big button to say I took my pill, so that it is easy even when I do not feel like talking.

### Acceptance criteria

1. WHILE a slot is due WHEN the elder taps I TOOK IT THE SYSTEM SHALL post `dose_taken` with `{ medId, slot, date, via: "button" }` for each due slot.
2. WHEN the confirmation is recorded THE SYSTEM SHALL speak a short thanks and return the button to TALK.
3. IF the post fails THEN THE SYSTEM SHALL keep the event in a local queue, retry on the next heartbeat, and still thank the elder.
4. THE SYSTEM SHALL ignore repeat confirmations for a slot already taken.

## Requirement 5: confirmation by voice

**User story:** As an elder, I want to just say "I took it", so that I do not have to find a button.

### Acceptance criteria

1. WHILE a slot is due WHEN the chat model returns `action: "dose_taken"` THE SYSTEM SHALL confirm the due slots with `via: "voice"`.
2. WHILE a slot is due WHEN the transcript matches a confirm phrase for any of the 4 languages and is not negated THE SYSTEM SHALL confirm the due slots with `via: "voice"`, even if the chat model is unavailable.
3. IF no slot is due THEN THE SYSTEM SHALL NOT record a dose from voice and the spirit SHALL say no medicine is due right now.
4. THE SYSTEM SHALL NOT store the transcript that led to a confirmation.

## Requirement 6: missed dose alert

**User story:** As a family member, I want a push notification when a dose is missed, so that I can call.

### Acceptance criteria

1. WHEN alert evaluation finds a missed slot THE SYSTEM SHALL send one Web Push per household with the med name and slot time.
2. THE SYSTEM SHALL deduplicate with key `missed:<medId>:<HH:MM>:<YYYY-MM-DD>` in `alerts_sent`.
3. THE SYSTEM SHALL describe this rule to the family as "Alert me if a dose is not confirmed {grace_min} minutes after its time".
