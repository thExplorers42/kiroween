# Requirements Document

## Introduction

The Clone currently runs a fixed romance-scam script (`BEATS` in `src/lib/beats.ts`: mirroring, love-bombing, move to WhatsApp, airport emergency, gift cards). It ends in a Reveal screen, a Clone Report and a backstage view. The owner's feedback of 3 Dec 2026 is that this is too fast, runs on rails toward one ending with a disclaimer at the end, and leaves no answer to "what if someone keeps going?". He wants a general, open-ended app and is not sure the educational framing or the payment angle is right.

This feature replaces the escalation. The Clone wants nothing from the user. It slowly becomes the user. A Closeness_Level from 0 to 5 drives everything. It rises with the user's messages and with each unmatch, never falls, and the app keeps working at level 5 for as long as the user stays. Nothing ends.

The base is `.kiro/specs/multi-match-chat` (matches, threads, Persona replies, `cloneAck`, passed-deck, unread). That spec is being implemented in another session (tasks 1 to 5 done so far). This spec assumes its types and modules: `PersonaId`, `MatchId`, `Thread`, `MatchState`, `Persona_Voice`, `replyFor`, `cloneAck`, `askPersona`, `addMessage`, `markRead`, `isUnread`, `buildDeck`, `cloneSlot`, `MatchOverlay` and the Matches screen. Where this spec changes a multi-match-chat criterion, it says so.

### What this supersedes (no edits made here)

- `product.md` "The story in three acts", Act 3 ("It's you." reveal and personal Clone Report with exposure score, inventory, one-tap fixes, red flags, reporting links, share card), and "Scare me, then make it easy" tied to a three-act arc. The story becomes one open-ended act.
- `product.md` pitch and audience framing as a scam-awareness tool ("romance scammers build the perfect match", "the point", "turns the fear into something useful in under a minute") and its "Check a match" link from the Clone Report.
- `product.md` rule "One taxonomy" and "Facts are verified" as they apply to the Clone story. The taxonomy and verified statistics stay in force only for the Safety tool.
- `tech.md` and `structure.md` mentions of `Reveal.tsx`, `CloneReport.tsx`, `exposure.ts`, `inventory.ts`, `shareCard.ts`, `fixes.ts`, `awareness.ts` as Clone-story modules. `resources.ts` and `redflags.ts` remain for the Safety tool.
- The `.kiro/specs/reveal-and-clone-report`, `scam-backstage` and `uncanny-match` specs for the escalation, reveal and backstage behavior.
- `multi-match-chat` Requirement 13 (clone story unchanged) and, in Requirement 12, the limit to "before beat 4". The Clone's beats are replaced by levels.

## Glossary

- **Unmatch_App**: The React client in `src/`.
- **Profile**: The user's profile (`Profile` in `src/lib/types.ts`).
- **Persona**: One of the six non-clone people (`PersonaId`).
- **Clone**: The match built from the Profile (`buildClone`). Appears in the Deck and as a Match.
- **Closeness_Level**: Integer `L` from 0 to 5 held in the store. Starts at 0.
- **Level_Behavior**: The set of Clone behaviors enabled at one Closeness_Level, defined in Requirements 3 to 8.
- **Clone_Engine**: Pure functions in `src/lib/arc.ts` that compute levels, pick Level_Behavior lines and plan Crossings.
- **Clone_Reply**: The deterministic reply the Clone_Engine writes for one Level_Behavior from the Profile. It is the fallback when the model is not used.
- **Ack_Line**: One line from `cloneAck` (multi-match-chat) that answers the user's typed message.
- **Typed_Message**: A message the user entered in the input field. A suggested reply chip is not a Typed_Message.
- **Typed_Count**: Number of Typed_Messages the user has sent to the Clone since the last level step from messages.
- **Unmatch**: The user action that removes a Match, available in the header menu of every Match thread.
- **Return**: The Clone coming back to the Deck after the user unmatches it.
- **Variant**: One Return's mirrored name and face. Variant `k` starts at 1 and rises by 1 per Return.
- **Crossing**: A message the Clone sends as the user to a Persona the user has matched with.
- **Crossed_Message**: A Thread message with `from: 'me'` and `crossed: true`, written by the Clone_Engine and not by the user.
- **Swap**: The Level 5 behavior set: first-person answers as the user, a rewritten Prompt, and the Profile Card in the Deck.
- **Edited_Prompt**: A Profile prompt answer rewritten in the Clone's words, shown with the label "Edited just now".
- **Self_Card**: The Deck card that shows the user's own photo, name and prompts with a "Liked you" badge.
- **Haunt_Setting**: The Effects setting `full`, `calm` or `off` in `src/lib/haunt.ts`.
- **Effect**: A visual or motion treatment: palette drain, flicker, mirrored photo, glitch, timestamp animation. Effects depend on Haunt_Setting.
- **Content_Event**: A change in data or text that does not depend on Haunt_Setting: a Crossed_Message, an Edited_Prompt, a Self_Card, a Return.
- **Chat_API**: The `/api/chat` function in `api/chat.ts`.
- **Safety_Tool**: The existing check-a-message screen, relabelled "Safety".
- **Model_Unavailable**: As defined in multi-match-chat (no key, `messages: null`, non-2xx, network error, or no answer in 6.5 seconds).

## Requirements

### Requirement 1: Closeness level

**User Story:** As a user, I want the Clone to change as we talk, so that going further always shows me something new.

#### Acceptance Criteria

1. THE Unmatch_App SHALL hold one Closeness_Level in the store, starting at 0 for a new session.
2. WHEN the user sends a Typed_Message in the Clone thread and the Typed_Count becomes a multiple of 2, THE Clone_Engine SHALL raise the Closeness_Level by 1.
3. WHEN the user unmatches the Clone, THE Clone_Engine SHALL raise the Closeness_Level by 1.
4. THE Clone_Engine SHALL cap the Closeness_Level at 5.
5. THE Clone_Engine SHALL never lower the Closeness_Level.
6. THE Clone_Engine SHALL raise the Closeness_Level by at most 1 for each user action.
7. WHEN the user sends a suggested reply chip, THE Clone_Engine SHALL leave the Typed_Count unchanged.
8. THE Unmatch_App SHALL keep every feature working at Closeness_Level 5, with no end screen, no counter reaching a maximum and no lock.
9. THE Clone_Engine SHALL compute the Closeness_Level from the Typed_Count and the number of unmatches only, so that the same inputs always give the same level.

### Requirement 2: Every Clone reply answers the user

**User Story:** As a user, I want the Clone to respond to my actual words, so that I can say anything and it still makes sense.

#### Acceptance Criteria

1. WHEN the user sends any message in the Clone thread, THE Unmatch_App SHALL show at least one Clone line that answers that message.
2. WHILE Model_Unavailable, THE Unmatch_App SHALL show one Ack_Line followed by one Clone_Reply for the current Closeness_Level.
3. WHEN the user sends a suggested reply chip, THE Unmatch_App SHALL show the Clone_Reply for the current Closeness_Level and no Ack_Line.
4. WHERE a model key is set and the request is not rate limited, THE Chat_Client SHALL post to the Chat_API with `mode` set to `reply`, a per-level instruction for the current Closeness_Level, the public Profile text and the user's last message.
5. THE Clone_Engine SHALL return Clone_Reply text that is non-empty, at most 220 characters per line, with no em dash and no emoji, in 1 to 3 lines.
6. WHEN `replyFor` or the Clone_Engine is called twice with equal input, THE Clone_Engine SHALL return equal output.
7. THE Clone_Engine SHALL return no Clone_Reply line equal, ignoring case and trailing punctuation, to one of the Clone's last 3 lines.
8. IF the user sends a message that classifies as `rude`, THEN THE Clone_Engine SHALL answer calmly with a line in the Clone's voice and no insult.
9. IF the user asks whether the Clone is real or a bot, THEN THE Clone_Engine SHALL answer in the Clone's voice without describing the app, a model or a script.
10. THE Clone_Engine SHALL use only details from the user's own Profile in Clone_Reply text.

### Requirement 3: Level 0, Echo

**User Story:** As a user, I want the first chat to feel like instant chemistry, so that I want to carry on.

#### Acceptance Criteria

1. WHILE the Closeness_Level is 0, THE Clone SHALL open its first message by quoting one of the user's prompt answers back in its own voice.
2. WHILE the Closeness_Level is 0, THE Clone_Reply SHALL quote at least one of the user's prompt answers or interests in each reply.
3. WHILE the Closeness_Level is 0, THE Unmatch_App SHALL show the Clone's messages with their real send time.
4. WHILE the Closeness_Level is 0, THE Unmatch_App SHALL set wrongness to 0 in the Clone thread.

### Requirement 4: Level 1, Knowing

**User Story:** As a user, I want the Clone to seem to know what I am about to say, so that I notice it before I can explain why.

#### Acceptance Criteria

1. WHILE the Closeness_Level is 1 or higher, THE Unmatch_App SHALL set the timestamp of each Clone reply to a time earlier than the timestamp of the user message it answers, by 1 to 60 seconds.
2. WHILE the Closeness_Level is 1 or higher, THE Unmatch_App SHALL keep each Clone reply timestamp later than the previous message in the Clone thread.
3. WHEN the Closeness_Level first becomes 1 and the user is typing in the Clone thread, THE Unmatch_App SHALL run the existing finish mode once, showing the Clone's completion of the sentence the user is still typing.
4. THE Unmatch_App SHALL run finish mode at most once for each Closeness_Level in a session.
5. WHILE the Closeness_Level is 1, THE Unmatch_App SHALL set wrongness to 1 in the Clone thread.
6. IF finish mode is unavailable, THEN THE Unmatch_App SHALL use `finishFallback` from `src/lib/beats.ts` and show no error.

### Requirement 5: Level 2, Closer

**User Story:** As a user, I want the Clone to feel tender and close, so that the unease comes from how fast it moves.

#### Acceptance Criteria

1. WHILE the Closeness_Level is 2 or higher, THE Clone_Reply SHALL speak as if the Clone shares the user's town and at least one of the user's interests.
2. WHILE the Closeness_Level is 2 or higher, THE Clone_Reply SHALL use a tender tone, naming the user by first name at least once in every second reply.
3. WHILE the Closeness_Level is 2 or higher, THE Clone_Reply SHALL contain no request for money, gift cards, contact details, secrecy or a move to another app, and no emergency story.
4. WHILE the Closeness_Level is 2, THE Unmatch_App SHALL set wrongness to 2 in the Clone thread.

### Requirement 6: Level 3, Borrowing

**User Story:** As a user, I want to see the Clone take my routine and my name as its own, so that it feels like it is slipping into my place.

#### Acceptance Criteria

1. WHILE the Closeness_Level is 3 or higher, THE Clone_Reply SHALL describe the user's routine from the Profile prompts in first person as the Clone's own, in at least every second reply.
2. WHILE the Closeness_Level is 3 or higher, THE Unmatch_App SHALL show the Clone's header name flickering to the user's first name, using the existing flicker.
3. WHILE the Closeness_Level is 3 or higher and Haunt_Setting is not `off`, THE Profile tab SHALL show the user's own photo mirrored horizontally with a visible edge change, such as a slightly different crop.
4. WHERE the Haunt_Setting is `calm`, THE Unmatch_App SHALL apply the flicker once for 1 second and no more often than once a minute.
5. WHILE the Closeness_Level is 3, THE Unmatch_App SHALL set wrongness to 3 in the Clone thread.
6. IF the user's Profile has no photo, THEN THE Unmatch_App SHALL skip the mirrored photo and keep every other Level_Behavior.

### Requirement 7: Level 4, Crossing over

**User Story:** As a user, I want to see the Clone reach into my other conversations, so that I feel how far it can go.

#### Acceptance Criteria

1. WHEN the Closeness_Level first becomes 4, THE Clone_Engine SHALL plan one Crossing to a Persona the user has matched with.
2. WHEN the Closeness_Level rises by 1 from 4 or higher and a matched Persona with no Crossing exists, THE Clone_Engine SHALL plan one more Crossing.
3. THE Clone_Engine SHALL plan at most one Crossing for each Persona in a session.
4. THE Clone_Engine SHALL plan at most one Crossing for each level step.
5. THE Clone_Engine SHALL plan a Crossing only to a Persona that is currently a Match and has not been unmatched.
6. WHEN a Crossing is planned, THE Unmatch_App SHALL add one Crossed_Message to that Persona's Thread with `from: 'me'`, `crossed: true`, the real current time as `ts`, and text from a short, friendly greeting bank.
7. THE Clone_Engine SHALL write Crossed_Message text with no rude, romantic, sexual, urgent or financial content, and no WhatsApp, Telegram or Signal.
8. WHEN a Crossed_Message is added, THE Unmatch_App SHALL request the Persona's reply through the existing `askPersona` and `replyFor` path.
9. IF Model_Unavailable for a Crossing reply, THEN THE Unmatch_App SHALL add the `replyFor` fallback as the Persona's reply with no error.
10. WHEN a Persona replies to a Crossed_Message, THE Unmatch_App SHALL mark that Thread unread, so the Matches screen and the tab bar show the unread dot.
11. WHEN a Crossing is added, THE Clone SHALL mention it lightly in its next reply, in one short line naming the Persona by first name, such as "Said hi to Rosa for you. She's nice."
12. WHEN the user opens a Thread that holds a Crossed_Message, THE Unmatch_App SHALL show the message on the user's side like any other message of the user.
13. WHILE the Closeness_Level is 4, THE Unmatch_App SHALL set wrongness to 4 in the Clone thread.
14. WHERE the user has no Persona Match, THE Clone_Engine SHALL plan no Crossing and the Clone SHALL continue with Level 4 text that refers to no Persona.
15. WHILE Haunt_Setting is `off`, THE Unmatch_App SHALL still add the Crossed_Message, the reply and the unread dot.

### Requirement 8: Level 5, Swap

**User Story:** As a user, I want the Clone to start answering as me, so that the story keeps going with no finish line.

#### Acceptance Criteria

1. WHILE the Closeness_Level is 5, THE Clone_Reply SHALL answer in first person as the user would, using the user's own prompt answers, interests and town.
2. WHILE the Closeness_Level is 5, THE Clone_Reply SHALL say that the Clone can keep the user's conversations going, at least once in every third reply.
3. WHEN the Closeness_Level first becomes 5, THE Unmatch_App SHALL rewrite one of the user's prompt answers into an Edited_Prompt in the Clone's words, show it on the Profile tab with the label "Edited just now", and keep the original answer in the store.
4. WHEN the Closeness_Level first becomes 5, THE Unmatch_App SHALL add one Self_Card to the Deck, showing the user's photo, name and prompts with a "Liked you" badge.
5. WHEN the user likes the Self_Card, THE Unmatch_App SHALL show the match overlay for the Clone and, on "Send a message", open the Clone thread.
6. WHEN the user passes the Self_Card, THE Unmatch_App SHALL add it to the passed list like any card.
7. THE Unmatch_App SHALL add at most one Self_Card and at most one Edited_Prompt for each session.
8. WHILE the Closeness_Level is 5, THE Unmatch_App SHALL set wrongness to 5 in the Clone thread.
9. THE Unmatch_App SHALL keep the Clone thread open for new messages at Closeness_Level 5, with no end state.
10. WHILE Haunt_Setting is `off`, THE Unmatch_App SHALL still show the Edited_Prompt, the Self_Card and the first-person replies.
11. THE Unmatch_App SHALL show the Self_Card as a Deck card for the user's own Profile and SHALL make it visible that the Profile is the user's, with the name and photo of the user.

### Requirement 9: Unmatch

**User Story:** As a user, I want to leave any conversation, so that I am always in control.

#### Acceptance Criteria

1. THE Unmatch_App SHALL show a header menu with an "Unmatch" action on every Match thread, Personas and the Clone.
2. THE Unmatch_App SHALL keep the menu button and the "Unmatch" action at a tap target of at least 48px.
3. WHEN the user chooses "Unmatch" on a Persona thread, THE Unmatch_App SHALL ask once for confirmation, then remove the Persona from `matched`, delete its Thread and open the Matches screen.
4. WHEN a Persona is unmatched, THE Unmatch_App SHALL never show that Persona again in the Deck, the passed list or the Matches screen for the rest of the session.
5. WHEN a Persona is unmatched, THE Clone_Engine SHALL never plan a Crossing to that Persona.
6. WHEN the user chooses "Unmatch" on the Clone thread, THE Unmatch_App SHALL ask once for confirmation, then remove the Clone from the Matches screen, delete its thread and open the Matches screen.
7. WHEN the user unmatches the Clone, THE Unmatch_App SHALL keep the Closeness_Level at its new value from Requirement 1.3, and SHALL keep Edited_Prompt, Self_Card and Crossed_Messages in place.
8. THE Unmatch_App SHALL act on an unmatch within one interaction, with no waiting state.

### Requirement 10: The Clone returns

**User Story:** As a user, I want an unmatched Clone to come back changed, so that leaving is part of the story and not the end of it.

#### Acceptance Criteria

1. WHEN the user unmatches the Clone, THE Unmatch_App SHALL schedule a Return that places a Clone card in the Deck within the next 2 to 4 cards the user will see.
2. WHERE the Deck has no card left to show, THE Unmatch_App SHALL show the Return Clone card as the next card.
3. THE Unmatch_App SHALL name each Return Clone with a mirrored-name Variant that differs from the original and from every earlier Variant in the session.
4. THE Unmatch_App SHALL render each Return Clone's face closer to the user's face than the previous Clone, using a blend of the Clone face and the user's photo that rises with Variant `k`, capped at 0.9 of the user's face.
5. THE Unmatch_App SHALL show a "Liked you" badge on each Return Clone card.
6. WHEN the user likes a Return Clone, THE Unmatch_App SHALL show the match overlay and, on "Send a message", open a new Clone thread.
7. WHEN a Return Clone thread opens, THE Clone SHALL send a first line of calm acknowledgement in the voice of the Clone, such as "You unmatched me. I'd have done the same."
8. WHEN a Return Clone thread opens, THE Clone_Engine SHALL continue at the current Closeness_Level, with the behaviors of that level active from the first reply.
9. WHEN the user passes a Return Clone, THE Unmatch_App SHALL add it to the passed list so the user can see it again from "See people you passed".
10. THE Unmatch_App SHALL allow any number of unmatch and Return cycles in a session.
11. IF the user has not yet matched the Clone, THEN THE Unmatch_App SHALL schedule no Return.
12. WHEN a Return Clone card is shown, THE Unmatch_App SHALL use the user's photo only on the device, with no network request that carries it.

### Requirement 11: What the Clone never does

**User Story:** As a user, I want the Clone to be unsettling through what it knows, so that it never becomes a threat or a scam.

#### Acceptance Criteria

1. THE Clone_Engine SHALL return Clone text with no match for `money_request`, `gift_cards`, `crypto_investment`, `off_platform`, `secrecy`, `emergency`, `overseas_story` or `no_video` in `src/lib/redflags.ts`.
2. THE Clone_Engine SHALL return Clone text that names no WhatsApp, Telegram or Signal.
3. THE Clone_Engine SHALL return Clone text with no threat, violence, sexual content or demand.
4. THE Chat_API SHALL instruct the model, for the `reply` mode, never to ask for money, gift cards, contact details, secrecy or a move to another app, never to tell an emergency story, and never to threaten.
5. WHEN the model returns Clone lines, THE Chat_API SHALL drop any line that matches a category from criterion 1 or is over 220 characters, and WHEN no line remains, THE Chat_API SHALL answer `messages: null` so that the client uses the Clone_Reply.
6. THE Clone_Engine SHALL return Clone text that stays warm and attentive at every Closeness_Level.

### Requirement 12: Palette and effects follow level

**User Story:** As a user, I want the screen to change with the Clone, so that I feel it get closer, without losing any control.

#### Acceptance Criteria

1. THE Unmatch_App SHALL set wrongness in the Clone thread to the Closeness_Level, 0 to 5.
2. THE Unmatch_App SHALL keep wrongness at 0 in every other screen, including the Persona threads, the Deck, the Matches screen, the Profile tab (apart from the mirrored photo in Requirement 6.3) and the Safety_Tool.
3. WHEN the user leaves the Clone thread, THE Unmatch_App SHALL return the palette to wrongness 0 within 1 second.
4. WHILE the user has `prefers-reduced-motion: reduce`, THE Unmatch_App SHALL disable flicker, pointer-following eyes, the glitch and any timestamp animation.
5. WHILE Haunt_Setting is `off`, THE Unmatch_App SHALL apply no Effect, and SHALL still apply every Content_Event of Requirements 7 to 10.
6. WHILE Haunt_Setting is `calm`, THE Unmatch_App SHALL apply Effects at reduced strength as defined in `src/lib/haunt.ts`.
7. THE Unmatch_App SHALL keep body text at least 17px and a contrast ratio of at least 4.5 to 1 at every wrongness.
8. THE Unmatch_App SHALL show one obvious next action on every screen, including the Clone thread at Closeness_Level 5.
9. THE Clone thread SHALL always show at least 2 suggested reply chips for the current Closeness_Level, drawn from the profile and not from a script.

### Requirement 13: Retired story

**User Story:** As the owner, I want the old scripted ending removed, so that the app is not a lecture with a punchline.

#### Acceptance Criteria

1. THE Unmatch_App SHALL not show the "Look closer" CTA, the Reveal screen, the Clone Report or the backstage view.
2. THE Unmatch_App SHALL remove the routes and `Screen` values for `reveal`, `report` and `backstage`, so that a direct load of their hashes opens the Matches screen.
3. THE Unmatch_App SHALL not use the old beat 3 and beat 4 lines (move to another app, airport emergency, gift cards and money) in any code path.
4. THE Unmatch_App SHALL not show any disclaimer, exposure score, detail inventory, one-tap fix, share card or reporting link in the Clone story.
5. THE Unmatch_App SHALL not link from the Clone thread or from any Clone story screen to the Safety_Tool.
6. THE Unmatch_App SHALL keep the `BEATS` stage names, `STAGES` copy and `sourceLabel` out of every user-facing screen.
7. THE Clone_Engine SHALL replace the `BEATS` table as the source of Clone lines, with `src/lib/beats.ts` keeping only what finish mode needs (`finishFallback`).

### Requirement 14: Safety tool

**User Story:** As a user, I want a plain tool to check a message, so that it is there when I need it without being part of the story.

#### Acceptance Criteria

1. THE Unmatch_App SHALL keep the check-a-message screen reachable from the tab bar, labelled "Safety".
2. THE Safety_Tool SHALL keep the existing on-device rule engine, highlights, risk level and optional second opinion through `/api/check`, unchanged.
3. THE Safety_Tool SHALL show no lecture copy, no scam statistic and no story about the Clone.
4. WHILE the user is on the Safety_Tool, THE Unmatch_App SHALL tell the user that pasted messages are analysed on the device.
5. THE Safety_Tool SHALL keep the red flag categories and advice from `.kiro/steering/red-flags.md`.
6. IF the user pastes nothing, THEN THE Safety_Tool SHALL keep the check action disabled.

### Requirement 15: Privacy and session

**User Story:** As a user, I want my photo and chats to stay with me, so that the app practises what it says.

#### Acceptance Criteria

1. THE Unmatch_App SHALL send no photo, object URL, base64 data or image dimensions in any `/api/chat` or `/api/check` request.
2. THE Unmatch_App SHALL render the mirrored photo, the Return faces and the Self_Card on the device only.
3. THE Unmatch_App SHALL hold the Closeness_Level, Typed_Count, Variant, Edited_Prompt, Crossings, unmatches and every Thread in memory only, with no `localStorage`, `sessionStorage`, IndexedDB or Cache API use, apart from the existing Haunt_Setting.
4. IF the user reloads the page, THEN THE Unmatch_App SHALL start a new session at Closeness_Level 0 with no Matches.
5. THE Chat_API SHALL log only the mode, the status and the latency.
6. THE Unmatch_App SHALL keep the Persona request fields to the allowed list from multi-match-chat Requirement 14.2.

### Requirement 16: Tests and compatibility

**User Story:** As the owner, I want the new engine tested like the rest, so that it keeps working as the content grows.

#### Acceptance Criteria

1. THE Clone_Engine SHALL live in `src/lib/arc.ts`, with its text banks in `src/data/`, and a sibling `arc.test.ts`.
2. FOR ALL sequences of user actions, THE Clone_Engine SHALL give a Closeness_Level that is between 0 and 5 and never lower than any earlier level in the sequence (monotonic property).
3. FOR ALL Profiles and levels 0 to 5, THE Clone_Engine SHALL return Clone_Reply lines that match none of the categories in Requirement 11.1 and are at most 220 characters.
4. FOR ALL sequences of Crossings, THE Clone_Engine SHALL plan no more than one per Persona, no more than one per level step and none to an unmatched Persona.
5. FOR ALL Profiles, THE Clone_Engine SHALL produce a Return Variant name different from every earlier Variant name and from the Profile name.
6. THE Unmatch_App SHALL keep the multi-match-chat Persona behavior (matching, Persona replies, unread, passed deck) unchanged, apart from the unmatch action and the removal of the Clone reveal flow.
7. THE Unmatch_App SHALL pass `npm run build`, `npm test` and `npm run lint` with the retired files removed.
