---
inclusion: fileMatch
fileMatchPattern: ["app/**/*.tsx", "components/**/*.tsx"]
---

# Voice and tone for UI copy

Doppel is a lab notebook about a creature that sounds like you. Three voices share the screen, and they never mix.

## 1. Archival labels

- Caps, monospace, letter-spaced. They name things like a specimen drawer: `SPECIMEN 001`, `LAUGH SPELLING`, `LIKENESS`, `ORGAN: MOUTH (GPT-5.4-MINI)`, `SAMPLES INGESTED: 214`.
- Nouns and numbers only. No verbs, no jokes, no punctuation at the end.
- Use the CSS class `.label`. Do not type copy in caps in the source. Write it in sentence case and let CSS uppercase it, so screen readers read words, not letters.

## 2. Body copy

- Plain and short. One idea per sentence. Sentence case. Most screens need two sentences or fewer.
- Say what happens: "Paste your own messages. They stay in this browser." Not "Unlock the power of your digital self."
- Buttons are verbs: "Feed it", "Draft replies", "Copy", "Delete everything", "Start a room".
- No em dashes or en dashes. Use a period or a comma.
- No exclamation marks outside a quoted message.
- Straight quotes.

## 3. The twin

- The twin speaks in lowercase whispers. No capital letters, no final period, short lines: "i read that before you did", "want me to answer this one", "they guessed wrong".
- It appears in `.twin-whisper` and is always marked as the twin.
- Unsettling, never cruel. It may imply it knows you. It never insults the user, mocks their writing, threatens them or says something about a real third party.
- It never claims to be human, even in the game. In the game the answer is hidden, not disguised.

## Labelling model output

Every piece of text, audio or number made by a model or an algorithm shows which organ made it, right next to it:

| Organ | Technology | Label |
|---|---|---|
| EAR | gpt-4o-transcribe-diarize | `ORGAN: EAR (TRANSCRIBE-DIARIZE)` |
| GUT | `lib/parse.ts` | `ORGAN: GUT (CHAT PARSER)` |
| MEMORY | text-embedding-3-small and `lib/retrieve.ts` | `ORGAN: MEMORY (EMBEDDINGS)`, offline `ORGAN: MEMORY (WORD OVERLAP)` |
| TONGUE | `lib/style.ts` profile and likeness | `ORGAN: TONGUE (STYLOMETRY)` |
| MOUTH | gpt-5.4-mini drafts, voice notes, game answers | `ORGAN: MOUTH (GPT-5.4-MINI)` |
| MOUTH, offline | `lib/fallback.ts` | `ORGAN: MOUTH (OFFLINE, STITCHED FROM YOUR PHRASES)` |
| VOICE BOX | gpt-4o-mini-tts | `ORGAN: VOICE BOX (STOCK VOICE, NOT YOURS)` |
| NERVES | Neon rooms, polled every 1.5 s | `ORGAN: NERVES (LIVE ROOM)` |

The anatomy screen lights an organ up while it works. Use the same organ names there and in the labels.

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
| Empty anatomy | "No specimen yet. Feed it at least 20 messages." | "Nothing here!" |
| Error | "The model didn't answer. These drafts are stitched from your own phrases." | "Oops! Something went wrong." |
| Twin in inbox | "i started this one already" | "I'm your AI twin and I'm here to help!" |
