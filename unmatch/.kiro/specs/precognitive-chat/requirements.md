# Requirements: Precognitive Chat (Act 2)

## Introduction

After matching, the user chats with the clone. It knows them too well and is always slightly ahead: it types before they do, finishes their sentences, and its messages are stamped earlier than theirs. The chat runs as a fixed sequence of beats so the story always reaches the reveal in about 90 seconds. Replies come from Azure gpt-5-mini through `/api/chat`, with a deterministic offline line for every beat.

## Glossary

- **Beat**: one step of the chat script, with an id, a wrongness level, a goal for the clone's reply, a fallback line and suggested chips.
- **Chip**: a suggested reply button. Tapping it sends that text.
- **Finish**: a message the clone sends that completes what the user is currently typing.

## Requirement 1: Beat sequence

**User story:** As a judge, I want the chat to escalate on a reliable schedule, so that I reach the reveal without getting lost.

1.1 THE SYSTEM SHALL run these beats in order: `hello` (w2), `quote` (w2), `ahead` (w3), `finish` (w3), `before` (w4), `mirror` (w4), then the reveal.
1.2 WHEN the user sends a message (typed or chip) THE SYSTEM SHALL advance exactly one beat after the clone replies.
1.3 THE SYSTEM SHALL open the chat with the clone's first message already present, stamped one minute before the match time, quoting one of the user's prompt answers.
1.4 WHEN the `mirror` beat reply has been shown for 2.5 s THE SYSTEM SHALL show the primary chip "Who are you?" which opens the reveal.
1.5 THE SYSTEM SHALL set Wrongness to the current beat's level.

## Requirement 2: Always a clear next tap

**User story:** As a user who is getting scared, I want to always see what to tap, so that I keep going instead of bouncing.

2.1 WHILE a beat is waiting for the user THE SYSTEM SHALL show 1 to 3 chips, with exactly one styled as primary.
2.2 THE SYSTEM SHALL apply visual glitches (mirroring, flicker, colour shift) only to message bubbles and the header, never to chips, the input or the send button.
2.3 THE SYSTEM SHALL keep the text input usable at every beat; typed messages advance the beat the same as chips.
2.4 WHERE `prefers-reduced-motion` is set THE SYSTEM SHALL replace flicker and mirroring animations with a static styled state.

## Requirement 3: Typing before you type

**User story:** As a user, I want to see it typing the moment I tap the input, so that I feel it anticipating me.

3.1 WHEN the input receives focus during beats `ahead` or later THE SYSTEM SHALL show the clone's typing indicator within 150 ms, before any keystroke.
3.2 WHEN the input receives focus during beats `hello` or `quote` THE SYSTEM SHALL show the typing indicator only after the user sends.
3.3 IF the input loses focus with no text THEN THE SYSTEM SHALL hide the typing indicator after 1.2 s.

## Requirement 4: Finishing your sentence

**User story:** As a user, I want it to complete my thought before I send, so that it feels like it is in my head.

4.1 WHEN the beat is `finish` and the user has typed at least 8 characters and paused for 700 ms THE SYSTEM SHALL send a clone message that continues the user's draft from where it stops, before the user hits send.
4.2 THE SYSTEM SHALL build the completion from the user's profile (prompt answers, interests) when the draft mentions a matching topic, else use the beat's fallback completion.
4.3 WHEN the clone has finished the user's sentence THE SYSTEM SHALL keep the user's draft in the input and change the primary chip to "Send anyway".
4.4 THE SYSTEM SHALL send at most one finish per beat.
4.5 IF the user sends before the pause threshold THEN THE SYSTEM SHALL reply normally and the finish SHALL happen on the next beat that allows it, or not at all.

## Requirement 5: Earlier timestamps

**User story:** As a user, I want its timestamps to be earlier than mine, so that its replies seem to come before my messages.

5.1 THE SYSTEM SHALL stamp user messages with the real local time (`h:mm`).
5.2 THE SYSTEM SHALL stamp each clone reply by subtracting a beat offset from the user message it answers: `hello` and `quote` minus 1 minute, `ahead` and `finish` minus 3 minutes, `before` set to 2 minutes before the app was opened, `mirror` set to 12:00 AM of the current day.
5.3 THE SYSTEM SHALL keep messages in send order on screen even though timestamps go backwards.
5.4 THE SYSTEM SHALL expose the full timestamp in a `title` and in screen reader text ("Sent 9:41 AM").

## Requirement 6: Escalating wrongness in messages

**User story:** As a user, I want small glitches that build, so that the turn feels earned.

6.1 WHEN the beat is `ahead` or later THE SYSTEM SHALL flicker the header name between the clone name and the user's name for 120 ms at random intervals of 4 to 9 s.
6.2 WHEN the beat is `before` THE SYSTEM SHALL render one clone message mirrored (`scaleX(-1)`) for 500 ms, then settle readable.
6.3 WHEN the beat is `mirror` THE SYSTEM SHALL switch the clone avatar to the user's unwarped photo.

## Requirement 7: `/api/chat` contract

**User story:** As the developer, I want a small strict API, so that the model only ever sees profile text and the client can always fall back.

7.1 THE SYSTEM SHALL accept `POST /api/chat` with JSON `ChatRequest` and respond with `ChatResponse` as defined in the design.
7.2 THE SYSTEM SHALL reject requests over 8 KB with 413, non-POST with 405, and invalid or extra fields with 400.
7.3 THE SYSTEM SHALL call Azure OpenAI deployment `gpt-5-mini` with a system prompt that sets the persona, the beat goal, a 160 character limit, and forbids threats, sexual content, requests for money, links, and real personal data beyond the given profile.
7.4 THE SYSTEM SHALL limit each IP to 20 requests per 10 minutes and the instance to 2,000 requests per day; over either limit it SHALL return 429 with `{ "fallback": true }`.
7.5 IF the model call fails or takes longer than 6 s THEN THE SYSTEM SHALL return 200 with `{ "fallback": true }`.
7.6 THE SYSTEM SHALL strip HTML, URLs and anything over 160 characters from the model reply before returning it.
7.7 THE SYSTEM SHALL NOT log message or profile text, and SHALL NOT accept image data in any field.

## Requirement 8: Offline fallback

**User story:** As a presenter on bad Wi-Fi, I want the chat to work without the API, so that the demo never breaks.

8.1 IF `/api/chat` returns `fallback: true`, a non-2xx status, a network error, or no answer within 6.5 s THEN THE SYSTEM SHALL show the beat's scripted reply from `src/lib/fallback.ts`.
8.2 THE SYSTEM SHALL fill the scripted reply's placeholders (`{name}`, `{town}`, `{prompt1}`, `{interest1}`, `{dog}`) from the profile, and choose a placeholder-free variant when a field is missing.
8.3 THE SYSTEM SHALL show the typing indicator for 900 to 1,600 ms before a fallback reply so it feels the same as a live one.
8.4 THE SYSTEM SHALL NOT show any error message to the user for API failures.
8.5 WHERE `?offline=1` is in the URL THE SYSTEM SHALL skip the API and use fallback replies only.
