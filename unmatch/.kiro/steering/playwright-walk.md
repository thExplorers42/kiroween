---
inclusion: manual
---

# Production walk with Playwright MCP

Run with `/playwright-walk`. This replaces a manual-trigger hook (the v1 hook schema has no manual trigger; Kiro recommends a manual steering file instead).

Use the `playwright` MCP server against `https://kiroween-unmatch.vercel.app` (or the URL given in chat).

1. Set the viewport to 390x844. Open the site. Confirm the Kindred welcome screen shows "Continue as Jordan" and "Check a match".
2. Tap "Continue as Jordan". Use the Pass and Like buttons (not drag) to get through 6 cards. Confirm card 7 shows "Nadroj", "98% match", "Less than 1 km away" and Jordan's three prompt answers.
3. Like it, tap "Say hi". For each chat beat, take a snapshot and confirm at least one chip is visible and one is primary. Tap the primary chip each time. Confirm "Who are you?" appears and leads to "It's you."
4. On the Clone Report, confirm an exposure score 0 to 100, source tags (photo, prompt 1 to 3, job, town, interests), at least three one-tap fixes, and reporting links. Click each reporting link with the fetch MCP and confirm it returns 200.
5. Tap "Download card". Confirm a PNG download starts and no network request carries image data.
6. Open Check a match. Paste: "I'm a UN doctor on mission, my camera is broken. Let's move to WhatsApp. I need $300 for a customs fee, send gift cards, don't tell your family." Confirm categories `overseas_story`, `no_video`, `off_platform`, `money_request`, `gift_cards`, `secrecy` are flagged with highlighted phrases and the risk level is high. Confirm no request is sent until "Get an AI second opinion" is tapped.
7. Reload with `?offline=1` and repeat step 3 quickly. Confirm the chat still completes.
8. Emulate `prefers-reduced-motion: reduce` and confirm the deck has buttons and the face does not animate.
9. Check all network requests for the session: no body may contain `data:image`, `image/`, or a blob upload. `/api/chat` bodies contain only the `ChatRequest` fields.

Report a short pass/fail list with screenshots for any failure.
