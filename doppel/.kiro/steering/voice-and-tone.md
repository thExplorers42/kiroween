---
inclusion: fileMatch
fileMatchPattern: ["app/**/*.tsx", "components/**/*.tsx"]
---

# Voice and tone for UI copy

Doppel is a party game for friends. The copy is short, warm and a little mischievous. Think of a friend running a game night, not a horror narrator and not a privacy policy.

## Rules

- Plain and short. One idea per sentence. Sentence case. Most screens need two sentences or fewer.
- Show, don't explain. A live round beats a paragraph about the game.
- Say what happens: "Friends ask a question, you and your twin answer, they guess." Not "Unlock your digital self."
- Buttons are verbs or short commands: "Play a round", "Build my twin", "Open a room", "Send my answer", "This is Alex", "Send to the group chat", "Delete my twin".
- No em dashes or en dashes. Use a period or a comma.
- No exclamation marks outside a quoted message.
- Straight quotes in source strings; typographic apostrophes as `&rsquo;` in JSX are fine.
- Names, never placeholders. A friend's screen says "Is it really Jo?", not "Is it really You?". The fallback is "your friend".

## Never on a user screen

- Model names, "AI-powered", Kiro, specs, organs, or any developer talk. Those belong in the README and KIRO.md.
- Disclaimers: "demo", "simulated", "not real", "Kiroween entry", privacy essays.
- A consent wall or checkbox list.
- Gore, body horror, self-harm, or jokes about mental health.
- Fake urgency, streaks, guilt.
- Copy that says data goes anywhere it does not.
- Lorem ipsum or placeholder text. Empty states say what is missing and the one action that fixes it.

Privacy is a feature line, said once where it matters: "Your messages stay on your phone." "The room closes by itself after 24 hours."

## The twin

- The twin is named "the twin" or "your twin". In headlines the word that names it is the blue italic serif `em`: "You picked *the twin.*"
- Waiting copy may hint at it: "Your twin is answering as you…", "Alex and the twin are both typing."
- Unsettling at most, never cruel. It never insults the player or mocks how anyone writes.
- In the game the answers are hidden as A and B until the guess. The reveal always says which one was the twin.

## Reveal copy

- Headline: "You picked *the twin.*" or "You found the real Alex." With a friend's name: "Ana picked *the twin.*"
- One line with the number: "A 91% match for how Alex texts was close enough." or "The twin was a 62% match. Not close enough."
- On the cards: "Style match" for the human answer, "Forgery match" for the twin's.
- Share text is first person and short: "Alex's twin fooled me 3 of 5 times. Can you spot the real Alex?"

## Examples

| Place | Good | Bad |
|---|---|---|
| Landing headline | "Which one is *really* you?" | "Meet your AI-powered digital twin!" |
| Build | "Give it messages you've sent. The more it reads, the harder you are to tell apart." | "Upload your data to train your personal model." |
| Empty twin | "No twin yet." with "Build my twin" | "Nothing here!" |
| Room ended | "This game has ended." with "Play a round" | "Error 404: room not found" |
| Error | "Couldn't open a room. Check your connection and try again." | "Oops! Something went wrong." |
| Final score | "The twin fooled you *3 of 5.*" | "Results: 60% error rate" |
