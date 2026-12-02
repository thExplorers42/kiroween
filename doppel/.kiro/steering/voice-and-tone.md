---
inclusion: fileMatch
fileMatchPattern: ["app/**/*.tsx", "components/**/*.tsx"]
---

# Voice and tone for UI copy

Doppel is a Victorian photographer's plate book about a double that writes like you. Three voices share the page, and they never mix.

## 1. Plate labels

- Small caps in IM Fell English SC, like captions on an engraved plate or a cabinet card: "Fig. 3 · Memory", "Plate II · Your twin's anatomy", "Likeness", "Samples taken: 214", "The double", "The sitter".
- Nouns and numbers only. No verbs, no jokes, no punctuation at the end.
- Use the CSS class `.label`. Write labels in sentence case in source and let the small-caps face do the rest, so screen readers read words, not letters.
- Monospace appears only in room codes.

## 2. Body copy

- Plain and short. One idea per sentence. Sentence case. Most screens need two sentences or fewer.
- Say what happens: "Paste your own messages. They stay in this browser." Not "Unlock the power of your digital self."
- Buttons are verbs: "Feed it", "Draft replies", "Copy", "Delete everything", "Start a room".
- No em dashes or en dashes. Use a period or a comma.
- No exclamation marks outside a quoted message.
- Straight quotes.

## 3. The twin

- The twin speaks in lowercase whispers. No capital letters, no final period, short lines: "i read that before you did", "want me to answer this one", "they guessed wrong".
- It appears in `.whisper` and is always marked as the twin.
- Unsettling, never cruel. It may imply it knows you. It never insults the user, mocks their writing, threatens them or says something about a real third party.
- It never claims to be human, even in the game. In the game the answer is hidden, not disguised.

## Labelling model output

Every piece of text, audio or number made by a model or an algorithm carries a plate caption naming the organ that made it, right next to it:

| Organ | Technology | Label |
|---|---|---|
| EAR | gpt-4o-transcribe-diarize | `Fig. 1 · Ear, transcribe-diarize` |
| GUT | `lib/parse.ts` | `Fig. 2 · Gut, chat parser` |
| MEMORY | text-embedding-3-small and `lib/retrieve.ts` | `Fig. 3 · Memory, embeddings`, offline `Fig. 3 · Memory, word overlap` |
| TONGUE | `lib/style.ts` profile and likeness | `Fig. 4 · Tongue, stylometry` |
| MOUTH | gpt-5.4-mini drafts, voice notes, game answers | `Fig. 5 · Mouth, gpt-5.4-mini` |
| MOUTH, offline | `lib/fallback.ts` | `Fig. 5 · Mouth, offline, stitched from your phrases` |
| VOICE BOX | gpt-4o-mini-tts | `Fig. 6 · Voice box, stock voice, not yours` |
| HEART | Neon rooms, polled every 1.5 s | `Fig. 7 · Heart, live room` |

The figure numbers match the callouts on the anatomy plate. The plate darkens an organ's callout to the twin's blue while it works. Use the same organ names there and in the captions. In code the Heart's id is still `nerves` (`lib/organs.ts`).

When `mode` is `"offline"`, show the offline label, not the model one. Never hide the mode.

Copied drafts end with a new line and "drafted with Doppel". The copy button says so before you tap it.

## Hard no

- Gore, body horror images, self-harm, or jokes about mental health. The audience includes people with social anxiety.
- Fake urgency, streaks, guilt.
- Copy that says the user's data goes anywhere it does not.
- Lorem ipsum or placeholder text in a shipped screen. Empty states get real copy: what is missing and the one action that fixes it.

## Examples

| Place | Good | Bad |
|---|---|---|
| Landing headline | "It learns how you text. Then it texts back." | "Meet your AI-powered digital twin!" |
| Consent | "Only feed it messages you wrote." | "Please ensure compliance with applicable policies." |
| Empty anatomy | "No sitting yet. Feed it at least 20 messages." | "Nothing here!" |
| Error | "The model didn't answer. These drafts are stitched from your own phrases." | "Oops! Something went wrong." |
| Twin in inbox | "i started this one already" | "I'm your AI twin and I'm here to help!" |
