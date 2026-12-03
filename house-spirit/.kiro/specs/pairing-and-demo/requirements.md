# Requirements Document

## Status after the December 2026 rebuild

Pairing is now 8 digits, and `/setup` creates the house and shows the code and QR. The demo is `/demo` with a seeded house and the skip-ahead control. The numeric code rules replace the letter alphabet described below. Haunt tiers replace the diorama.

## Introduction

A family member sets up a household once on `/setup` and gets two codes: a family code that opens the family dashboard at `/family/<code>`, and a device code that opens the kitchen device at `/home/<code>`. The device is paired by scanning a QR code for the device link, or by typing the 8-character device code on `/pair`. There are no accounts; a code is the key. Judges and curious visitors use `/demo`, which creates a fresh, private demo household seeded with a realistic day, so both sides have something to show at once.

This document was reconciled against the built code. Where the code does not meet a criterion, the criterion is kept and followed by a **Known gap** note. Assumptions made during reconciliation: "the device" means the page at `/home/<device code>`; "the dashboard" means the page at `/family/<family code>`; the per-IP limits are in-memory per serverless instance, so the stated numbers are per instance.

## Glossary

- **System**: The House Spirit web application as a whole (Next.js pages, API routes and store).
- **Setup_Wizard**: The three-step form at `/setup` (`components/setup/SetupWizard.tsx`).
- **Household_API**: The routes under `app/api/household/**`.
- **Demo_API**: The route `POST /api/demo`, backed by `createDemoHousehold` in `lib/demo.ts`.
- **Demo_Page**: The page at `/demo` (`components/landing/DemoSplit.tsx`).
- **Pair_Page**: The page at `/pair` (`app/pair/PairPad.tsx`).
- **Dashboard**: The family dashboard at `/family/<family code>`.
- **Device**: The kitchen device page at `/home/<device code>`.
- **Cron_Job**: The daily route `GET /api/cron/check`.
- **Family code**: The household `id`: 8 characters from the code alphabet, displayed as `XXXX-XXXX`, which opens the Dashboard.
- **Device code**: The household `deviceCode`: 8 characters from the code alphabet, a different value from the family code, which opens the Device.
- **Code alphabet**: The 27 characters `234679ACDEFGHJKMNPQRTUVWXYZ` (no 0, O, 1, I, L, 5, S, 8, B).
- **Demo household**: A household with `isDemo = true`.
- **Skip ahead**: The Demo-only action `POST /api/household/<family code>/demo-skip` that adds minutes to `clockOffsetMin`.

## Requirements

### Requirement 1: Create a household

**User Story:** As a family member, I want to set up the spirit for my parent in a few minutes, so that I can leave the tablet with them today.

#### Acceptance Criteria

1. WHEN a family member opens `/setup`, THE Setup_Wizard SHALL show three steps in this order: the elder's first name, the family member's first name, an optional phone number and relation; the language station (one of 4); the medicines and alert rules.
2. WHEN the Setup_Wizard submits, THE Setup_Wizard SHALL send the browser's IANA timezone from `Intl.DateTimeFormat().resolvedOptions().timeZone`, or `UTC` when the browser does not provide one. Known gap: the timezone is not shown in the form and cannot be edited before submission.
3. WHEN `POST /api/household` receives a valid body, THE Household_API SHALL create the household and respond 201 with `{ code, deviceCode }`, using these values when the body omits them: `quietHours` 4, `wakeHour` 8, `sleepHour` 21, `graceMin` 60, `knockTimeoutMin` 15, and `spiritName` taken from the chosen language.
4. WHEN `POST /api/household` receives rule values, THE Household_API SHALL clamp `quietHours` to 1 to 12, `wakeHour` to 4 to 12, `sleepHour` to between `wakeHour + 6` and 24, and `graceMin` to 15 to 240.
5. WHEN the household is created, THE Setup_Wizard SHALL show the device code as `XXXX-XXXX`, the device link, and a QR code that encodes the device link.
6. WHEN the household is created, THE Setup_Wizard SHALL show a link to the Dashboard and the sentence "Anyone with its link can see the house, so share it only with family." Known gap: the family code is never shown as text and has no copy button or QR; only the link to open the Dashboard is shown.
7. WHEN the household is created, THE Setup_Wizard SHALL store the family code in `localStorage` under the key `house-spirit:lastCode`.
8. THE Setup_Wizard SHALL let the family member add medicines in step 3, or finish with the one default empty row ignored.
9. THE Setup_Wizard SHALL show the sentence "Not a medical device. Reminders do not replace a carer, a doctor or emergency services." Known gap: the sentence appears on the landing page (`app/page.tsx`) and the Dashboard privacy card, but not on `/setup`.
10. IF the elder's name or the family member's name is empty after trimming, THEN THE Setup_Wizard SHALL block step 1 and show a message beside the field, and THE Household_API SHALL respond 400 with `{ error: "Both names are needed" }`.
11. THE Household_API SHALL truncate the elder's name and the family member's name to 40 characters, and THE Setup_Wizard SHALL set `maxLength` 40 on both inputs. Known gap: a name longer than 40 characters is cut silently on the server instead of being rejected with a message.
12. IF one IP address sends more than 10 `POST /api/household` requests within 1 hour to the same instance, THEN THE Household_API SHALL respond 429.

### Requirement 2: Household codes

**User Story:** As a family member reading a code over the phone to my father, I want it to be impossible to confuse letters, so that pairing works first time.

#### Acceptance Criteria

1. THE System SHALL generate each code as 8 characters from the Code alphabet using `crypto.randomInt`.
2. THE Household_API SHALL create the family code and the device code as two independent random values, so that the device code cannot open the Dashboard.
3. IF a generated code collides with an existing code, THEN THE System SHALL retry up to 5 times before failing. Known gap: no retry exists; `createHousehold` is called once, a collision on the `id` primary key or the `device_code` unique index surfaces as a server error, and the memory store would overwrite the existing household.
4. WHEN a code is entered, THE System SHALL accept it in any letter case, with or without a dash or spaces. `normalizeCode` strips every character that is not A-Z or 0-9 and returns the code only when exactly 8 characters remain.
5. IF a code contains a character outside the Code alphabet, THEN THE Household_API SHALL respond 404 without revealing anything else. Known gap: `normalizeCode` only checks `[A-Z0-9]{8}`, so a code containing `0` or `O` reaches the store and is answered by a lookup miss, not rejected before the lookup.
6. IF a code is unknown, THEN THE Household_API SHALL respond 404 with `{ error: "No household with that code" }` and no other data.
7. WHEN the Device is opened with the family code, THE Household_API SHALL return the household state with the family code replaced by the device code and the phone number blanked, and SHALL reject changes other than `lang` with 403 unless the family code is used. Known gap: the family code is accepted wherever the device code is, so a person who has the family code can also pair the Device.
8. THE Household_API SHALL answer at most 240 `GET /api/household/<code>` requests per minute per IP and respond 429 above that. Known gap: the draft asked for 30 lookups per minute to slow code guessing; the built limit is 240 per minute because the same route serves the Device and Dashboard polling, so guessing is slowed less than intended.

### Requirement 3: Pair the device

**User Story:** As an elder or a helper, I want to type the code on the tablet with big keys, so that I do not need to type a URL.

#### Acceptance Criteria

1. WHEN `/pair` loads, THE Pair_Page SHALL show a keypad with exactly 27 character keys (the Code alphabet: 6 digits and 21 letters), a Clear key, a Delete key, and a display of 8 cells. Known gap: the draft said 31 keys; the alphabet has 27 characters.
2. THE Pair_Page SHALL render each character key at least 64 by 64 CSS pixels. Known gap: `.keypad .key` has `min-height: 60px` below 480 px width and `68px` from 480 px; the Clear key uses a 16 px font and the Delete key an 18 px font, which is below the 22 px elder text rule.
3. WHEN the 8th character is entered, THE Pair_Page SHALL call `GET /api/household/<code>` and, on a 200 response, navigate to `/home/<code>`.
4. IF the lookup returns 404, THEN THE Pair_Page SHALL show "No house with that code. Check each letter and try again." Known gap: the draft's sentence "That code did not work. Please check it with your family." is not used, the boxes are not cleared, and the message is English only (it is not in `lib/i18n.ts`).
5. IF the lookup fails with a network error or a non-404 error status, THEN THE Pair_Page SHALL show "Could not reach the spirit. Check the internet connection and try again."
6. WHEN `/pair?code=<code>` is opened, THE Pair_Page SHALL fill the cells from the query and look the code up.
7. WHEN someone scans the QR code, THE System SHALL open `/home/<device code>` directly.
8. WHEN the Device or the `/pair` page is opened again on the same browser, THE System SHALL return to `/home/<code>` without typing the code. Known gap: the code is not remembered on the Device. The only remembered code is the family code in `house-spirit:lastCode`, which the landing page uses for a "Return to your family dashboard" link; `/pair` and `/` do not redirect.
9. THE Device route `/home` SHALL redirect to `/pair`.

### Requirement 4: Share and pairing info on the dashboard

**User Story:** As a family member, I want the pairing details on the dashboard, so that I can set up or replace the kitchen device later.

#### Acceptance Criteria

1. THE Dashboard SHALL show the device code as `XXXX-XXXX` in the header ("Machine code").
2. THE Dashboard SHALL offer a "Set up the kitchen device" section that shows the device link, a Copy button, the device code, and a QR code for the device link.
3. IF copying the device link fails, THEN THE Dashboard SHALL show "Could not copy. Select the link and copy it by hand."
4. IF QR generation fails, THEN THE Dashboard SHALL show "QR code unavailable. Use the link or the code." and keep the link and code.
5. THE Dashboard SHALL warn that anyone with the family link can see the dashboard and leave messages. Known gap: that warning is shown only once, on the Setup_Wizard result card; the Dashboard has no family link, no copy button for it and no warning.

### Requirement 5: Demo household

**User Story:** As a hackathon judge, I want to see a full day in 30 seconds without a microphone or account, so that I can judge the idea quickly.

#### Acceptance Criteria

1. WHEN a visitor opens `/demo` without a saved demo, THE Demo_Page SHALL call `POST /api/demo` with the browser timezone and show both sides when the household is created.
2. WHEN a visitor reopens `/demo` in the same browser tab session, THE Demo_Page SHALL reuse the demo household saved in `sessionStorage` key `hs:demoCodes` while `GET /api/household/<code>` still answers 200, and otherwise create a new one.
3. WHEN `POST /api/demo` is handled, THE Demo_API SHALL create a household with `isDemo` true, the elder "Asha", the family member "Priya" (granddaughter), `quietHours` 2, `wakeHour` 7, `sleepHour` 23, `graceMin` 30, and three medicines: Amlodipine (one morning slot), Metformin (one slot due now, one evening slot) and Vitamin D (one slot 100 minutes ahead).
4. WHEN `POST /api/demo` is handled, THE Demo_API SHALL seed these events backdated from the current time: a `wake` event, a `dose_taken` event for the morning Amlodipine slot 7 minutes after the slot, `voice` events at 10-minute spacing from the morning until 40 minutes ago (skipping a lunch gap), two `chat` events, and a `heartbeat` 2 minutes ago.
5. WHEN `POST /api/demo` is handled, THE Demo_API SHALL seed two family messages: one from "Rahul" (son) already marked played 150 minutes ago, and one unplayed text message from "Priya" (granddaughter) created 25 minutes ago.
6. WHERE the visitor's local hour is before 9 or from 18 onward, THE Demo_API SHALL use the timezone from a fixed list whose local hour is closest to 13:00, so the seeded day is always in daytime. Known gap: the draft said the medicine times would shift; the code keeps the clock and shifts the timezone instead, so the Dashboard shows a different city's time to a visitor at night.
7. WHEN `POST /api/demo` finishes seeding, THE Dashboard SHALL show one taken dose, one dose due now, and no missed dose. A missed dose appears only after the visitor uses Skip ahead (default 150 minutes, which puts the Vitamin D slot 50 minutes late, beyond the 30-minute grace). Known gap: the draft promised a missed afternoon dose on first load; the built demo starts with a due dose instead.
8. WHEN `POST /api/household/<family code>/demo-skip` is handled for a Demo household, THE Household_API SHALL add the requested minutes (10 to 300, default 150) to `clockOffsetMin`, limited so the household clock stops at 22:30 local time, and respond 409 when fewer than 10 minutes remain before 22:30.
9. IF `POST /api/household/<code>/demo-skip` is called on a household where `isDemo` is false or with the device code, THEN THE Household_API SHALL respond 403 or 404 respectively and leave `clockOffsetMin` unchanged.
10. WHEN a Skip ahead happens and the Device checked in during the previous 15 minutes, THE Household_API SHALL record a simulated `heartbeat` at the new household time, so the Device does not appear unplugged.
11. THE Demo_Page SHALL show the Device and the Dashboard side by side from 1100 px viewport width, and as a two-tab switch ("Kitchen machine", "Family phone") below 1100 px, with a link to open each in its own tab.
12. WHILE the household is a Demo household, THE Device SHALL show a "Demo controls" panel with a "Pretend someone spoke" button that posts a 30-second simulated `voice` event, and THE Dashboard SHALL show a demo banner with the Skip ahead action.
13. THE System SHALL send Web Push for a Demo household only to a subscription saved by that Demo household's own Dashboard. A Demo household has no `push_subs` rows until a visitor subscribes.
14. IF one IP address sends more than 20 `POST /api/demo` requests within 1 hour to the same instance, THEN THE Demo_API SHALL respond 429 with "Too many demo households. Try again in a while." Known gap: the draft limit was 10 per hour and a friendly reuse of the last demo; the built limit is 20 per hour and the reuse happens only through `sessionStorage` on the client.
15. WHEN the Cron_Job runs, THE Cron_Job SHALL delete every Demo household created more than 2 days earlier, with all its child rows removed by `on delete cascade` in Postgres, and report the count as `cleaned.demos`. Known gap: the in-memory store implements `cleanup()` and is covered by no test.
16. WHEN the Cron_Job runs, THE Cron_Job SHALL skip alert evaluation for Demo households.

### Requirement 6: Dashboard look and effects tiers

**User Story:** As a family member and as a judge, I want the dashboard's paper diorama to show the house's state and to respect my motion preferences, so that the page is both informative and comfortable.

#### Acceptance Criteria

1. THE Dashboard SHALL show one pop-up paper diorama (`HouseDiorama`) in the status hero, with the plain-text legend and alert list beside it giving the same facts.
2. THE Dashboard SHALL derive the diorama from `HouseStatus` by a pure function: mood (calm, watch, alert), 4 window blocks (lit, dark, future) across the waking hours, up to 6 dose cards, the message LED, and the spirit position (stove, kitchen, door, machine).
3. WHEN `html[data-haunt]` is `off`, OR the browser lacks WebGL, OR `prefers-reduced-motion: reduce` is set, THE Dashboard SHALL show the static image `/diorama/<mood>.webp` instead of the 3D scene.
4. WHEN `html[data-haunt]` is `calm`, THE Dashboard SHALL keep the 3D scene and stop its looping idle motion.
5. THE System SHALL set `html[data-haunt]` before first paint from `localStorage` key `hs:haunt` when it is `full`, `calm` or `off`; otherwise to `off` when `prefers-reduced-motion` or `prefers-contrast: more` is set or the device reports 4 or fewer CPU cores, and otherwise to `full`.
6. THE Dashboard SHALL offer a three-way "Haunt" control (Full, Calm, Off) and THE Device SHALL offer the same control labelled "Movement" in the station's language when it is not embedded.
