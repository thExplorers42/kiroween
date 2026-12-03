---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/styles/**", "src/data/**", "src/lib/fallback.ts", "src/lib/beats.ts"]
---

> Update 3 Dec 2026: the reveal, Clone Report and wall were retired (see `product.md`). Wrongness now follows the uncanny match's closeness level (0 to 5) in its chat only, and drifts slightly in Discover and Matches. Lines below about the reveal and report are history.


# Design and tone

## Look

- Act 1: warm off-white background, ink text, one coral accent. Instrument Serif for names and headlines, Figtree for everything else. It should look like a real, well-funded app.
- As wrongness rises, the palette cools toward grey-green. Change tokens, not components.
- Reveal and Clone Report: near-black background, cold white text. The coral accent is gone.
- Check a match sits outside the story: calm light theme, wrongness 0, no effects.
- Readable for people 50 and over: body text at least 17px, tap targets at least 48px, contrast at least 4.5:1 (7:1 for report body text), no information carried by colour alone.

## Escalation ladder

Wrongness is a number from 0 to 4 set on `:root[data-wrongness]`. Each step adds effects; none are removed until the reveal.

| Level | Where | What changes |
|---|---|---|
| 0 | Deck, first cards | Nothing. A normal dating app. |
| 1 | Deck, middle cards | Cards mention things close to you: same neighborhood, same running route. Palette 10% cooler. |
| 2 | Clone card, chat beats 1-2 | Your exact answers on the card. Chat quotes you. Typing starts on focus. Timestamps one minute before yours. |
| 3 | Chat beats 3-4 | It finishes your sentences and sends first. A message briefly renders mirrored. The header name flickers between Nadroj and your name. Palette grey-green. |
| 4 | Chat beat 5, reveal | Timestamps before you opened the app. Your own photo, unwarped, in its avatar. "It's you." |

## The clear next tap rule

At every level, including 4, the user must be able to answer "what do I tap next?" in under two seconds.

- Every chat beat shows 1 to 3 suggested-reply chips. The primary chip is filled, others outlined.
- Never hide or distort the primary action. Mirroring, flicker and blur apply to content, never to buttons or chips.
- Deck always shows visible Pass and Like buttons in addition to drag.
- Each screen has exactly one primary button. Secondary actions are text links.
- If an effect makes text unreadable, it must last under 600 ms and the text must settle readable.

## Copy tone

- Act 1 copy is warm, short and a bit flirty, like a real app. "Jordan, you have 6 new people nearby."
- The clone never says anything threatening. It is warm, attentive, and exactly right. The horror is accuracy, not menace.
- No gore, no jump scares with sound, no flashing faster than 3 times per second.
- The Clone Report and Check a match are calm and direct. Second person, short sentences, verbs first. "Remove your dog's name from your prompts." Not "It may be advisable to consider..."
- Plain English. No em dashes in UI copy. Avoid filler words.
- Never shame the user for sharing. The message is "this is how it gets used", not "you were careless".
- Button labels are verbs: "Say hi", "Keep going", "Show me", "Fix this", "Check a match".
- Red flag names, descriptions and advice come from `red-flags.md` word for word or close to it. Do not invent new categories in copy.
- Risk levels on Check a match never say "this is a scam" or "this person is safe". Use the labels for `high` / `elevated` / `low` from `red-flags.md`.
