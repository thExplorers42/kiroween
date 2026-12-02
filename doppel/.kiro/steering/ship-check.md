---
inclusion: manual
---

# Ship check

Run this with `/ship-check` in chat, or `#ship-check`, before every push to main. It replaces a manual hook, because Kiro v1 hooks have no manual trigger and the docs point on-demand workflows to manual steering.

Do the steps in order. Stop at the first failure, fix it, and start again from step 1.

1. `npm run typecheck`. Zero errors.
2. `npm test`. All tests pass (80 today), including `lib/game.test.ts`, `lib/fallback.test.ts` and the Alex fixture comparison.
3. `npm run build`. Prefer skipping this locally and letting step 4 build on Vercel, because this Mac overheats.
4. `vercel deploy --yes` to get a preview URL. Never deploy production from this check.
5. Walk the game on the preview URL with the Playwright MCP server at 390 by 844, then once at 1440 by 900:
   1. Landing loads. Headline, one line, "Play a round", and the live round with Alex are visible without scrolling. Pick an answer: the verdict appears and the bubbles show who wrote which.
   2. Play: five rounds of "Spot the real Alex". The twin's answer arrives for each. Across the five rounds the real answer appears in both A and B, and never in the same slot three times running. A wrong pick develops the double in Alex's photo. The final score and "Send my score" appear.
   3. Build: enter a name, paste at least 5 lines, Add. The voiceprint appears and the count updates. Build my twin lands on Your twin.
   4. Your twin: the voiceprint, the facts and the test box work. "Dear Sir, I am writing to confirm our meeting." scores low.
   5. Friends: open a room. The host view shows the share button and "Waiting for someone to open the link."
   6. Open the room link in a second, isolated browser context as a friend. Enter a name and a question, Ask. The host sees the question within 2 seconds, answers, and both views move to A and B. The friend guesses. Both views show the reveal with "Style match" and "Forgery match" percentages. "Send to the group chat" works (share sheet or copied link).
   7. With the AI key unset or the cap hit, repeat 6 once: the twin's answer still names something concrete for "what did you have for dinner last night, be honest".
   8. Your data: Delete everything. Every `doppel.*` localStorage key is gone, and the room link shows "This game has ended."
6. Read the console on every page. No errors. No React warnings about keys or hydration.
7. Check the 390 px screenshots: nothing under 44 px, no horizontal scroll, no model names or disclaimers on any screen.
8. Report: preview URL, screenshots taken, anything that failed, and which spec task it belongs to.

The `doppel-qa` custom agent in `.kiro/agents/doppel-qa.json` runs steps 5 to 8 with Playwright already allowed: `kiro-cli chat --agent doppel-qa`.
