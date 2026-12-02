# Requirements: pairing and demo

## Introduction

A family member sets up a household once on `/setup` and gets two links: one for the kitchen device and one for the family dashboard. The device can be paired by scanning a QR code or by typing an 8-character code on `/pair` with big keys. There are no accounts; the code is the key. Judges and curious visitors use `/demo`, which creates a fresh, private demo household seeded with a realistic day so both sides have something to show at once.

## Glossary

- **Household code**: 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, displayed as `XXXX-XXXX`.
- **Device link**: `/home/<code>`.
- **Family link**: `/family/<code>`.
- **Demo household**: a household with `is_demo = true`.

## Requirement 1: create a household

**User story:** As a family member, I want to set up the spirit for my parent in a minute, so that I can leave the tablet with them today.

### Acceptance criteria

1. WHEN a family member opens `/setup` THE SYSTEM SHALL ask for the elder's name, the family name, the station (language), and the timezone, with the timezone prefilled from the browser.
2. WHEN the form is submitted THE SYSTEM SHALL create a household with defaults `quiet_hours = 4`, `wake_hour = 8`, `sleep_hour = 21`, `grace_min = 60`, and `spirit_name` from the chosen station.
3. WHEN the household is created THE SYSTEM SHALL show the code as `XXXX-XXXX`, the device link, the family link, and a QR code for the device link.
4. THE SYSTEM SHALL let the family member add medicines on the same page or skip to the dashboard.
5. THE SYSTEM SHALL show that the product is not a medical device and does not replace a carer.
6. IF the elder's name is empty or longer than 40 characters THEN THE SYSTEM SHALL reject the form with a plain message.

## Requirement 2: household codes

**User story:** As a family member reading a code over the phone to my father, I want it to be impossible to confuse letters, so that pairing works first time.

### Acceptance criteria

1. THE SYSTEM SHALL generate codes of 8 characters from the unambiguous alphabet using a cryptographic random source.
2. IF a generated code already exists THEN THE SYSTEM SHALL generate another, up to 5 attempts.
3. WHEN a code is entered THE SYSTEM SHALL accept it in any case, with or without the dash or spaces.
4. IF a normalised code contains a character outside the alphabet or is not 8 characters long THEN THE SYSTEM SHALL reject it without a database lookup.
5. THE SYSTEM SHALL return 404 for an unknown code without revealing anything else.
6. THE SYSTEM SHALL rate limit code lookups per IP to slow guessing (at most 30 per minute).

## Requirement 3: pair the device

**User story:** As an elder or a helper, I want to type the code on the tablet with big keys, so that I do not need to type a URL.

### Acceptance criteria

1. WHEN `/pair` loads THE SYSTEM SHALL show a keypad with only the 31 alphabet characters as keys of at least 64 by 64 CSS pixels and a display of 8 boxes.
2. WHEN 8 characters are entered THE SYSTEM SHALL look up the code and, if it exists, open `/home/<code>`.
3. IF the code is unknown THEN THE SYSTEM SHALL say "That code did not work. Please check it with your family." and clear the boxes.
4. WHEN the device opens a household THE SYSTEM SHALL remember the code in localStorage and redirect `/pair` and `/` on that device to `/home/<code>` next time.
5. WHEN someone scans the QR code THE SYSTEM SHALL open the device link directly.

## Requirement 4: share and pairing info on the dashboard

**User story:** As a family member, I want to share the dashboard with my siblings, so that we all see the same thing.

### Acceptance criteria

1. THE SYSTEM SHALL show on the dashboard the code, the device link with its QR code, and the family link with a copy button.
2. THE SYSTEM SHALL warn that anyone with the family link can see the dashboard and leave messages.

## Requirement 5: demo

**User story:** As a hackathon judge, I want to see a full day in 30 seconds without a microphone or account, so that I can judge the idea quickly.

### Acceptance criteria

1. WHEN a visitor opens `/demo` THE SYSTEM SHALL create a new household with `is_demo = true`, a sample elder, two medicines, and the visitor's timezone.
2. WHEN a demo household is created THE SYSTEM SHALL seed events backdated relative to now: the morning dose taken, voice counts spread through waking hours up to now, an afternoon dose missed (slot more than `grace_min` ago and unconfirmed) when local time allows, and one unplayed family text message.
3. IF local time is too early for an afternoon slot to be missed THEN THE SYSTEM SHALL shift the seeded medicine times so that one dose is taken and one is missed relative to now.
4. THE SYSTEM SHALL show both sides on `/demo`: the device and the dashboard side by side on wide screens, as tabs on narrow screens, each also openable in its own tab.
5. THE SYSTEM SHALL enable demo controls on the demo device.
6. THE SYSTEM SHALL NOT send Web Push for demo households unless the visitor subscribes on that demo dashboard.
7. WHEN the daily cron runs THE SYSTEM SHALL delete demo households older than 2 days and all their rows.
8. THE SYSTEM SHALL rate limit demo creation per IP (at most 10 per hour).
