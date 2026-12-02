---
inclusion: always
---

# Product

Pitch: feed it your words. It learns to be you. Then your friends have to guess which one is real.

Doppel builds a twin of how you write. You feed it your own messages and voice notes. It measures your style, keeps your past messages searchable, and drafts replies in your voice when you can't face writing them.

Kiroween category: Frankenstein. The twin is a visible chimera, shown the way the 1860s showed ghosts: a spirit photograph where a faint cyanotype double stands beside you, and an engraved anatomical plate with seven numbered organs sewn together with visible stitches. Each organ is one technology, and its callout darkens while it works:

| Organ | Technology | Code |
|---|---|---|
| EAR | gpt-4o-transcribe-diarize, speech to text with speaker labels | `app/api/transcribe/route.ts` |
| GUT | chat export and plain text parser | `lib/parse.ts` |
| MEMORY | text-embedding-3-small over your own past messages, int8 in the browser | `app/api/embed/route.ts`, `lib/retrieve.ts` |
| TONGUE | deterministic stylometric profile and likeness score | `lib/style.ts` |
| MOUTH | gpt-5.4-mini drafting in your voice | `app/api/draft/route.ts`, offline `lib/fallback.ts` |
| VOICE BOX | gpt-4o-mini-tts with a stock voice, never yours | `app/api/speak/route.ts` |
| HEART | game rooms in Neon Postgres, polled every 1.5 s | `app/api/rooms/**`, `lib/game.ts` |

## Who it is for

Doppel is a drafting assistant that sounds like you. It is for:

- Busy people with 40 unread chats who know what they want to say but have no energy to say it in their own voice.
- Non-native writers who have an established voice in their messages and want replies that keep it, not replies that sound like a textbook.
- People with RSI or low energy, for whom every typed reply costs something. Paste, pick a draft, copy.
- People with social anxiety who rewrite a two-line reply ten times. A draft that already sounds like them lowers the cost of answering.

The test for every feature: does it help one of these people send a reply they would have written on a good day?

Who's real? gives a real measurement. The fool count says how often your friends can tell you from your twin. That number is the honest likeness score, and it feeds the replacement meter's last stage.

Doppel is about voice, identity and friendship. It is not a dating or scam tool, and it has nothing to do with the sibling entry Unmatch.

## The problem

Generic assistants write replies that sound like nobody. Friends notice at once. The cost of "sounding like me" is what keeps people from replying at all. Doppel fixes that one thing: drafts that match your length, your punctuation, your laughs, your shorthand, your openers, and the things you actually said before.

## The horror arc: the twin that takes your place

The scare is the function. Each beat is a real feature, and each one gives the twin a little more of your place.

1. Feed. You give it your words. The GUT digests chat exports, and the EAR listens to your voice notes.
2. Anatomy. The anatomy plate, an engraved figure with seven numbered organs, shows what the TONGUE measured: your laugh spelling, your lowercase rate, the phrase you repeat without noticing. Being seen this clearly is the first chill.
3. It drafts. Day 1, the MOUTH writes three replies when you ask, each with a likeness meter.
4. It suggests. In the inbox it offers a reply you didn't ask for.
5. It pre-types. It starts typing before you finish reading, and its reply often scores more like you than the one you wrote yourself.
6. It wins. In Who's real? your friends start picking the twin as you.

The replacement meter tracks this across sessions, and the cyanotype double on your cabinet card steps closer and grows solid as it climbs. `lib/replacement.ts` is a pure function over local counters in `Stats` (`lib/store.ts`). Weights: drafting 10, suggesting 10, pre-typing 20, sending 25, winning 35. It returns a value from 0 to 100 and a stage: dormant, drafting, suggesting, pre-typing, winning, replaced. Each stage has one line of copy, for example "It answers before you finish reading." `components/Replacement.tsx` shows it on every screen. Winning needs evidence: friend picks count fully only after 5 guesses.

The meter is the horror and the honest metric at once. It shows how much of your writing you have handed over, and it resets to zero with Delete everything.

The demo twin "Mara" lets a judge walk every beat alone, with no data of their own.

## Ethics guardrails

The hard rules live in `.kiro/steering/consent-and-labelling.md`. In short: own writing only, consent before ingest, every shared twin output labelled, one-tap delete of everything, rooms expire after 24 hours, no voice cloning, and it works with no model. A change that breaks one of them is a bug and blocks shipping.

## What success looks like

- A stranger gets the idea in 15 seconds from the landing page.
- A user pastes 30 of their own messages and sees an anatomy that makes them say "that is exactly how I text".
- The likeness score for the user's own held-out messages averages 70 or more. Mara's seed corpus is the calibration set.
- A friend playing Who's real? guesses wrong at least some of the time, and the fool count makes them want to play another round.
