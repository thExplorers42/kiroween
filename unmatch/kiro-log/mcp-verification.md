# MCP verification, 2026-12-02

## Live page (playwright MCP, 390x844, https://kiroween-unmatch.vercel.app/#/check)

Calls: `browser_resize 390x844`, `browser_navigate`, `browser_snapshot`, `browser_click "Try a scam example"`, `browser_click "Check messages"`, `browser_snapshot`.

Risk label: "High risk. Several warning signs. Pause before you reply."
Categories shown (9): Asks for money, Gift cards, Crypto or "investment" talk, Moving off the app, Love-bombing, Sudden emergency, Far-away job story, Can't video call, Keep it secret.

## scam-check MCP

`check_messages` with the exact `SCAM_EXAMPLE` text from `src/lib/redflags.ts` returned `level: "high"`, `score: 21`, and 9 flags (phrases trimmed):

| id | name | phrases |
|---|---|---|
| money_request | Asks for money | need $500, customs fees, pay you back |
| gift_cards | Gift cards | Apple gift card |
| crypto_investment | Crypto or "investment" talk | My uncle is a crypto trader, trading platform, returns |
| off_platform | Moving off the app | This app is so slow, WhatsApp, my number is |
| love_bombing | Love-bombing | my love, never felt this way, destiny |
| emergency | Sudden emergency | account is frozen |
| overseas_story | Far-away job story | oil rig, offshore |
| no_video | Can't video call | can't video, camera is broken |
| secrecy | Keep it secret | your family won't understand |

`list_red_flags` returned 10 categories with weights: money_request 3, gift_cards 3, crypto_investment 3, off_platform 2, love_bombing 2, emergency 2, overseas_story 2, no_video 2, secrecy 2, mirroring 1. Names, why and todo lines match `.kiro/steering/red-flags.md`. `mirroring` is the only category not hit by the scam example, so it appears in neither result.

## Comparison

| | Live page | MCP tool |
|---|---|---|
| Level | high | high |
| Categories | 9 names above | same 9 ids and names |
| Category names vs `list_red_flags` | match | match |

Result: agree. Not compared: the page does not show the numeric score, so only the MCP score (21) is recorded. The page's text box was filled by its own "Try a scam example" button; I did not diff that text against the string sent to the tool, but the tool input was copied from `SCAM_EXAMPLE`.
