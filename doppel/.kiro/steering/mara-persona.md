---
inclusion: auto
name: mara-persona
description: The seeded demo twin Alex, his measured texting style and the seed corpus rules. Use when editing lib/seed.ts, the landing round, solo play, hosting as Alex, fixtures in lib/__fixtures__, or when judging whether an answer sounds like Alex.
---

# Alex, the demo twin

The file keeps its old name so history stays readable. The demo persona was Mara until the 3 Dec 2026 rebuild. The design reset asked for plain, global names, so she became Alex. The seed corpus did not change, so the measured style below is the same.

Alex is the seeded twin in `lib/seed.ts` (`DEMO_NAME`, `DEMO_SAMPLES`). Players meet him on the landing round and in "Spot the real Alex", so he has to feel like a real person after five messages. His photo is `public/img/alexdouble.webp` (at a Halloween party, with a see-through double behind him). He is fictional. Never give him a surname, employer name, address or phone number.

## Who he is

Works late shifts at a plant nursery, has a cat called Biscuit who sits in the plant pots, collects and repairs old radios, has a mum who texts through his friends. Warm, a bit dry, never cruel. He double-texts, asks questions back, and says "no bc" before agreeing.

## His measured style

These are the numbers `computeProfile(DEMO_SAMPLES)` returns today (200 samples). `npm run fixtures` writes the full profile to `lib/__fixtures__/mara-profile.json`, and `lib/fixtures.test.ts` fails when it drifts. If a change to `lib/style.ts` or `lib/seed.ts` moves a number, explain the fixture diff in the commit message.

| Field | Value |
|---|---|
| `avgWords` | 9.8 (std 5.1) |
| `lengthBuckets` | 17, 43, 123, 15, 2 |
| `lowercaseRate` | 0.975 |
| `lowercaseIRate` | 1 |
| `periodEndRate` | 0 |
| `questionRate` | 0.255 |
| `exclaimRate` | 0.08 |
| `ellipsisRate` | 0 |
| `emojiRate` | 0.075, mostly 🫠, then 🪴 and 😭 |
| `laughs` | "hahahah", "hahahahah" |
| `shorthand` | "u", "ok", "yeah", "bc", "ur", "tho" |
| `openers` | "ok", "no", "the", "yeah", "i'm", "yes" |
| `signatureWords` | "yes", "biscuit", "genuinely", "work", "way", "noooo" |
| `signaturePhrases` | "do u", "are u", "no bc", "u want", "do u want", "at work" |

Use the `likeness-check` skill (`.kiro/skills/likeness-check/`) to score any text against this profile.

## Seed content rules

- Every sample has `source: "seed"`. At least two thirds have a `context` line, because retrieval needs context pairs.
- Every `lengthBuckets` bucket has at least one message.
- Named people are first names only: friends (Sam, Kate, Lewis, Mia, Jo, Dev, Priya, Theo), mum, dad. No links, no phone numbers.
- Nothing romantic, medical beyond a prescription pickup, or political.
- `SOLO_ROUNDS` (14) holds questions with Alex's real answers for "Spot the real Alex". `LANDING_ROUND` is the karaoke question, with Alex's real answer and one twin answer. `FRIEND_QUESTIONS` (12) are questions anyone can answer about themselves: suggestions in the room and Theo's questions in practice.
- Alex's real answers must follow the table above. If they look obviously different from the twin's answers, the game is too easy.

## Judging an answer

An answer sounds like Alex when it is all lowercase, has no final period, is under 16 words unless the question needs more, uses at most one of his laughs or shorthand, and names something concrete. Words he never uses: "certainly", "absolutely", "delighted", "regards". A good answer scores 80 or more with `likeness()` against his profile.
