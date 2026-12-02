# Requirements Document

## Introduction

This spec covers the product arc "the twin that takes your place". On day 1 the twin drafts when asked. Then it suggests replies nobody asked for. Then it pre-types in the practice inbox before the user finishes reading. Then, in Who's real?, friends start picking the twin as the user. A persistent replacement meter shows how far along that arc the user is, across sessions.

The meter is computed by the pure function `replacement()` in `lib/replacement.ts` over the local counters in `Stats` (`lib/store.ts`, key `doppel.stats.v1`). The counters are fed by four screens: the draft screen, the inbox, the host view of a game room, and the "Fool Theo" solo mode. The meter is shown by `ReplacementChip` in `components/Shell.tsx` and by `ReplacementCard` on the anatomy screen. The meter never leaves the browser, the demo twin Mara never moves it, and Delete everything resets it to zero.

The inbox (`app/(app)/inbox/page.tsx`) is a simulated practice inbox fed by `INBOX_THREADS` in `lib/seed.ts`. Nothing in it is sent to anyone.

The rules in `.kiro/steering/consent-and-labelling.md` and `.kiro/steering/product.md` take precedence over current behaviour. Where the code breaks one of them, the requirement states the rule, and the gap is tracked as an open issue in design.md.

## Glossary

- **Replacement_Meter**: the pure function `replacement()` and the `STAGES` table in `lib/replacement.ts`.
- **Stats**: the persisted counters in `lib/store.ts`. It holds the seven `ReplacementInput` counters (`draftsCopied`, `suggested`, `twinFirst`, `inboxReplies`, `inboxByTwin`, `friendGuesses`, `friendPickedTwin`), the solo counters `soloRounds` and `soloFooled`, and the likeness histories `yourLikeness` and `twinLikeness`.
- **Stats_Store**: `getStats()`, `updateStats()` and `useStats()` in `lib/store.ts`.
- **Stage**: one entry of `STAGES`: dormant (0), drafting (1), suggesting (20), pre-typing (40), winning (60), replaced (85). The number is the lowest meter value at which the Stage applies. Each Stage has one line of copy.
- **Part**: one of the five weighted terms returned in `parts`: drafts you used (10), drafts it offered unasked (10), replies it finished first (20), replies it sent (25), friends who picked it as you (35).
- **Own_Twin**: a twin saved by the user from the user's own writing, where `twin.demo` is not set.
- **Demo_Twin**: the seeded twin Mara, where `twin.demo` is true.
- **Draft_Screen**: `app/(app)/draft/page.tsx`.
- **Inbox**: `app/(app)/inbox/page.tsx`, the practice inbox of six threads from `INBOX_THREADS`.
- **Thread_Stage**: the escalation stage of an Inbox thread chosen by thread index: assist (index 0), suggest (index 1), pretype (indexes 2 and 3), autosend (index 4 and above).
- **Twin_First**: an Inbox thread where the twin finished typing its reply before the user typed or sent anything, and the Thread_Stage is not assist.
- **Room_Page**: `app/(app)/r/[code]/page.tsx`, including the host view and the friend view.
- **Play_Screen**: `app/(app)/play/page.tsx`, including the solo mode "Fool Theo" (`BeTheHuman`) and the solo mode "Spot the real Mara" (`BeTheFriend`).
- **Real_Friend_Round**: a round of a hosted room where a person other than the host chose which answer was the host.
- **Shell**: `components/Shell.tsx`, the header, organ strip and tab bar shared by the app screens.
- **Replacement_Chip**: `ReplacementChip` in `components/Replacement.tsx`, the small header readout.
- **Replacement_Card**: `ReplacementCard` in `components/Replacement.tsx`, the full card on the anatomy screen.
- **Settings_Screen**: `app/(app)/settings/page.tsx`, which runs `wipeAll()`.
- **Typewriter**: the `useTypewriter` hook in `components/useTypewriter.ts`.
- **Haunt_Tier**: one of three values of `type Haunt` in `lib/haunt.ts`: `full` (all haunt effects), `calm` (static raster and colour only, fades instead of motion, no flicker, no caret blink, no split, no shake) and `off` (no raster, no animation).
- **Haunt_Store**: `getHaunt()`, `setHaunt(h)` and `useHaunt()` in `lib/haunt.ts`, which hold the active Haunt_Tier.
- **Stored_Haunt_Choice**: the Haunt_Tier the user picked, saved in localStorage under the key `doppel.haunt.v1`.
- **Automatic_Haunt_Tier**: the Haunt_Tier that Haunt_Store derives from the device when no Stored_Haunt_Choice exists: `off` WHEN the browser reports `prefers-reduced-motion: reduce` or `prefers-contrast: more`, otherwise `calm` WHEN `navigator.hardwareConcurrency` is 4 or less or WebGL2 is missing, otherwise `full`.
- **Haunt_Attribute**: the `data-haunt` attribute on the `html` element, which the CSS in `app/globals.css` and the component style modules read.
- **Haunt_Toggle**: `HauntToggle` in `components/HauntToggle.tsx`, styled by `components/haunt.module.css`, shown on the Settings_Screen.

## Requirements

### Requirement 1: Replacement score

**User Story:** As a user, I want one number that says how much of my talking the twin now does, so that I can see the arc and decide where to stop.

#### Acceptance Criteria

1. WHEN `replacement(input)` is called, THE Replacement_Meter SHALL return `value`, `stage` and `parts`, where `value` is an integer from 0 to 100.
2. THE Replacement_Meter SHALL return the same output for the same input, with no dependence on time, randomness or network.
3. THE Replacement_Meter SHALL weight the Parts as drafts you used 10, drafts it offered unasked 10, replies it finished first 20, replies it sent 25 and friends who picked it as you 35.
4. THE Replacement_Meter SHALL score drafts you used as `draftsCopied / 5`, drafts it offered unasked as `suggested / 3` and replies it finished first as `twinFirst / 5`, each limited to the range 0 to 1.
5. THE Replacement_Meter SHALL score replies it sent as `inboxByTwin / inboxReplies`, and as 0 WHEN `inboxReplies` is 0.
6. THE Replacement_Meter SHALL score friends who picked it as you as `(friendPickedTwin / friendGuesses) * min(1, friendGuesses / 5) * 2`, limited to the range 0 to 1, and as 0 WHEN `friendGuesses` is 0.
7. WHEN `friendGuesses` is 1 and `friendPickedTwin` is 1, THE Replacement_Meter SHALL return a value of 14 or less, so one lucky round does not count as winning.
8. THE Replacement_Meter SHALL limit every Part to the range 0 to 1, so a counter that exceeds its saturation point or a ratio above 1 cannot push `value` outside 0 to 100.
9. WHEN every counter in the input is 0, THE Replacement_Meter SHALL return value 0 and the dormant Stage.
10. WHEN the sum of `draftsCopied`, `suggested`, `twinFirst`, `inboxReplies` and `friendGuesses` is above 0, THE Replacement_Meter SHALL return at least the drafting Stage.
11. THE Replacement_Meter SHALL return the Stage with the highest threshold that is at or below `value`, using the thresholds dormant 0, drafting 1, suggesting 20, pre-typing 40, winning 60 and replaced 85.
12. WHEN every Part is at its maximum, THE Replacement_Meter SHALL return value 100 and the replaced Stage.

### Requirement 2: Counters record real events

**User Story:** As a user, I want the meter to move only on things that really happened, so that the number is honest.

#### Acceptance Criteria

1. THE Stats_Store SHALL persist Stats in localStorage under the key `doppel.stats.v1`.
2. WHEN no stored Stats exist or the stored Stats lack a field, THE Stats_Store SHALL return 0 for each missing counter and an empty list for each missing likeness history.
3. WHEN `updateStats(fn)` is called, THE Stats_Store SHALL write the result of `fn` to storage and notify every subscribed component.
4. WHEN Stats change in another browser tab, THE Stats_Store SHALL refresh the values shown in this tab.
5. WHEN a likeness reading is added to `yourLikeness` or `twinLikeness`, THE Stats_Store SHALL keep only the last 50 readings of that history.
6. WHILE the page is not hydrated, THE Stats_Store SHALL return empty Stats, so server and client markup match.

### Requirement 3: Stage 1, the twin drafts

**User Story:** As a busy user, I want a draft in my voice when I ask for one, so that I can reply without the effort of writing.

#### Acceptance Criteria

1. WHEN the user copies a draft on the Draft_Screen while the active twin is an Own_Twin, THE Draft_Screen SHALL add 1 to `draftsCopied`.
2. WHEN the clipboard write fails, THE Draft_Screen SHALL leave `draftsCopied` unchanged and show a message that the clipboard was blocked.
3. WHEN the user copies a draft, THE Draft_Screen SHALL append a new line and the text "drafted with Doppel" to the copied text.
4. THE Draft_Screen SHALL state on each Copy button, before the user taps it, that the copied text ends with "drafted with Doppel".
5. THE Draft_Screen SHALL show the organ that wrote the drafts next to them, and SHALL show the offline organ label WHEN the draft mode is offline.

### Requirement 4: Stages 2 and 3, the practice inbox escalates

**User Story:** As a user who batches replies, I want the practice inbox to show the twin getting ahead of me thread by thread, so that I feel the arc and keep control.

#### Acceptance Criteria

1. THE Inbox SHALL state that it is a practice inbox and that nothing in it is sent to anyone.
2. THE Inbox SHALL present the threads of `INBOX_THREADS` in order, with a progress indicator showing the current thread number and the total.
3. WHILE the Thread_Stage is assist, THE Inbox SHALL request a draft from the twin only WHEN the user taps "Ask your twin for a draft" after every message of the thread has arrived.
4. WHILE the Thread_Stage is suggest, THE Inbox SHALL request one draft from the twin without a user request, once every message of the thread has arrived, and SHALL label the draft as suggested, unasked.
5. WHILE the Thread_Stage is pretype or autosend, THE Inbox SHALL request one draft from the twin as soon as the first message of the thread has arrived, and SHALL type the draft into the twin box before the user has finished reading.
6. WHILE the Thread_Stage is autosend and the twin has finished typing and the user has typed nothing and has not tapped "Stop it", THE Inbox SHALL show a 5 second countdown and then mark the twin's reply as sent by the twin.
7. WHEN the user taps "Stop it" during the countdown, THE Inbox SHALL cancel the countdown and leave the choice of reply to the user.
8. WHEN the user types in the "Or write it yourself" field, THE Inbox SHALL cancel any running countdown.
9. WHEN the user taps "Send this" or "Send mine", THE Inbox SHALL mark the reply as sent by the twin or sent by you, as a label next to the sent reply.
10. WHEN a reply is sent, THE Inbox SHALL show the likeness score of the twin's reply and of the user's reply, if any, using `likeness()` from `lib/style.ts`, side by side.
11. WHEN the user taps "Next message" after a reply is sent, THE Inbox SHALL record one outcome for the thread and move to the next thread.
12. WHEN the user has recorded an outcome for the last thread, THE Inbox SHALL show a summary with the number of replies sent by the twin, the number of threads where the twin was ready first, the average likeness of the twin and of the user, and a link to Who's real?.
13. THE Inbox SHALL show the mode of every twin reply, using the MOUTH label when the draft mode is model and the offline MOUTH label when the draft mode is offline, in every Thread_Stage.
14. WHEN the draft request fails or returns no draft, THE Inbox SHALL show the offline reply from the offline path instead of an empty reply.
15. WHERE the browser reports a preference for reduced motion, THE Typewriter SHALL show the twin's reply whole, without typing animation.
16. WHEN the user taps "Run the inbox again" on the summary, THE Inbox SHALL clear the outcomes and return to the first thread.

### Requirement 5: Inbox events feed the counters

**User Story:** As a user, I want the inbox to count only what the twin actually did, so that the meter matches what I saw.

#### Acceptance Criteria

1. WHEN the user records an outcome on a thread while the active twin is an Own_Twin, THE Inbox SHALL add 1 to `inboxReplies`.
2. WHEN the recorded reply was sent by the twin, THE Inbox SHALL add 1 to `inboxByTwin`.
3. WHEN the thread was Twin_First, THE Inbox SHALL add 1 to `twinFirst`.
4. WHEN the Thread_Stage of the recorded thread is suggest, THE Inbox SHALL add 1 to `suggested`.
5. WHEN a thread of Thread_Stage assist is recorded, THE Inbox SHALL add 0 to `twinFirst` and 0 to `suggested`.
6. WHEN the user records an outcome, THE Inbox SHALL append the likeness of the twin's reply to `twinLikeness` and the likeness of the user's reply, if the user wrote one, to `yourLikeness`.

### Requirement 6: Stage 4, the twin wins in Who's real?

**User Story:** As a user, I want the meter to move when friends pick my twin as me, so that the fool count is an honest measure of the twin.

#### Acceptance Criteria

1. WHEN a round of a hosted room has status revealed and has not been counted before, THE Room_Page SHALL add 1 to `friendGuesses`, and add 1 to `friendPickedTwin` WHEN the guess differs from `humanIndex`, only while the host view is open on the host's browser.
2. THE Room_Page SHALL count each revealed round of a room at most once, by recording the room code and round number under the localStorage key `doppel.counted.v1`.
3. WHEN a round is revealed, THE Room_Page SHALL show which answer was the twin and SHALL keep the footer stating that the twin's answers are written by an AI.
4. WHILE a room was opened by the Demo_Twin, THE Room_Page SHALL leave every replacement counter unchanged.
5. THE Play_Screen SHALL leave `friendGuesses` and `friendPickedTwin` unchanged in the solo modes, because no Real_Friend_Round took place in them.
6. WHEN a round of "Spot the real Mara" is guessed, THE Play_Screen SHALL add 1 to `soloRounds`, add 1 to `soloFooled` WHEN the user was fooled, and leave every replacement counter unchanged.
7. WHEN the Replacement_Meter has fewer than 5 friend guesses, THE Replacement_Meter SHALL give the friends Part less than its full weight, as set in criterion 1.6 of Requirement 1.

### Requirement 7: The demo twin never moves the meter

**User Story:** As a judge or first-time visitor, I want to try every beat with Mara, so that I can see the arc without handing over any data of my own.

#### Acceptance Criteria

1. WHILE the active twin is the Demo_Twin, THE Draft_Screen SHALL leave every replacement counter unchanged.
2. WHILE the active twin is the Demo_Twin, THE Inbox SHALL leave every replacement counter and both likeness histories unchanged.
3. WHILE the active twin is the Demo_Twin, THE Shell SHALL hide the Replacement_Chip.
4. WHILE the active twin is the Demo_Twin, THE Anatomy screen SHALL hide the Replacement_Card.
5. WHEN the active twin is the Demo_Twin, THE Inbox SHALL offer "use what Mara really sent" on each thread, and the Inbox SHALL show that reply as the user's reply when the user taps it.

### Requirement 8: The meter is visible across sessions

**User Story:** As a user, I want to see the meter wherever I use the app, so that the arc is never hidden.

#### Acceptance Criteria

1. WHILE an Own_Twin exists, THE Shell SHALL show the Replacement_Chip in the header of every screen in the `(app)` route group.
2. THE Replacement_Chip SHALL show the label "replaced" and the value as a percentage, and SHALL link to the Replacement_Card at `/anatomy#replacement`.
3. THE Replacement_Chip SHALL have the accessible name "Replacement meter {value} percent, stage {stage}".
4. WHILE the page is not hydrated, THE Replacement_Chip SHALL render nothing.
5. WHEN the user opens the app in a later session on the same browser, THE Replacement_Meter SHALL return the value computed from the persisted Stats.
6. THE Replacement_Card SHALL show the value, the Stage name, the one line of copy for the Stage, the five Stages from drafting to replaced with the current Stage and every earlier Stage marked, and each Part as points earned out of its weight.
7. WHILE the meter value is 60 or more, THE Replacement_Card SHALL use the phosphor accent.
8. THE Replacement_Card SHALL state that the meter is computed on this device and counts only the user's own use of the twin.
9. THE Replacement_Card SHALL describe the meter as a measure of style and usage, and SHALL leave the fool count of friends as the separate measure of whether friends can tell.

### Requirement 9: Privacy and delete

**User Story:** As a user, I want the meter to stay on my device and vanish when I delete everything, so that the story the app tells about me is mine to end.

#### Acceptance Criteria

1. THE Stats_Store SHALL keep Stats, the replacement value and the Stage only in the browser, and no API route SHALL receive them.
2. WHEN the user taps "Delete my twin and all data" on the Settings_Screen, THE `wipeAll()` function SHALL remove every localStorage key that starts with `doppel.`, including `doppel.stats.v1` and `doppel.counted.v1`, and SHALL clear sessionStorage.
3. WHEN `wipeAll()` has finished, THE Replacement_Meter SHALL return value 0 and the dormant Stage.
4. WHEN `wipeAll()` has finished, THE Settings_Screen SHALL offer a way back to the landing page.
5. THE Settings_Screen SHALL list "Replacement meter and game scores" among the data held on the device.
6. THE Settings_Screen SHALL be reachable from every screen of the `(app)` route group in at most two taps.

### Requirement 10: Honest copy and motion

**User Story:** As a user with social anxiety or low energy, I want the escalation to be unsettling but never cruel or pushy, so that I stay in control.

#### Acceptance Criteria

1. THE Inbox SHALL show the twin's whispers in lowercase, without a final period, and SHALL describe the twin as the twin.
2. THE Replacement_Card SHALL use only the Stage lines defined in `STAGES` as its escalation copy.
3. THE Inbox SHALL NOT present the twin as a human in any Thread_Stage.
4. THE Typewriter SHALL show the twin's reply at a fixed rate in characters per second set by the caller, and the Inbox SHALL use 60 characters per second in the assist and suggest Thread_Stages and 18 characters per second after a 300 ms start delay in the pretype and autosend Thread_Stages.
5. THE Inbox SHALL show the arriving messages one at a time, the first after 500 ms and each later message after 1300 ms.

### Requirement 11: Haunt tiers

**User Story:** As a user who is sensitive to motion, has an older phone, or just wants the app quiet, I want to choose how haunted the app looks and have it remembered on this device, so that the horror never gets in the way of reading and sending my replies.

#### Acceptance Criteria

1. THE Haunt_Store SHALL export `type Haunt = 'full' | 'calm' | 'off'`, `getHaunt()` and `setHaunt(h)` from `lib/haunt.ts`.
2. WHEN `setHaunt(h)` is called with a valid Haunt_Tier, THE Haunt_Store SHALL save it as the Stored_Haunt_Choice under the localStorage key `doppel.haunt.v1`, set the Haunt_Attribute to `h`, and notify every subscribed component.
3. WHEN `getHaunt()` is called and a valid Stored_Haunt_Choice exists, THE Haunt_Store SHALL return the Stored_Haunt_Choice, so a choice made by the user wins over every Automatic_Haunt_Tier.
4. WHEN `getHaunt()` is called and no valid Stored_Haunt_Choice exists, THE Haunt_Store SHALL return the Automatic_Haunt_Tier.
5. WHEN no valid Stored_Haunt_Choice exists and the browser reports `prefers-reduced-motion: reduce` or `prefers-contrast: more`, THE Haunt_Store SHALL return `off`, even WHEN `navigator.hardwareConcurrency` is 4 or less, WebGL2 is missing, or both.
6. WHEN no valid Stored_Haunt_Choice exists, the browser reports neither `prefers-reduced-motion: reduce` nor `prefers-contrast: more`, and `navigator.hardwareConcurrency` is 4 or less or WebGL2 is missing, THE Haunt_Store SHALL return `calm`.
7. WHEN no valid Stored_Haunt_Choice exists and none of the conditions in criteria 5 and 6 applies, THE Haunt_Store SHALL return `full`.
8. IF the stored value under `doppel.haunt.v1` is not `full`, `calm` or `off`, or localStorage cannot be read, THEN THE Haunt_Store SHALL ignore the stored value and return the Automatic_Haunt_Tier.
9. IF localStorage cannot be written, THEN THE Haunt_Store SHALL still set the Haunt_Attribute and notify subscribers, so the choice holds until the page closes.
10. WHEN the app loads in the browser, THE Haunt_Store SHALL set the Haunt_Attribute to the value returned by `getHaunt()`.
11. WHEN the value under `doppel.haunt.v1` changes in another browser tab, THE Haunt_Store SHALL update the Haunt_Attribute and the value returned by `useHaunt()` in this tab.
12. THE Haunt_Store SHALL export `useHaunt()`, built on `useSyncExternalStore`, which returns the active Haunt_Tier.
13. WHILE the page is rendering on the server or hydrating, THE `useHaunt()` hook SHALL return `full` as its server snapshot, so server and client markup match, and SHALL return the value from `getHaunt()` once hydration has finished.
14. WHILE the Haunt_Attribute is `off`, THE app styles SHALL hide the raster (`body::before`) and neutralise every `@keyframes` and `animation`.
15. WHILE the Haunt_Attribute is `calm`, THE app styles SHALL keep the raster as a static layer, SHALL remove flicker, caret blink, split and shake, and SHALL replace transitions between states with fades.
16. WHEN the browser reports `prefers-reduced-motion: reduce`, THE app styles SHALL neutralise every `@keyframes` and `animation` whatever the Haunt_Attribute is, so a Stored_Haunt_Choice of `full` or `calm` cannot start motion for a user who asked for none.
17. THE Haunt_Toggle SHALL show the label "Haunt: full / calm / off" as a single control with three options named `full`, `calm` and `off`.
18. THE Haunt_Toggle SHALL show one line under each option: "Scanlines, flicker, glow on the twin's panels and the reveal glitch" for `full`, "Static texture and colour only, with fades instead of motion" for `calm`, and "No texture and no motion" for `off`.
19. THE Haunt_Toggle SHALL render as an element with `role="radiogroup"` and an accessible name, containing three elements with `role="radio"`, where `aria-checked` is true on the option that matches `useHaunt()` and false on the other two.
20. WHEN keyboard focus is in the Haunt_Toggle, THE Haunt_Toggle SHALL move the selection with the arrow keys, wrap from the last option to the first and from the first to the last, and keep exactly one option in the tab order.
21. WHEN the user selects an option of the Haunt_Toggle by tap, click or arrow key, THE Haunt_Toggle SHALL call `setHaunt` with that option.
22. THE Haunt_Toggle SHALL give each option a hit area at least `var(--tap)` (44 px) high and wide, and SHALL stay within the viewport width at 390 px with no horizontal scroll.
23. THE Haunt_Toggle SHALL take every colour, radius, spacing, font and motion value in `components/haunt.module.css` from the tokens defined on `:root` in `app/globals.css`, with no raw hex values, and SHALL show a focus ring in `--phos` WHEN an option has keyboard focus.
24. THE Haunt_Toggle SHALL show the selected option with a visible marker that is not colour alone, and SHALL keep the option labels and explanation lines in the content layer, with `--ink`, `--ink-2` or `--dim` text on `--bg` or `--panel` at a contrast ratio of at least 4.5:1.
25. THE Haunt_Toggle SHALL NOT use scanlines, noise, blur, glow animation or any other haunt effect on its own options or text.
26. WHERE the browser reports `prefers-reduced-motion: reduce` or `prefers-contrast: more` and the Stored_Haunt_Choice is not `off`, THE Haunt_Toggle SHALL tell the user that the browser asks for less motion, so the app does not play ambient motion either way.
27. THE Settings_Screen SHALL show the Haunt_Toggle.
28. WHEN `wipeAll()` has finished, THE Haunt_Store SHALL return the Automatic_Haunt_Tier and the Haunt_Attribute SHALL match it, because `wipeAll()` removes `doppel.haunt.v1` together with every other localStorage key that starts with `doppel.`.
29. THE Haunt_Store SHALL keep the Stored_Haunt_Choice only in the browser, and no API route SHALL receive it.
30. THE Haunt_Store SHALL leave the Replacement_Meter, Stats and every replacement counter unchanged, so the Haunt_Tier affects only how the app looks and moves, not what the twin does or what the meter shows.
