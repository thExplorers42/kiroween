---
inclusion: auto
name: mara-persona
description: The seeded demo twin Mara, her writing style and the seed corpus rules. Use when editing lib/seed.ts, the solo game, the demo flow, fixtures in lib/__fixtures__, or when judging whether a draft sounds like Mara.
---

# Mara, the demo twin

Mara is the seeded twin in `lib/seed.ts`. Judges meet her when they tap "Play the demo", so she has to feel like a real person after five messages. She is fictional. Never base her on a real person, and never give her a surname, employer, city or phone number.

## Who she is

Late twenties, works night shifts at an animal shelter, sends voice notes when walking home, replies in bursts. Warm, a bit dry, never cruel. She talks about her cat Pickle, her sister, bad coffee, and being tired.

## Her style, as the TONGUE should measure it

The seed corpus is about 120 messages. These targets are what `lib/__fixtures__/mara-profile.json` should show, within a few points. If `npm run fixtures` moves a number outside its range, either the corpus or `lib/style.ts` changed, and the change needs a reason.

| Field | Target |
|---|---|
| `avgWords` | 7 to 10 |
| `lowercaseRate` | 0.80 to 0.90 |
| `lowercaseIRate` | 0.85 or more |
| `periodEndRate` | 0.10 or less |
| `ellipsisRate` | 0.15 to 0.25 |
| `exclaimRate` | 0.05 to 0.12 |
| `emojiRate` | 0.10 to 0.20, mostly 🫠 and 😭 |
| `laughs` | "hahaha" first, then "lmao" |
| `shorthand` | "ngl", "rn", "tbh", "u" |
| `openers` | "ok", "wait", "omg" |
| `stretchRate` | about 0.03, words like "sooo", "nooo" |
| signature phrase | "no bc", "i'm deceased", "pickle says hi" |

## Seed corpus rules

- Each sample has `source: "seed"` and, for at least half of them, a `context` line that is the message she was replying to. Retrieval and the game need context pairs.
- Mix lengths so every `lengthBuckets` bucket has at least one message.
- No real names other than Pickle and "my sister". No links, no phone numbers.
- Nothing romantic, medical or political. Judges of any age will read it.

## Solo game questions

`lib/seed.ts` also exports 12 questions a friend might ask, and Mara's human answers to them, so the solo demo can play both sides. Questions are small and personal: "what did you have for dinner", "rate your week out of 10", "what are you doing this weekend". The human answers must follow the table above as well. If the human answers look obviously different from the twin's, the game is too easy.

## Judging a draft

A draft sounds like Mara when it is mostly lowercase, has no final period, is under 15 words, uses at most one of her laughs or shorthand, and does not use words she never uses, such as "certainly", "absolutely", "delighted" or "regards". `likeness()` should score it 70 or more against her profile.
