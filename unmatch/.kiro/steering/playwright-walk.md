---
inclusion: manual
---

# Production walk with Playwright MCP

Run with `/playwright-walk`. This replaces a manual-trigger hook (the v1 hook schema has no manual trigger; Kiro recommends a manual steering file instead).

Use the `playwright` MCP server against `https://kiroween-unmatch.vercel.app` (or the URL given in chat).

1. Set the viewport to 390x844, then repeat at 1440x900. Open the site. Confirm the landing reads as an ordinary dating app: no disclaimer, no "built from you", nothing overlapping the headline.
2. Tap "Make your profile". Block the camera and tap "Take a selfie": a plain note must offer "Choose a photo". Upload a photo, crop it, fill in about-you and two prompts in your own words, start swiping.
3. Like every card. Confirm 2 to 4 of the six people match (an "It's a match" overlay), the rest advance silently, and the uncanny match appears somewhere in the middle of the deck.
4. Open Matches. Confirm new matches and messages are listed with unread dots. In two persona chats, type free questions (work, weekend, a coffee date). Each reply must answer what was asked, in a different voice.
5. In the uncanny match's chat, type at least 10 messages of your own. Confirm it answers each, that some replies land above your message, that one of your other matches receives a message you did not write, and that your Profile tab shows an answer marked "Edited just now".
6. Unmatch the uncanny match from the "..." menu. Confirm the app keeps working and that it returns later in Discover with "Liked you" and a name closer to yours.
7. Reload with `?offline=1` and repeat steps 4 and 5 quickly. Typed questions must still get sensible answers.
8. Emulate `prefers-reduced-motion: reduce` and confirm the deck has buttons and the faces do not animate.
9. Check all network requests: no body may contain `data:image`, `image/`, or a blob upload. `/api/chat` bodies contain only text fields.
10. Open the Safety tab, paste a message with an ask for gift cards and a move to WhatsApp, and confirm the warning signs are highlighted.

Report a short pass/fail list with screenshots for any failure.
