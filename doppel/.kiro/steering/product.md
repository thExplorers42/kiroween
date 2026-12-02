---
inclusion: always
---

# Product

Pitch: which one is really you? Doppel learns how you text. Friends ask a question, you and your twin answer, they guess.

Doppel is a horror party game, and only a game. It makes one promise: a twin that texts like you, and friends who try to catch it. Kiroween category: Frankenstein.

## Who it is for

Groups of friends who live in a group chat. One person builds a twin and drops a room link in the chat. Everyone else plays from that link, cold, with no account.

The test for every feature: does it make a round faster to start, more fun to play, or easier to share back to the group chat? If not, cut it.

## Why it matters

It is the honest test of whether an AI can pass as you. A style score can be gamed. A friend who knows how you text can't. Watching friends get fooled by a copy of you is the fun.

## Screens

| Screen | Route | What happens |
|---|---|---|
| Landing | `app/page.tsx` | A live round: Sam asked Alex "what's your go-to karaoke song". Pick the real one. Then "Play a round" or "Build my twin". |
| Spot the real Alex | `app/(app)/play` | Solo. Five questions from `SOLO_ROUNDS`, Alex's real answer against the twin's live answer. Score, "Send my score", then build your own. |
| Build my twin | `app/(app)/build` | Paste texts, a WhatsApp export (`.txt` or `.zip`, you pick your name), or a voice note (you pick your voice). Your name. The voiceprint fills in as messages are added. |
| Your twin | `app/(app)/twin` | The voiceprint, what it learned in plain numbers, and "Would it pass as you?": type a line, see a percentage. |
| Play with friends | `app/(app)/friends` | Open a room for your twin, or host as Alex to try it. Practise with Theo when nobody is around. |
| The room | `app/(app)/r/[code]` | Host view: share the link, answer the question. Friend view: name, question, wait, guess A or B. Reveal with "Style match" and "Forgery match", then "Send to the group chat". |
| Your data | `app/(app)/settings` | What is stored where, and "Delete everything". |

## A round

1. A friend asks a question.
2. The host answers. The twin answers at the same time. It gets the length of the host's answer, never its content.
3. The two answers appear as A and B. The human slot is random per round, and never the same slot three times running (`pickHumanIndex`, `positionDeck` in `lib/game.ts`).
4. The friend picks. The reveal says who wrote which, with a likeness percentage for each answer against the host's style profile.
5. The share button sends the result to the group chat, and the next friend asks.

## People in the app

- Alex is the demo twin (`lib/seed.ts`, `DEMO_NAME`). See `.kiro/steering/mara-persona.md`.
- Sam, Kate, Lewis, Mia, Jo and Dev are the friends who ask Alex questions in solo play. Sam has a photo.
- Theo is the pretend friend in practice mode (`SEED_FRIEND`).

No other names. Plain, global names only.

## Rules

- Only your own messages go into a twin.
- The twin lives in the browser. A room holds a short brief and expires after 24 hours.
- One button deletes your twin, your scores and every room you host.
- It works with no AI key. `lib/fallback.ts` answers game questions concretely, by topic.
- No consent wall, no disclaimers, no model names or developer talk on user screens. Privacy is a feature line ("Your messages stay on your phone"), not a warning.

## Retired on 3 Dec 2026

The reply-drafting helper (inbox, draft page), the anatomy plate and its seven organs, the consent wall, the replacement meter, the haunt-tier toggle and the Victorian spirit-photography look. Their specs stay in `.kiro/specs/` as history. Do not bring any of them back.

## What success looks like

- A stranger plays a round on the landing page within 10 seconds.
- A friend who opens a room link cold asks a question within 30 seconds.
- Friends pick the twin at least some of the time, and want another round.
