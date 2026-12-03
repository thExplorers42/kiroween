# Requirements Document

## Introduction

Today only the clone can match. Liking any of the six other suggested people does nothing, and the Matches tab can only ever show the clone. Chat works well with the suggested reply chips, but typed text is mostly ignored: the scripted fallback replies the same way whatever the user wrote.

This feature makes Unmatch behave like a real dating app while leaving the horror intact. Other people can match at a believable rate, each has their own voice, every match gets its own thread, and anything the user types gets a sensible reply, with or without a model key. The clone stays hidden inside the deck, still matches when liked, and still runs its escalation to the reveal and Clone Report unchanged.

Relevant existing code: `src/data/sample.ts` (PERSONAS), `src/lib/clone.ts` (`personasFor`, `sharedCount`), `src/lib/beats.ts` (clone beats and `finishFallback`), `src/lib/chatApi.ts` (`askClone`), `src/screens/Discover.tsx`, `src/screens/Chat.tsx`, `src/screens/Chats.tsx`, `src/components/MatchOverlay.tsx`, `src/components/TabBar.tsx`, `src/app/App.tsx` (store), `api/chat.ts` and `api/_shared.ts`.

## Glossary

- **Unmatch_App**: The React client in `src/`.
- **Profile**: The user's profile (`Profile` in `src/lib/types.ts`): name, age, town, job, prompts, interests, photo.
- **Persona**: One of the six non-clone people in `PERSONAS` (sam, lena, arjun, maya, theo, rosa).
- **Clone**: The match built from the user's profile (`buildClone`). Its chat follows the scripted beats in `src/lib/beats.ts`.
- **Deck**: The ordered list of cards shown by the Discover_Screen, made of the six Personas and the Clone.
- **Match**: A Persona or the Clone that has matched with the user.
- **Matching_Engine**: Pure functions in `src/lib/matching.ts` that decide which Personas match and where the Clone sits in the Deck.
- **Match_Score**: A number from 0 to 1.36 for one (Profile, Persona) pair: a seeded hash value from 0 to 1 plus 0.12 for each shared interest, up to 3.
- **Persona_Voice**: Data for one Persona in `src/data/voices.ts`: a short voice description for the model, an `opensChat` flag, prompt keywords, and phrase banks for greeting, what they do, weekend, food, a date idea and a question back.
- **Intent**: One of `greeting`, `how_are_you`, `what_do_you_do`, `where_are_you`, `age`, `interests`, `weekend`, `food_drink`, `about_prompt`, `date_suggestion`, `compliment`, `is_real`, `rude`, `question`, `statement`.
- **Reply_Engine**: Pure functions in `src/lib/replies.ts`: `classify` maps a message to an Intent, and `replyFor` returns the Fallback_Reply.
- **Fallback_Reply**: The deterministic reply from the Reply_Engine, used when the model is unavailable.
- **Chat_API**: The `/api/chat` serverless function in `api/chat.ts`.
- **Chat_Client**: The browser-side request code in `src/lib/chatApi.ts`.
- **Thread**: The ordered messages between the user and one Match, plus its unread state.
- **Matches_Screen**: The Matches tab (`src/screens/Chats.tsx`).
- **Persona_Chat_Screen**: A new screen, `src/screens/PersonaChat.tsx`, that shows one Persona Thread.
- **Chat_Screen**: The existing Clone chat (`src/screens/Chat.tsx`).
- **Discover_Screen**: The swipe deck (`src/screens/Discover.tsx`).
- **Model_Unavailable**: Any of: no model key on the server, the Chat_API answers with `messages: null`, a non-2xx response, a network error, or no answer within 6.5 seconds.
- **Typed_Message**: A message the user entered in the input field, as opposed to one sent by tapping a suggested reply chip.

## Requirements

### Requirement 1: Believable match decisions

**User Story:** As a user, I want only some of the people I like to like me back, so that a match feels earned.

#### Acceptance Criteria

1. WHEN the user likes a Persona, THE Matching_Engine SHALL decide match or no match from the Profile and that Persona alone.
2. THE Matching_Engine SHALL compute the Match_Score of each Persona from a seeded hash of the Profile name, age, interests and the Persona id, plus 0.12 for each interest the Profile shares with that Persona, counting at most 3 shared interests.
3. THE Matching_Engine SHALL return the same decisions every time it receives the same Profile text fields and the same Personas, whatever the photo value.
4. THE Matching_Engine SHALL select at least 2 and at most 4 of the 6 Personas as matching.
5. THE Matching_Engine SHALL select the matching Personas by highest Match_Score, with ties broken by Persona id in ascending order.
6. WHEN the user likes a Persona that does not match, THE Discover_Screen SHALL advance to the next card with no message, as real dating apps do. (Changed in review: a "No match yet" toast tells the user the deck is scripted.)
7. WHEN the user likes a Persona that matches, THE Discover_Screen SHALL show a match overlay naming that Persona with the Persona photo.
8. WHEN the user taps "Send a message" on a Persona match overlay, THE Unmatch_App SHALL open that Persona's Thread.
9. WHEN the user taps "Keep swiping" on a Persona match overlay, THE Discover_Screen SHALL close the overlay and show the next card.

### Requirement 2: Clone placement inside the deck

**User Story:** As a user, I want the strangest match to turn up somewhere in the deck, so that it feels like chance and not a script.

#### Acceptance Criteria

1. THE Matching_Engine SHALL place the Clone in the Deck at a zero-based index of 3, 4 or 5, chosen by a seeded hash of the Profile name and age.
2. THE Matching_Engine SHALL keep the six Personas in their existing relative order when it inserts the Clone.
3. WHEN the user likes the Clone, THE Discover_Screen SHALL show the Clone match overlay and, on "Send a message", open the Chat_Screen.
4. WHEN the user passes the Clone, THE Discover_Screen SHALL add the Clone to the passed list like any Persona, so it can return through "See people you passed" with a "Liked you" badge. (Changed in review: the owner found the card bouncing back "forced".)
5. WHEN the user taps "Keep swiping" on the Clone match overlay, THE Discover_Screen SHALL show the card after the Clone, or the end-of-deck state when no card remains.
6. WHILE the Deck card on top is more than 2 positions before the Clone and the user has not revealed the Clone, THE Unmatch_App SHALL set wrongness to 0.
7. WHILE the Deck card on top is 1 or 2 positions before the Clone and the user has not revealed the Clone, THE Unmatch_App SHALL set wrongness to 1.
8. WHILE the Deck card on top is the Clone or any later card and the user has not revealed the Clone, THE Unmatch_App SHALL set wrongness to 2.

### Requirement 3: Bringing back passed people

**User Story:** As a user, I want a second look at people I passed, so that a swipe is not permanent.

#### Acceptance Criteria

1. WHEN the user passes a Persona, THE Discover_Screen SHALL add that Persona to the passed list.
2. WHEN the user reaches the end of the Deck and the passed list is not empty, THE Discover_Screen SHALL show a primary button labelled "See people you passed".
3. WHEN the user taps "See people you passed", THE Discover_Screen SHALL rebuild the Deck from the passed list in the original Deck order and empty the passed list.
4. WHEN the user likes a Persona from a rebuilt Deck, THE Matching_Engine SHALL apply the same decision as for the first pass.
5. WHEN the user reaches the end of the Deck and the passed list is empty, THE Discover_Screen SHALL show the existing end-of-deck state with a button to open the Matches_Screen.
6. THE Discover_Screen SHALL not add a Persona to the passed list more than once.

### Requirement 4: Persona voices

**User Story:** As a user, I want each person to sound different, so that they feel like individuals.

#### Acceptance Criteria

1. THE Unmatch_App SHALL define one Persona_Voice for each of the six Personas in `src/data/voices.ts`.
2. THE Persona_Voice SHALL contain a voice description of at most 300 characters, an `opensChat` flag, a list of prompt keywords, and at least 4 variants for each of these banks: greeting, what they do, weekend, food, a date idea, and a question back.
3. THE Persona_Voice SHALL contain at least 4 variants for each of the remaining Intents that the Reply_Engine answers from the voice.
4. THE Persona_Voice SHALL set `opensChat` to true for exactly 3 of the 6 Personas.
5. THE Persona_Voice variants SHALL contain no em dashes, no emoji and no URLs.
6. THE Persona_Voice variants SHALL be written in the Persona's own voice and refer to the Persona's own job, prompt answer and interests.
7. THE Persona_Voice SHALL be stored in `src/data/voices.ts`, not inline in JSX.

### Requirement 5: Personas that open the chat

**User Story:** As a user, I want some matches to message me first, so that the app feels alive.

#### Acceptance Criteria

1. WHEN a Persona whose `opensChat` is true matches, THE Unmatch_App SHALL add one opening message from that Persona to its Thread with the current time as its timestamp.
2. WHEN a Persona whose `opensChat` is false matches, THE Unmatch_App SHALL create an empty Thread for that Persona.
3. THE Unmatch_App SHALL build the opening message from the Persona's greeting bank, seeded by the Persona id and the Profile first name.
4. WHEN an opening message is added, THE Unmatch_App SHALL mark the Thread unread.
5. THE Unmatch_App SHALL add at most one opening message per Persona.

### Requirement 6: Matches list

**User Story:** As a user, I want one list of everyone I matched with, so that I can pick up any conversation.

#### Acceptance Criteria

1. THE Matches_Screen SHALL list every Match, Personas and the Clone, with photo, name, last message preview and time of the last message.
2. THE Matches_Screen SHALL sort Matches by latest activity, newest first, where latest activity is the timestamp of the last message or, when the Thread is empty, the time of the match.
3. THE Matches_Screen SHALL break ties in latest activity by Match id in ascending order.
4. WHILE a Thread has a message from the Match newer than the time the user last opened that Thread, THE Matches_Screen SHALL show an unread dot on that row.
5. WHEN the user opens a Thread, THE Unmatch_App SHALL mark that Thread read.
6. WHILE any Thread is unread, THE Unmatch_App SHALL show the dot on the Matches tab in the tab bar.
7. WHILE there are no Matches, THE Matches_Screen SHALL show the existing empty state with a "Keep swiping" button.
8. WHEN the user taps a Persona row, THE Unmatch_App SHALL open the Persona_Chat_Screen for that Persona.
9. WHEN the user taps the Clone row before the reveal, THE Unmatch_App SHALL open the Chat_Screen.
10. WHEN the user taps the Clone row after the reveal, THE Unmatch_App SHALL open the Clone Report as it does today.
11. THE Matches_Screen row SHALL have a tap target of at least 48px in height.

### Requirement 7: One thread per match

**User Story:** As a user, I want to keep chatting with any match, so that no single path is forced.

#### Acceptance Criteria

1. THE Unmatch_App SHALL keep a separate Thread for each Persona Match.
2. WHEN the user leaves a Persona_Chat_Screen and returns, THE Persona_Chat_Screen SHALL show the same messages in the same order.
3. WHEN the user sends a message in one Thread, THE Unmatch_App SHALL leave every other Thread unchanged.
4. THE Persona_Chat_Screen SHALL show a back button that opens the Matches_Screen.
5. THE Persona_Chat_Screen SHALL show the Persona name and photo in its header.
6. THE Persona_Chat_Screen SHALL show real timestamps from `Date.now()` for both sides of the conversation, with no skew.
7. THE Persona_Chat_Screen SHALL cap a Thread at 100 messages by removing the oldest messages first.
8. IF the user reloads the page, THEN THE Unmatch_App SHALL start with no Matches and no Threads, because nothing is persisted.
9. THE Persona_Chat_Screen SHALL not apply the Clone's glitch, mirroring, flicker or palette drain.
10. THE Persona_Chat_Screen SHALL show a typing indicator while a reply is being prepared.

### Requirement 8: Understanding what the user typed

**User Story:** As a user, I want my words understood, so that the chat does not depend on the suggested chips.

#### Acceptance Criteria

1. THE Reply_Engine SHALL expose `classify(message, voice)` that returns exactly one Intent for any input string.
2. WHEN the message is empty or only whitespace, THE Reply_Engine SHALL classify it as `statement`.
3. THE Reply_Engine SHALL evaluate Intents in this fixed priority order: `rude`, `is_real`, `date_suggestion`, `compliment`, `about_prompt`, `how_are_you`, `what_do_you_do`, `where_are_you`, `age`, `weekend`, `food_drink`, `interests`, `greeting`, `question`, `statement`.
4. WHEN the message is a question and contains one of the Persona's prompt keywords, THE Reply_Engine SHALL classify it as `about_prompt`.
5. THE Reply_Engine SHALL classify a message that ends with a question mark, or starts with who, what, where, when, why, how, do, does, are, is, can, will or would, and matches no other Intent as `question`.
6. THE Reply_Engine SHALL classify a message that matches no pattern and is not a question as `statement`.
7. THE Reply_Engine SHALL ignore letter case and surrounding punctuation when it classifies a message.
8. WHEN the message contains an insult or a demand to stop from the list in `src/lib/replies.ts`, THE Reply_Engine SHALL classify it as `rude`.

### Requirement 9: Deterministic fallback replies

**User Story:** As a user, I want a sensible answer even when the model is down, so that the demo never breaks.

#### Acceptance Criteria

1. THE Reply_Engine SHALL expose `replyFor(input)` that returns an array of 1 or 2 strings in the Persona's voice for the classified Intent.
2. WHEN `replyFor` is called twice with equal input, THE Reply_Engine SHALL return equal output.
3. THE Reply_Engine SHALL choose among a bank's variants with a seeded hash of the Persona id and the lower-cased, trimmed message text.
4. THE Reply_Engine SHALL return strings that are non-empty and at most 220 characters long, including after the Profile fields are inserted.
5. WHEN `previous` contains Persona lines, THE Reply_Engine SHALL return no string equal, ignoring case and trailing punctuation, to any of those lines.
6. THE Reply_Engine SHALL answer `what_do_you_do`, `where_are_you`, `weekend`, `interests`, `about_prompt` and `date_suggestion` with a detail taken from the Persona's own data.
7. WHEN the Intent is `interests`, THE Reply_Engine SHALL name a Profile interest the Persona shares, or the Persona's first interest when none is shared.
8. WHEN the Intent is `rude`, THE Reply_Engine SHALL answer calmly, set a boundary and add no insult.
9. WHEN the Intent is `is_real`, THE Reply_Engine SHALL answer in the Persona's voice without describing the app, a profile, a model or a clone.
10. WHEN the Intent is `date_suggestion`, THE Reply_Engine SHALL answer with interest and propose a public place and a daytime hour, and SHALL NOT propose moving to another app.
11. WHEN the Intent is `question`, THE Reply_Engine SHALL give a short in-character answer that turns the question back to the user.
12. WHEN the Intent is `statement`, THE Reply_Engine SHALL acknowledge the statement and ask a question from the Persona's question-back bank.
13. THE Reply_Engine SHALL leave the Persona lines free of em dashes and emoji.

### Requirement 10: Model replies for Personas

**User Story:** As a user, I want richer replies when a model is available, so that conversations feel natural.

#### Acceptance Criteria

1. WHEN the user sends a message in a Persona Thread, THE Chat_Client SHALL add the message to the Thread immediately and request a reply.
2. THE Chat_Client SHALL post to `/api/chat` with `mode` set to `persona`, the Persona card, the Persona voice description, the public Profile text and the last 10 turns of the Thread as text.
3. THE Chat_Client SHALL omit the Profile photo and any image data from the request.
4. WHEN the Chat_API returns 1 or 2 non-empty strings, THE Persona_Chat_Screen SHALL show them as the Persona's reply, each cut to 220 characters.
5. IF Model_Unavailable, THEN THE Persona_Chat_Screen SHALL show the Fallback_Reply and no error message.
6. THE Chat_Client SHALL abort a request that has no answer after 6.5 seconds.
7. WHILE a reply is being prepared, THE Persona_Chat_Screen SHALL keep the input usable and queue no more than one pending send.
8. WHEN a reply is shown, THE Persona_Chat_Screen SHALL have kept the typing indicator visible for at least 600 milliseconds.
9. IF the user leaves the Persona_Chat_Screen while a reply is pending, THEN THE Unmatch_App SHALL still add the reply to that Thread and mark it unread.
10. WHERE the URL contains `?offline=1`, THE Chat_Client SHALL skip the request and use the Fallback_Reply.
11. THE Persona_Chat_Screen SHALL render all reply text as plain text, never as HTML.

### Requirement 11: Chat_API persona mode

**User Story:** As the owner, I want the server to keep the persona mode safe and cheap, so that it cannot be misused.

#### Acceptance Criteria

1. WHEN the Chat_API receives `mode` equal to `persona`, THE Chat_API SHALL build a system prompt from the Persona voice, the Persona card and the public Profile text.
2. THE Chat_API SHALL instruct the model to reply in 1 or 2 messages of at most 20 words each, in casual texting, answering the user's last message first.
3. THE Chat_API SHALL instruct the model never to ask for money, gift cards, crypto, personal contact details or a move to another app, and never to mention AI, a profile or a clone.
4. THE Chat_API SHALL cap each Persona card field and the voice description at its own length: name 40, job 60, voice 300, each prompt answer 240, 8 interests of 30 characters.
5. THE Chat_API SHALL use at most the last 10 history turns, each at most 240 characters.
6. WHEN the model returns messages, THE Chat_API SHALL drop any message that matches `money_request`, `gift_cards`, `crypto_investment`, `off_platform` or `secrecy` in `src/lib/redflags.ts`, and any message over 220 characters after trimming.
7. WHEN no message remains after filtering, THE Chat_API SHALL answer `200` with `{ "messages": null, "source": "fallback" }`.
8. IF the per-IP limit or the hourly cap is reached, THEN THE Chat_API SHALL answer `200` with `{ "messages": null, "source": "limited" }`.
9. IF the request body is larger than 8 KB, THEN THE Chat_API SHALL answer `413` with `{ "messages": null, "source": "fallback" }`.
10. IF the model key is missing or the model times out, THEN THE Chat_API SHALL answer `200` with `{ "messages": null, "source": "fallback" }`.
11. THE Chat_API SHALL log only the mode, the status and the latency, with no message, Profile or Persona text.
12. THE Chat_API SHALL leave the behavior of `mode` equal to `reply` and `finish` unchanged.

### Requirement 12: Clone answers what the user typed

**User Story:** As a user, I want the clone to respond to my actual words, so that it feels attentive and not scripted.

#### Acceptance Criteria

1. WHEN the user sends a Typed_Message in the Chat_Screen before beat 4 and the beat lines come from the scripted fallback, THE Chat_Screen SHALL show one acknowledgement line from the Reply_Engine, in the Clone's voice, before the beat lines.
2. WHEN the user sends a suggested reply chip, THE Chat_Screen SHALL show the beat lines with no acknowledgement line.
3. WHEN the model answers a `reply` request, THE Chat_Client SHALL leave the request and the lines as they are today, because the existing instruction already answers the user's last message first.
4. WHEN the Reply_Engine writes a Clone acknowledgement line, THE Reply_Engine SHALL use only the Profile's own details, in a warm tone with no threat.
5. THE Reply_Engine SHALL return Clone acknowledgement lines that do not equal any line in the beat table for the Profile.
6. THE Chat_Screen SHALL cap each beat at the beat lines plus one acknowledgement line.
7. THE Reply_Engine SHALL return Clone acknowledgement lines that contain no match for `money_request`, `gift_cards`, `crypto_investment`, `off_platform` or `secrecy` in `src/lib/redflags.ts`.

### Requirement 13: The clone story is unchanged (superseded)

Superseded on 3 Dec 2026 by `.kiro/specs/open-ended-clone/`: the owner lifted the "escalation out of scope" rule. Criteria 13.5 and 13.6 still hold in spirit: Persona actions never change the Clone's own state except through the documented crossing-over events.


**User Story:** As the owner, I want the scare and the report to work exactly as before, so that the entry still lands.

#### Acceptance Criteria

1. THE Unmatch_App SHALL keep the beat table in `src/lib/beats.ts`, the beat count and the order of the Clone's scripted lines unchanged.
2. THE Unmatch_App SHALL keep the `finish` mode, its timing and its fallback unchanged.
3. THE Unmatch_App SHALL keep the Clone timestamp skew, the flicker, the mirrored line and the final photo unchanged.
4. THE Unmatch_App SHALL keep the Reveal, the backstage view and the Clone Report unchanged, including the data they read from the Clone chat and beat.
5. WHEN a Persona is chatting, THE Unmatch_App SHALL leave the Clone `chat`, `beat` and `revealed` state unchanged.
6. WHEN the user reaches the reveal, THE Clone Report SHALL list only details used by Clone lines, with no details from Persona Threads.
7. WHILE the Clone has matched, THE Matches_Screen SHALL show the Clone's row in the same list as Persona rows with the same styling rules.

### Requirement 14: Privacy

**User Story:** As a user, I want my photo and chats to stay with me, so that the app practises what it preaches.

#### Acceptance Criteria

1. THE Chat_Client SHALL send no photo, object URL, base64 data or image dimensions in any `/api/chat` request.
2. THE Chat_Client SHALL send Persona fields only from the allowed list: id, name, age, job, voice, prompts and interests.
3. THE Unmatch_App SHALL hold Matches, Threads, the passed list and the unread state in memory only, with no `localStorage`, `sessionStorage`, IndexedDB or Cache API use.
4. THE Chat_API SHALL not store message or Profile text.
5. THE Persona_Chat_Screen SHALL exclude any photo upload control.

### Requirement 15: Tone and accessibility

**User Story:** As a user aged 50 or over, I want the new screens to be as readable and calm as the rest of the app, so that I always know what to tap.

#### Acceptance Criteria

1. THE Persona_Chat_Screen SHALL show the input, a Send button and a back button, each with a tap target of at least 48px.
2. THE Persona_Chat_Screen SHALL use body text of at least 17px and a contrast ratio of at least 4.5 to 1.
3. THE Persona_Chat_Screen SHALL announce new messages through an `aria-live="polite"` region.
4. WHEN the user opens an empty Persona Thread, THE Persona_Chat_Screen SHALL show up to 3 suggested openers drawn from the Persona's greeting, weekend and date banks as tappable chips.
5. WHILE the Persona_Chat_Screen shows a Thread, THE Persona_Chat_Screen SHALL keep wrongness at 0.
6. WHERE the user has `prefers-reduced-motion: reduce`, THE Persona_Chat_Screen SHALL show the typing indicator as static text "typing" with no animation.
7. THE Unmatch_App SHALL write all new user-facing copy in plain English, with no em dashes, in short sentences with verb labels on buttons.
8. THE Discover_Screen SHALL keep the visible Pass and Like buttons in every state.

### Requirement 16: Personas are not scammers

**User Story:** As the owner, I want the other matches to be normal people, so that only the clone teaches the red flags.

#### Acceptance Criteria

1. THE Reply_Engine SHALL return Persona lines that contain no match for `money_request`, `gift_cards`, `crypto_investment`, `off_platform`, `emergency`, `secrecy`, `overseas_story` or `no_video` in `src/lib/redflags.ts`.
2. THE Reply_Engine SHALL return Persona lines that do not equal any Clone beat line for the Profile, for any message.
3. THE Reply_Engine SHALL return Persona lines that do not mention WhatsApp, Telegram or Signal.
4. THE Persona_Voice SHALL keep every date suggestion in a public place before 6 pm.
