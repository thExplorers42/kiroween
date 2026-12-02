---
inclusion: always
---

# Product: Unmatch

Kiroween 2026 entry, Costume Contest category.

**Pitch:** "Romance scammers build the perfect match out of what you post. Unmatch builds it out of you first, so you see it before they do."

**Audience:** everyone on dating apps, and especially people 50 and over, who are hit hardest by romance scams. (Any claim about losses by age shown in the UI must follow `scam-facts.md`.) That audience shapes the design: large readable type, plain words, no jargon, nothing that needs a second try.

Unmatch is a horror story dressed up as a believable modern dating app. Inside the app the brand is **Kindred**, tagline "Meet someone who gets you". The costume has to hold up for the first minute: if it looks like a parody, the scare does not land.

## The story in three acts

1. **Act 1, the deck.** The user starts logged in as a sample profile (Jordan) or makes their own. They swipe through plausible matches. Each card shares a little more than the last. The final card is "the one": your name reversed, your age, under 1 km away, 98% match, your exact prompt answers, and a face derived on-device from your own photo.
2. **Act 2, the chat.** The match quotes your answers back to you. It starts typing when you focus the input, before you type. It finishes your sentences and sends them before you hit send. Its timestamps are earlier than yours. Wrongness escalates beat by beat, but suggested-reply chips always show what to tap next.
3. **Act 3, the reveal and Clone Report.** "It's you." Then a personal Clone Report: an exposure score from 0 to 100, exactly which details the clone used and where each came from (photo, prompt 1 to 3, job, town, interests), one-tap fixes, the red flags to watch for, and reporting links by country. The report is a shareable card rendered to PNG on the device.

## The tool that outlives Halloween: Check a match

A standalone screen (also linked from the Clone Report and the Welcome screen) where anyone can paste messages from a real match. A rule engine running on the device flags red flags by category from `red-flags.md`, highlights the exact phrases, gives a risk level, and shows reporting links. An optional AI second opinion goes through `/api/check` only when the user taps for it. The rule engine is always the baseline.

## The point

A romance scammer builds a mirror. They reflect your interests, habits and words back until the match feels fated. Unmatch makes that literal, then turns the fear into something useful in under a minute.

## Sample profile (default login)

- Jordan, 31, physiotherapist, Portland, OR
- Prompts:
  - "My Sunday ritual:" Farmers market at 9, then the long run along the river. Phone off until noon.
  - "The way to win me over:" Remember how I take my coffee. Oat flat white, extra hot.
  - "I'm weirdly attached to:" My grandmother's cast-iron pan, and my dog Biscuit.
- Interests: trail running, film photography, ramen, board games, bouldering

The clone of Jordan is **Nadroj**.

## Rules every feature must respect

- **Scare me, then make it easy.** A judge's rule: "If I smile and still know what to tap next." Every screen has one obvious next action, even at peak wrongness.
- **The photo never leaves the device.** The UI says so at upload time and again on the reveal. Pasted messages are analysed on the device too, and the UI says so.
- **One taxonomy.** Red flag categories, names and advice come only from `.kiro/steering/red-flags.md`. The Check a match engine, the Clone Report and all awareness copy use the same ids and words.
- **Facts are verified.** Any statistic on the Clone Report or Check a match carries a source URL that was checked. No source, no number.
- **Works offline.** If `/api/chat` fails or is rate limited, the scripted fallback plays the same beats. The demo never breaks in front of a judge.
- **Mobile first.** Designed at 390px. On desktop the app sits in a centered phone column.

## Out of scope

Real accounts, real matching, messaging between real people, storing anything server side, analytics on photos.
