# Bugfix Requirements Document

## Introduction

The deterministic offline MOUTH (`fallbackDrafts` in `lib/fallback.ts`) answers personal and open questions badly. It is the path used when the model is unavailable, including for the twin's answers in Who's real?, so a wrong answer there makes the twin easy to spot and breaks the "sounds like me" promise.

`classify()` tests the invite and sad patterns before it considers what kind of question was asked. Any question containing words such as dinner, tonight, coffee or plans becomes an invitation, and any message containing "worst" becomes sad news. Open questions about the person (for example "describe your perfect sunday") match no pattern and fall through to filler such as "yeah i get that". The retrieved examples in the brief hold the person's own relevant words, but they are only reused when an example's `context` overlaps the incoming message, which does not help for questions about the person.

Observed with Mara's brief from `briefFor(twin, q, null, 14)` and `fallbackDrafts(brief, q, n)`:

- "what did you have for dinner?" gives `['toast', "i'm genuinely down send me the details", "can't tonight\ni'm so tired\nanother day?"]`.
- "which coffee place do you like?" gives `["i'm genuinely down send me the details", ...]`.
- "what are you doing tonight?" gives an invite reply.
- "describe your perfect sunday" gives "yeah i get that".
- "what would you do with a free plane ticket" gives "fair enough\nwe'll see".
- "what's the worst gift you've ever gotten" is classified as sad and gives "sending u so much love call me if u want".

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a personal or open question contains an invite keyword (dinner, tonight, coffee, plans, lunch, drinks, and similar) but does not invite the reader to do anything, for example "what did you have for dinner?", "which coffee place do you like?" or "what are you doing tonight?" THEN the system classifies it as an invitation and returns invitation replies such as "i'm genuinely down send me the details".

1.2 WHEN a personal or open question contains a sad keyword (worst, tired, bad day, and similar) but is not sad news, for example "what's the worst gift you've ever gotten" THEN the system classifies it as sad and returns a sympathy reply such as "sending u so much love call me if u want".

1.3 WHEN a personal or open question matches no intent pattern, for example "describe your perfect sunday" or "what would you do with a free plane ticket" THEN the system falls through to the generic or question bank and returns filler such as "yeah i get that" or "fair enough\nwe'll see" that does not answer the question.

1.4 WHEN the brief's retrieved examples contain the person's own words that overlap a personal question (for example Mara's sunday or plane ticket answers) but those examples have no `context` close to the question THEN the system ignores them and does not use the person's own words in the draft.

### Expected Behavior (Correct)

2.1 WHEN a message is a personal or open question about the person (it starts with or contains what, which, who, where, when, how, describe, rate, "would you", "tell me about", or "your" followed by a noun, and does not itself propose a joint plan) THEN the system SHALL classify it as an open question before the invite and sad checks run, so that invite and sad keywords inside it do not change the intent.

2.2 WHEN a message is an open question and the brief has at least one retrieved example whose text overlaps the question above a fixed lexical threshold THEN the system SHALL return the closest such example's text, taken verbatim from the person's own words, as the first draft.

2.3 WHEN a message is an open question and no retrieved example overlaps it above the threshold THEN the system SHALL return drafts built from a neutral first-person skeleton bank, restyled with `restyle()` using the person's profile, and SHALL NOT return an invitation reply or a sympathy reply.

2.4 WHEN a message is an open question THEN the system SHALL NOT return any reply from the invite bank (for example "i'm genuinely down", "can't tonight", "send me the details") unless the message actually invites the reader to do something together.

2.5 WHEN `fallbackDrafts` is called with the same brief, incoming message and `n` THEN the system SHALL return the same drafts in the same order, including for open questions, and SHALL return `n` distinct drafts.

2.6 WHEN the questions in `FRIEND_QUESTIONS` and the questions in `SOLO_ROUNDS` in `lib/seed.ts` are passed to `fallbackDrafts` with Mara's brief THEN the system SHALL classify each as an open question and none SHALL return an invite or sympathy reply.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a message really invites the reader, for example "wanna get dinner tonight?" or "are you around this weekend?" THEN the system SHALL CONTINUE TO classify it as an invitation and answer from the invite bank.

3.2 WHEN a message shares sad news, for example "my cat died today" or "i'm so tired and stressed" THEN the system SHALL CONTINUE TO classify it as sad and answer with a sympathy reply.

3.3 WHEN a message says thanks THEN the system SHALL CONTINUE TO classify it as thanks, and WHEN it is a short greeting THEN the system SHALL CONTINUE TO classify it as a greeting.

3.4 WHEN a message is a yes/no question that does not start with an open-question word, for example "are you coming to dinner tonight?" or "can you cover for me tomorrow?" THEN the system SHALL CONTINUE TO use the existing yes/no or invite classification and replies.

3.5 WHEN a message shares good news, for example "I got the job!!" THEN the system SHALL CONTINUE TO classify it as news.

3.6 WHEN the brief has an example whose `context` closely matches the incoming message THEN the system SHALL CONTINUE TO return that example's text as the first draft.

3.7 WHEN `fallbackDrafts` and `fallbackVoiceNotes` are called THEN the system SHALL CONTINUE TO export the same names and signatures, remain deterministic, and produce drafts that follow the person's casing, punctuation and shorthand as in the existing tests in `lib/fallback.test.ts`.
