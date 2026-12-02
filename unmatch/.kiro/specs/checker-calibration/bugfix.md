# Bugfix Requirements Document

## Introduction

A judge testing Check a match on production pasted an ordinary message and got a High risk result ("Several warning signs. Pause before you reply."):

> lol my car broke down on the way, I'll pay you back for the coffee next time. Want to grab ramen Saturday at 7? Text me on WhatsApp if easier

The rule engine (`analyse()` in `src/lib/redflags.ts`) over-reports in two ways, and under-reports in a third:

- **Weak money phrase counts as a direct ask.** The `money_request` pattern `/\bpay (you|it) back\b/gi` fires on "I'll pay you back for the coffee", where nobody asked for anything. `money_request` has weight 3, and `analyse()` returns `high` for any weight-3 category, so one casual phrase is enough.
- **Two weak hits also reach High through the score rule.** "pay you back" (3) plus "Text me on" / "WhatsApp" in `off_platform` (2) gives a score of 5, and `score >= 5` is also `high`. Fixing only the "any weight-3 category" rule would leave this message at High.
- **Love-bombing is under-detected.** "Hey beautiful, I feel like I've known you forever" matches no `love_bombing` pattern, so it scores `low`.

A false High teaches users to ignore the tool, and a miss on love-bombing removes an early warning. The product rule is that the UI never says "this is a scam" or "this person is safe", so the level must reflect real signals: a direct ask, or several distinct categories together.

Relevant sources of truth:

- `.kiro/steering/red-flags.md` already defines `love_bombing` (weight 2) and `money_request` (weight 3). No new category is needed. Its "Risk levels" table currently says "Any weight-3 category hit, or score >= 5" gives `high`, so it must change first, then the code (per the steering file's own rule).
- `powers/romance-scam-check/lib/redflags.mjs` is a built copy of `src/lib/redflags.ts` used by the `scam-check` MCP server. It must stay in step.

Design and task list follow in later phases.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a message contains only a weak money phrase with no request, such as "I'll pay you back for the coffee next time" THEN the system matches `money_request` as a full weight-3 category and rates the message High.

1.2 WHEN a message contains one weak weight-3 hit plus one weight-2 hit, such as "pay you back" with "Text me on WhatsApp" (score 3 + 2 = 5) THEN the system rates the message High, even though there are no direct asks and the two hits are ordinary dating-app phrases.

1.3 WHEN a message contains a lone `off_platform` hit, such as "Text me on WhatsApp if easier", next to a weak `money_request` hit THEN the system adds the weak hit at full weight 3, so the combination is no longer capped at Elevated.

1.4 WHEN a message contains any single weight-3 category hit, including a weak one THEN the system rates the message High, regardless of whether the hit is an explicit request for money, gift cards or a crypto platform.

1.5 WHEN a message says "Hey beautiful, I feel like I've known you forever" THEN the system finds no `love_bombing` hit and rates it Low.

1.6 WHEN a message says "never met anyone like you", "hey gorgeous" or "can't stop thinking about you" THEN the system finds no `love_bombing` hit.

1.7 WHEN `.kiro/steering/red-flags.md` describes risk levels THEN it states that any weight-3 category hit is High, which documents the defective rule as the intended one.

### Expected Behavior (Correct)

2.1 WHEN a message contains only a weak money phrase with no request, such as "I'll pay you back for the coffee next time" THEN the system SHALL NOT rate it High, and SHALL rate it at most Elevated.

2.2 WHEN a message contains only weak hits (no direct ask), including "pay you back" together with "Text me on WhatsApp" THEN the system SHALL rate it at most Elevated, and the example message in the Introduction SHALL be rated Elevated or Low, never High.

2.3 WHEN a message contains a direct ask, meaning an explicit request verb plus money, gift cards or a crypto platform (for example "send me $500", "buy an Apple gift card", "wire the funds", "open an account on this trading platform") THEN the system SHALL rate it High on its own.

2.4 WHEN a message contains hits from two or more distinct categories and the score is 5 or more, and those hits are not all weak hits THEN the system SHALL rate it High.

2.5 WHEN a message contains hits from only one category, and no direct ask THEN the system SHALL rate it at most Elevated.

2.6 WHEN a message says "known you forever", "never met anyone like you", "hey beautiful", "hey gorgeous" or "can't stop thinking about you" (any capitalisation and punctuation variant, including "I've known you forever") THEN the system SHALL report a `love_bombing` hit highlighting the matched phrase.

2.7 WHEN the risk level rules change THEN `.kiro/steering/red-flags.md` (the "Risk levels" table and the `money_request` description) SHALL be updated first to state the new rules, and `FLAGS` in `src/lib/redflags.ts` SHALL match it. No category id or name SHALL be added, renamed or removed in code that is not in the steering file.

2.8 WHEN `src/lib/redflags.ts` changes THEN `powers/romance-scam-check/lib/redflags.mjs` SHALL be regenerated or updated so it returns the same hits, score and level as `src/lib/redflags.ts` for every test input.

2.9 WHEN `npm test` runs THEN `src/lib/redflags.test.ts` SHALL include cases for: the judge's message (not High), a direct money ask (High), a direct gift card ask (High), a direct crypto platform ask (High), a lone "pay you back" (at most Elevated), a lone "WhatsApp" (at most Elevated), each new love-bombing phrase (flagged as `love_bombing`), and an equivalence check between `.ts` and `.mjs` outputs.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN `SCAM_EXAMPLE` is analysed THEN the system SHALL CONTINUE TO rate it High and report the same 9 of 10 categories (`money_request`, `gift_cards`, `crypto_investment`, `off_platform`, `love_bombing`, `emergency`, `overseas_story`, `no_video`, `secrecy`, with `mirroring` not hit).

3.2 WHEN `NORMAL_EXAMPLE` is analysed THEN the system SHALL CONTINUE TO rate it Low with no hits.

3.3 WHEN a message contains no pattern from any category THEN the system SHALL CONTINUE TO rate it Low with an empty hit list.

3.4 WHEN a message contains hits from distinct categories whose weights sum to 2 to 4 and no direct ask THEN the system SHALL CONTINUE TO rate it Elevated.

3.5 WHEN hits overlap THEN the system SHALL CONTINUE TO drop overlaps, keeping the earliest and longest match, and SHALL CONTINUE TO compute the score from the weights of distinct categories, not the number of matches.

3.6 WHEN the engine runs THEN the system SHALL CONTINUE TO run entirely on the device, use the ten category ids, names, weights, "why" and "what to do" text from `.kiro/steering/red-flags.md`, and never state "this is a scam" or "this person is safe".

3.7 WHEN `/api/check` or the Clone Report use `FLAGS` and `analyse()` THEN the system SHALL CONTINUE TO work with the same exported names (`FLAGS`, `analyse`, `SCAM_EXAMPLE`, `NORMAL_EXAMPLE`) and result shape (`hits`, `byFlag`, `score`, `level`).

3.8 WHEN a High result is shown THEN the system SHALL CONTINUE TO show the reporting links by country, and CONTINUE TO show the rule engine result as the baseline before any optional AI second opinion.
