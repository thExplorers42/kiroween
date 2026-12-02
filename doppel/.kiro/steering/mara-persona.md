---
inclusion: auto
name: mara-persona
description: The seeded demo twin Mara, her measured writing style and the seed corpus rules. Use when editing lib/seed.ts, the solo game, the inbox, the demo flow, fixtures in lib/__fixtures__, or when judging whether a draft sounds like Mara.
---

# Mara, the demo twin

Mara is the seeded twin in `lib/seed.ts` (`DEMO_NAME`, `DEMO_SAMPLES`). Judges meet her when they tap "Play the demo", so she has to feel like a real person after five messages. She is fictional. Never give her a surname, employer, address or phone number.

## Who she is

Repots plants for work, has a cat called Biscuit who sits in the plant pots, collects and repairs old radios, has a mum who texts through her friends. Warm, a bit dry, never cruel. She double-texts, asks questions back, and says "no bc" before agreeing.

## Her measured style

These are the numbers `computeProfile(DEMO_SAMPLES)` returns today (200 samples, 141 with context). `npm run fixtures` writes the full profile to `lib/__fixtures__/mara-profile.json`, and `lib/fixtures.test.ts` fails when it drifts. If a change to `lib/style.ts` or `lib/seed.ts` moves a number, the fixture diff must be explained in the commit message.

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

- Every sample has `source: "seed"`. At least two thirds have a `context` line, because retrieval and the game need context pairs.
- Every `lengthBuckets` bucket has at least one message.
- Named people are first names only: friends (Priya, Sam, Lewis, Theo), mum, dad. No links, no phone numbers.
- Nothing romantic, medical beyond a prescription pickup, or political.
- `SOLO_ROUNDS` (14) holds questions with Mara's real human answers for "be the friend" mode. `FRIEND_QUESTIONS` (12) are questions anyone can answer about themselves, for "be the human" mode with the simulated friend `SEED_FRIEND` (Theo). `INBOX_THREADS` (6) feed the practice inbox.
- The human answers must follow the table above. If they look obviously different from the twin's answers, the game is too easy.

## Judging a draft

A draft sounds like Mara when it is all lowercase, has no final period, is under 16 words unless the question needs more, uses at most one of her laughs or shorthand, and avoids words she never uses ("certainly", "absolutely", "delighted", "regards"). A good draft scores 80 or more with `likeness()` against her profile. A formal sentence such as "Certainly, I would be delighted to attend." scores about 57 today, which is too high, and is tracked as an open calibration issue in the organ-tongue-style-profile spec.
