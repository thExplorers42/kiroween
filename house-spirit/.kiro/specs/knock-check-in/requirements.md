# Requirements Document

## Status after the December 2026 rebuild

The knock is now shown to the family as "Ask if all is well". The pure rules in `lib/status.ts` (cooldown, timeout, unanswered alert) and the `knock` and `knock_answered` events still hold. The tablet button is replaced by a card on her phone.

## Introduction

In folklore the domovoi knocks to get the family's attention. This feature brings that knock to the House Spirit. A family member who is far away taps Knock on the family dashboard. The spirit on the kitchen machine then says, in the elder's language, that the family member is knocking and asks whether the elder is alright. The huge button on the machine becomes "I am fine" until the elder answers. The elder can answer by tapping the button or by saying "yes, I am fine".

When the elder answers, the family gets a Web Push notification and the dashboard shows the time of the reply. If nobody answers within a tunable time (default 15 minutes, range 5 to 60) while the machine is online, the dashboard shows a watch alert "No answer to your knock" and sends one push.

Only events are stored (`knock`, `knock_answered`). No audio and no conversation text is stored. A family can knock at most once every 5 minutes. The feature works in the demo household without a microphone.

The knock is a nudge between family members. It is not a medical device or an emergency service.

## Glossary

- **Knock**: a request from the family, stored as a `knock` event, that asks the elder to confirm they are fine.
- **Knock_Service**: the server code that accepts knocks and answers (`app/api/household/[code]/knock/route.ts`, the events route, `lib/store.ts`, `lib/push.ts`).
- **Status_Engine**: the pure functions in `lib/status.ts` that take plain data and a `now` argument and compute knock state, cooldown, and alerts.
- **Device**: the grandparent screen at `/home/[code]`, made of `components/machine/Device.tsx` and `components/machine/Machine.tsx`.
- **Dashboard**: the family screen at `/family/[code]`.
- **Spirit**: the language-specific persona that speaks on the Device (Hob, Rakhwala, Duende, Domowik).
- **Big_Button**: the single huge button on the Device.
- **Relation**: one of the existing `Relation` values (daughter, son, granddaughter, grandson, niece, nephew, friend, family).
- **Pending_Knock**: the most recent Knock that has no `knock_answered` event and is younger than the Knock_Window.
- **Knock_Window**: 120 minutes. After this time an unanswered Knock is expired and no longer prompts the elder.
- **Knock_Timeout**: the household setting `knock_timeout_min`, an integer from 5 to 60, default 15.
- **Knock_Cooldown**: 5 minutes (300 seconds) between two Knocks for one household.
- **Device_Online**: a non-family event (heartbeat, voice, chat, wake, dose or answer) was recorded within the last 10 minutes, as already defined by `ONLINE_MIN` in `lib/status.ts`.
- **Fine_Phrase**: a per-language phrase that means "I am fine", matched by keyword in `lib/i18n.ts`.
- **Notifier**: the code in `lib/push.ts` that sends Web Push and deduplicates through `alerts_sent`.

## Requirements

### Requirement 1: Family sends a knock

**User Story:** As a family member who lives far away, I want to tap Knock on the dashboard, so that the spirit gets my parent's attention and I can learn whether they are alright.

#### Acceptance Criteria

1. WHEN a family member submits a Knock with a sender name of 1 to 40 characters and a valid Relation, THE Knock_Service SHALL store a `knock` event containing the sender name and the Relation, timestamped with the household clock.
2. IF the request body is not valid JSON, or the sender name is empty or longer than 40 characters, or the Relation is not in the Relation list, THEN THE Knock_Service SHALL respond with HTTP 400 and `{ error }` and store no event.
3. IF the household code does not match a household, THEN THE Knock_Service SHALL respond with HTTP 404 and store no event.
4. WHEN the Knock_Service accepts a Knock, THE Dashboard SHALL show "Knock sent at {local time}. Waiting for a reply."
5. WHILE the Device is not online and a Knock is accepted, THE Dashboard SHALL show that the machine is offline and that the Spirit will say the knock when the machine reconnects, as long as the Knock is inside the Knock_Window.
6. IF the Knock request fails because of a network error, THEN THE Dashboard SHALL show a plain message and keep the Knock button enabled.
7. THE Dashboard SHALL show the note "A knock is not an emergency service. Reminders do not replace a carer or medical advice." next to the Knock button.

### Requirement 2: Knock rate limit

**User Story:** As an elder, I want the family not to knock again and again, so that the house stays calm.

#### Acceptance Criteria

1. IF the latest `knock` event of the household is less than 300 seconds older than the household clock, THEN THE Knock_Service SHALL respond with HTTP 429, `{ error, retryAfterSec }`, and store no event.
2. WHEN the latest `knock` event of the household is 300 seconds or more older than the household clock, THE Knock_Service SHALL accept a new Knock.
3. THE Status_Engine SHALL compute the cooldown from the stored `knock` events and a `now` argument, so that the limit holds across serverless instances.
4. WHILE the Knock_Cooldown is active, THE Dashboard SHALL disable the Knock button and show the remaining time.
5. WHEN the Knock_Cooldown ends, THE Dashboard SHALL enable the Knock button without a page reload.
6. WHEN the first Knock of a household is submitted, THE Knock_Service SHALL accept it regardless of earlier events.

### Requirement 3: The spirit announces the knock

**User Story:** As an elder, I want the spirit to tell me who is knocking, so that I know the family is thinking of me.

#### Acceptance Criteria

1. WHEN the Device is awake and idle and the household state contains a Pending_Knock, THE Spirit SHALL speak the knock line within 30 seconds of the Knock being recorded.
2. THE Spirit SHALL speak the knock line in the household language, with the sentence pattern "{Relation} {Name} is knocking. Are you alright? Press the big button if you are fine." localized for en, hi, es, and pl through `lib/i18n.ts`.
3. WHEN the Spirit speaks the knock line, THE Device SHALL show the same text as the caption.
4. WHILE a Pending_Knock exists, THE Device SHALL repeat the knock line every 2 minutes, with at most 3 announcements per Knock.
5. WHILE the Device is asleep and a Pending_Knock exists, THE Device SHALL show the knock line as text on the wake overlay.
6. WHEN the elder wakes the Device while a Pending_Knock exists, THE Spirit SHALL speak the greeting and then the knock line.
7. WHEN the Spirit has finished a knock announcement, THE Device SHALL open one listening turn, the same as pressing Talk.
8. IF text to speech through the server is unavailable, THEN THE Device SHALL speak the knock line with the browser speech synthesis at rate 0.9 and keep the text on screen.
9. IF the listening turn cannot start because the microphone is unavailable, THEN THE Device SHALL keep the Big_Button as the way to answer and SHALL NOT show an error.

### Requirement 4: The big button becomes "I am fine"

**User Story:** As an elder with shaky hands, I want one huge button to say I am fine, so that I do not need to learn anything new.

#### Acceptance Criteria

1. WHILE a Pending_Knock exists, THE Big_Button SHALL show the label "I am fine" in the household language, and this label SHALL take priority over "I took it" and "Talk".
2. THE Big_Button SHALL use these labels: en "I am fine", hi "मैं ठीक हूँ", es "Estoy bien", pl "Wszystko w porządku".
3. WHEN the elder taps the Big_Button while a Pending_Knock exists, THE Device SHALL post a `knock_answered` event with `via` set to `button`.
4. WHEN the Knock_Service accepts the answer, THE Spirit SHALL thank the elder in the household language and say that the family will be told.
5. WHEN the Pending_Knock is answered or expires, THE Big_Button SHALL return to "I took it" if a dose is due, and to "Talk" otherwise.
6. IF posting the answer fails because of a network error, THEN THE Spirit SHALL say the offline line from `lib/i18n.ts` and THE Big_Button SHALL stay "I am fine".
7. WHILE a Pending_Knock exists, THE Device SHALL show the hint text "{Relation} {Name} is knocking" under the label, and the Machine SHALL show the word KNOCK on the LCD line.
8. WHILE the user agent reports reduced motion, THE Machine SHALL show the knock cue without animation.

### Requirement 5: Answering by voice

**User Story:** As an elder, I want to say "yes, I am fine" out loud, so that I can answer without finding the button.

#### Acceptance Criteria

1. WHILE a Pending_Knock exists, WHEN the transcript of a Talk turn matches a Fine_Phrase of the household language, THE Device SHALL post a `knock_answered` event with `via` set to `voice`, and SHALL NOT send that turn to the chat route.
2. THE Fine_Phrase lists SHALL cover at least: en "i am fine", "i'm fine", "i am ok", "i'm alright", "yes i am fine"; hi "ठीक हूँ", "मैं ठीक हूँ", "theek hoon"; es "estoy bien", "todo bien", "sí, estoy bien"; pl "wszystko dobrze", "wszystko w porządku", "jestem cała i zdrowa", "dobrze się czuję".
3. IF the transcript contains a negation before the Fine_Phrase (for example "not fine", "no estoy bien", "ठीक नहीं", "nie jest dobrze"), THEN THE Device SHALL NOT answer the Knock.
4. IF the transcript contains a help phrase recognised by `saysHelp`, THEN THE Device SHALL handle the turn as a help request and SHALL NOT answer the Knock.
5. WHILE no Pending_Knock exists, WHEN the transcript contains a Fine_Phrase, THE Device SHALL treat the turn as an ordinary chat turn.
6. WHEN the transcript of a Talk turn matches any Fine_Phrase list, THE Device SHALL match using the household language list and the English list.
7. WHERE the Azure speech to text service is unavailable, THE Device SHALL transcribe with the browser SpeechRecognition and apply the same Fine_Phrase matching.
8. THE Device SHALL NOT store or log the transcript.

### Requirement 6: Answer is recorded and the family is told

**User Story:** As a family member, I want to be told when my parent answers, so that I can stop worrying.

#### Acceptance Criteria

1. WHEN the Knock_Service receives `knock_answered` and a Pending_Knock exists, THE Knock_Service SHALL store a `knock_answered` event containing the Pending_Knock id and `via`.
2. WHEN a `knock_answered` event is stored, THE Notifier SHALL send one Web Push with the title "{Elder} says they are fine" and a body that states the time of the reply, deduplicated by the `alerts_sent` key `knock_answered:<knockId>`.
3. THE Notifier SHALL word the push in a gender-neutral way, without "he", "she", "him", or "her".
4. WHEN the Dashboard loads the state after a reply, THE Dashboard SHALL show "Replied at {local time}" and whether the reply came by button or by voice.
5. IF the Knock_Service receives `knock_answered` and no Pending_Knock exists, THEN THE Knock_Service SHALL respond with HTTP 200 and `answered: false`, store no event, and send no push.
6. IF the Knock_Service receives a second `knock_answered` for a Knock that is already answered, THEN THE Notifier SHALL send no second push.
7. IF Web Push is not configured or the household has no subscription, THEN THE Dashboard SHALL still show the reply time.
8. IF `via` is not `button` or `voice`, THEN THE Knock_Service SHALL store `via` as `button`.

### Requirement 7: No answer to the knock

**User Story:** As a family member, I want a watch alert when my knock goes unanswered, so that I can call my parent.

#### Acceptance Criteria

1. WHEN a Pending_Knock is at least Knock_Timeout minutes old and the Device is online, THE Status_Engine SHALL return a watch alert with the title "No answer to your knock" and `push` set to true.
2. WHILE a Pending_Knock is younger than Knock_Timeout minutes, THE Status_Engine SHALL return no knock alert.
3. WHILE the Device is not online, THE Status_Engine SHALL return no knock alert, and the existing offline alert SHALL remain the signal for an unreachable machine.
4. WHEN the Device comes back online while the Pending_Knock is still inside the Knock_Window and unanswered, THE Status_Engine SHALL return the "No answer to your knock" alert if the Pending_Knock is at least Knock_Timeout minutes old.
5. WHEN the "No answer to your knock" alert is first evaluated, THE Notifier SHALL send one Web Push, deduplicated by the `alerts_sent` key `knock_unanswered:<knockId>`.
6. WHEN the elder answers a Knock that has an active "No answer to your knock" alert, THE Status_Engine SHALL stop returning that alert.
7. WHEN a Pending_Knock is older than the Knock_Window, THE Status_Engine SHALL mark it expired, return no knock alert, and THE Device SHALL stop prompting the elder.
8. WHEN a newer Knock is stored, THE Status_Engine SHALL consider only the newest Knock.
9. THE Status_Engine SHALL set the house mood to at least "watch" while the "No answer to your knock" alert is active.
10. THE Status_Engine SHALL treat a Knock as unanswered exactly at Knock_Timeout minutes, and as not yet unanswered at Knock_Timeout minutes minus 1 second.

### Requirement 8: Tunable timeout

**User Story:** As a family member, I want to choose how long to wait for an answer, so that the alert matches my parent's habits.

#### Acceptance Criteria

1. THE Knock_Service SHALL store `knock_timeout_min` on the household with a default of 15.
2. WHEN a PATCH request carries `knockTimeoutMin` that is an integer from 5 to 60, THE Knock_Service SHALL save it.
3. IF `knockTimeoutMin` is not an integer or is outside 5 to 60, THEN THE Knock_Service SHALL respond with HTTP 400 and `{ error }` and leave the stored value unchanged.
4. THE Dashboard SHALL show the rule as the sentence "Alert me if a knock is not answered within {N} minutes" in the alert rules card, and save it the same way as the other rules.
5. WHEN the schema is applied to a database with existing households, THE Knock_Service SHALL give those households a Knock_Timeout of 15 without data loss.
6. THE in-memory store SHALL return the same default and apply the same bounds as the Neon store.

### Requirement 9: Privacy and storage

**User Story:** As an elder's family, we want the knock to leave only a small trace, so that trust in the product holds.

#### Acceptance Criteria

1. THE Knock_Service SHALL store knocks only as `knock` events with `{ fromName, relation }` and answers only as `knock_answered` events with `{ knockId, via }`.
2. THE Knock_Service SHALL NOT store audio, transcripts, or spirit replies for the knock flow.
3. THE Knock_Service SHALL NOT write request bodies, sender names, or push endpoints to logs.
4. THE `.kiro/steering/privacy.md` event table SHALL list `knock` and `knock_answered` with a reason that neither reveals anything the elder said.
5. THE Status_Engine SHALL exclude `knock` events from the last-seen calculation, so that a family tap does not make the machine look online.
6. THE Knock_Service SHALL delete `knock` and `knock_answered` events under the existing event retention.

### Requirement 10: Demo household

**User Story:** As a judge, I want to try the knock in the demo without a microphone or an account, so that I see the whole loop in under 30 seconds.

#### Acceptance Criteria

1. WHEN a demo household receives a Knock from the Dashboard, THE Knock_Service SHALL handle it exactly as for a real household.
2. WHILE the household is a demo household, THE Device SHALL show a demo control "Pretend I said I am fine" that posts a `knock_answered` event with `via` set to `voice`, with no microphone.
3. WHILE the household is a demo household and a Pending_Knock exists, THE Dashboard SHALL show a demo control that moves the household clock forward by 20 minutes and records a heartbeat at the new time.
4. WHEN a demo visitor uses the clock control with a Knock_Timeout of 15 and an unanswered Knock, THE Dashboard SHALL show the "No answer to your knock" alert.
5. IF a non-demo household requests the clock control, THEN THE Knock_Service SHALL respond with HTTP 403.
6. WHEN a demo visitor taps the Big_Button while a Pending_Knock exists, THE Knock_Service SHALL record the answer and the Dashboard SHALL show the reply time.

### Requirement 11: Offline fallbacks and store parity

**User Story:** As an elder, I want the knock to work even when the internet or the AI is down, so that the family can still reach me.

#### Acceptance Criteria

1. WHERE `AZURE_AI_KEY` is missing, THE Device SHALL still speak the knock line, show the Big_Button as "I am fine", and accept a tap.
2. THE Knock_Service SHALL use only fixed lines from `lib/i18n.ts` for the knock flow and SHALL NOT call the chat route to produce them.
3. WHERE `DATABASE_URL` is missing, THE in-memory store SHALL provide the same knock, answer, cooldown, alert, and timeout behavior as the Neon store.
4. IF the answer request fails after a tap, THEN THE Device SHALL keep the Pending_Knock and accept another tap.
5. IF two answers arrive at the same time, THEN THE Notifier SHALL send one push.

### Requirement 12: Language, tone, and accessibility

**User Story:** As an elder, I want the knock to feel warm and clear in my own language, so that I am not frightened.

#### Acceptance Criteria

1. THE Spirit lines for the knock SHALL exist in en, hi, es, and pl in `lib/i18n.ts`, and a parity test SHALL fail when any language lacks a key.
2. THE Hindi strings SHALL be written in Devanagari.
3. THE Spirit lines SHALL be free of scolding, fright, and any mention of data, servers, or recording.
4. THE Device SHALL keep the Big_Button at its current size, touch target, and contrast, and SHALL show the changed state through the label as well as colour.
5. THE Spirit SHALL address the elder with the respectful register of each station and SHALL avoid gendered verb forms for the elder.
