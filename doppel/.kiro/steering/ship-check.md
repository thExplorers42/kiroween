---
inclusion: manual
---

# Ship check

Run this with `/ship-check` in chat, or `#ship-check`, before every push to main. It replaces a manual hook, because Kiro v1 hooks have no manual trigger and the docs point on-demand workflows to manual steering.

Do the steps in order. Stop at the first failure, fix it, and start again from step 1.

1. `npm run typecheck`. Zero errors.
2. `npm test`. All tests pass, including `lib/game.test.ts` and the Mara fixture comparison.
3. `npm run build`. Prefer skipping this locally and letting step 4 build on Vercel, because this Mac overheats.
4. `vercel deploy --yes` to get a preview URL. Never deploy production from this check.
5. Walk the core flow on the preview URL with the Playwright MCP server at 390 by 844, then once at 1280 by 800:
   1. Landing loads. The pitch is readable without scrolling.
   2. "Play the demo" loads Mara. The anatomy shows organs and numbers, with no empty cells.
   3. Draft screen: paste "are you coming tonight?". Three drafts appear, each with a likeness meter and an organ label. Copy one and check the clipboard text ends with "drafted with Doppel".
   4. Inbox: the twin pre-types. With `prefers-reduced-motion: reduce` emulated, the text appears whole.
   5. Play: solo game against Mara. Ask, answer, guess, reveal. The fool count updates, and the replacement meter moves after a round where the twin was picked.
   6. Start a hosted room, open its link in a second tab, ask a question, answer as host, guess. The state changes within 2 seconds in both tabs.
   7. Delete everything. Every `doppel.*` localStorage key is gone and the room link shows that the room no longer exists.
6. Read the console on every page. No errors. No warnings from React about keys or hydration.
7. Check tap targets on the 390 px screenshots. Nothing under 44 px, no horizontal scroll.
8. Report: preview URL, screenshots taken, anything that failed, and which spec task it belongs to.

The `doppel-qa` custom agent in `.kiro/agents/doppel-qa.json` runs step 5 to step 8 with Playwright already allowed: `kiro-cli chat --agent doppel-qa`.
