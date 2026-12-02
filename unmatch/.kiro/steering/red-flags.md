---
inclusion: fileMatch
fileMatchPattern: ["src/lib/redflags*", "src/lib/exposure*", "src/data/**", "src/screens/CheckMatch.tsx", "src/screens/CloneReport.tsx", "api/check.ts"]
---

# Romance scam red flags: the single source of truth

This file defines every red flag category Unmatch knows about. The Check a match engine (`src/lib/redflags.ts`, `FLAGS`), the Clone Report copy, and the `/api/check` system prompt all use these ids, names, weights and "what to do" lines. If a category is not here, it does not exist in the product. Change this file first, then `FLAGS` (the `redflag-taxonomy-sync` hook checks they still agree).

## Rules for using this taxonomy

- Ids are stable snake_case strings matching the `FlagId` type. Never rename an id once shipped; add a new one instead.
- Names, "why it matters" and "what to do" are shown to users. Code strings must match this file word for word.
- Patterns are case-insensitive regexes run on the pasted text. Overlapping matches are dropped (earliest, longest wins). The hints below are a summary; `FLAGS[].patterns` is the full list.
- One hit is a signal, not a verdict. Risk comes from the weights of distinct categories hit, not the number of matches.
- No category or pattern targets nationality, accent, religion or spelling. (Country names in `overseas_story` describe the claimed job location, never the sender.)
- Advice never tells someone to confront or "test" the person. It tells them to pause, check, and report.
- No figures here. Numbers belong in `src/data/awareness.ts` under `scam-facts.md` rules.

## Risk levels

`score` = sum of weights of distinct categories hit.

A **direct ask** is an explicit request verb plus money, gift cards or a crypto platform ("send me $500", "buy an Apple gift card", "wire the funds", "open an account on this trading platform"). A **weak hit** is a phrase that is common in ordinary chat and is not a request on its own ("I'll pay you back for the coffee", "text me on WhatsApp", a bare "gift card" or "investment"). Weak hits still show in the list and count toward the score, but they cannot raise the level to `high`.

| Condition | `level` | UI label |
|---|---|---|
| A direct ask, or hits from two or more categories with score >= 5 where at least one hit is not weak | `high` | Several warning signs. Pause before you reply. |
| Score >= 2 | `elevated` | Some warning signs. Keep your guard up. |
| Otherwise | `low` | No strong warning signs found. Stay alert. |

Hits from a single category, or only weak hits, give at most `elevated`.

The UI never says "this is a scam" or "this person is safe".

## Categories

| id | Name | Weight |
|---|---|---|
| `money_request` | Asks for money | 3 |
| `gift_cards` | Gift cards | 3 |
| `crypto_investment` | Crypto or "investment" talk | 3 |
| `off_platform` | Moving off the app | 2 |
| `love_bombing` | Love-bombing | 2 |
| `emergency` | Sudden emergency | 2 |
| `overseas_story` | Far-away job story | 2 |
| `no_video` | Can't video call | 2 |
| `secrecy` | Keep it secret | 2 |
| `mirroring` | Too perfect a match | 1 |

### `money_request` - Asks for money (weight 3)

- **What it looks like:** Requests for loans, fees, tickets or customs charges, transfer services. A direct request ("send me $500", "wire the funds") is `high` on its own. "I'll pay you back" alone is a weak hit.
- **Why it matters:** Every romance scam ends here. Loans, fees, tickets, customs charges and "I'll pay you back" all count.
- **What to do:** Don't send money to anyone you haven't met in person, however good the reason sounds.

### `gift_cards` - Gift cards (weight 3)

- **What it looks like:** Asking for gift cards or vouchers, or for the numbers or codes on the back.
- **Why it matters:** Gift cards work like cash and are almost impossible to trace or refund. No real partner needs them.
- **What to do:** Never buy gift cards for someone you met online, and never share the numbers on the back.

### `crypto_investment` - Crypto or "investment" talk (weight 3)

- **What it looks like:** A mentor or relative who trades, a platform or app to try, talk of returns or passive income.
- **Why it matters:** A new match who wants to teach you trading is running an investment scam, often called pig butchering.
- **What to do:** Don't install an app or open an account a match recommends. Real gains don't arrive through a dating app.

### `off_platform` - Moving off the app (weight 2)

- **What it looks like:** Pushing to WhatsApp, Telegram, Signal, text or email; sharing a number; complaining the app is slow.
- **Why it matters:** Scammers move you to WhatsApp, Telegram or text quickly, away from the app's reporting tools and scam filters.
- **What to do:** Stay on the app until you have video called and met in a public place.

### `love_bombing` - Love-bombing (weight 2)

- **What it looks like:** "Soulmate", "destiny", "I love you", "known you forever", "never met anyone like you", "hey beautiful", "can't stop thinking about you", marriage talk, before you have met.
- **Why it matters:** Intense affection early on is used to rush trust before you have checked anything.
- **What to do:** Slow down. Someone who means it will still mean it after a video call and a coffee.

### `emergency` - Sudden emergency (weight 2)

- **What it looks like:** Hospital, accident, arrest, stranded, frozen account, urgent travel or visa costs.
- **Why it matters:** A crisis creates urgency so you act before you think: a hospital bill, a stranded trip, a frozen account.
- **What to do:** Pause and talk to someone you trust. Urgency is the tactic.

### `overseas_story` - Far-away job story (weight 2)

- **What it looks like:** Oil rig, offshore, deployed military, UN doctor, overseas contract, widowed ship captain.
- **Why it matters:** Oil rigs, military deployments, overseas contracts and aid work explain why they can never meet or call.
- **What to do:** Ask for a live video call. Search their photos with a reverse image search.

### `no_video` - Can't video call (weight 2)

- **What it looks like:** Broken camera, bad signal, can't call or meet, every time.
- **Why it matters:** A broken camera or bad signal, every time, usually means the face in the photos is not theirs.
- **What to do:** Insist on a short live video call before you trust anything else they say.

### `secrecy` - Keep it secret (weight 2)

- **What it looks like:** "Don't tell anyone", "keep it between us", "your family won't understand".
- **Why it matters:** Asking you to hide the relationship cuts you off from the friends who would spot the scam.
- **What to do:** Tell a friend or family member about the person. A real match has nothing to hide.

### `mirroring` - Too perfect a match (weight 1)

- **What it looks like:** "Me too", "same here", "we're so alike", "I was just about to say".
- **Why it matters:** Scammers read your profile and echo it back to fake instant chemistry. That is exactly what the clone did.
- **What to do:** Notice when someone matches every interest and opinion you have. Ask about things you never posted.

## Exposure details for the Clone Report

The Clone Report uses the same calm voice for what a scammer can lift from a profile. Detail kinds (scored in `src/lib/exposure.ts`): `photo_background`, `photo_reuse`, `job`, `town`, `routine`, `pet_name`, `family`, `preference`, `interests`, `name_age`. Each links to the red flags it enables, for example `routine` (Sunday 9am market) enables a "chance" meeting and believable small talk, `pet_name` is a common security-question answer, `interests` feed `mirroring`, `job` and `town` make an `overseas_story` or `emergency` sound local and real.

## Reporting (shown under every high result)

Defined in `src/data/resources.ts`, checked per `scam-facts.md`: FTC (reportfraud.ftc.gov), FBI IC3 (ic3.gov), UK Report Fraud, India cybercrime.gov.in and helpline 1930, Australia Scamwatch, Canadian Anti-Fraud Centre. Also: report the profile inside the dating app, and call your bank if money has moved.
