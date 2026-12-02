---
name: review-ghost-copy
description: Review a Familiar demo app's ghost copy, meaning every spec'd error's Fix line and cached quip, against its ghost-voice steering, and fix weak lines. Use after specs or familiar.rewrites.json change, or when asked whether the error messages are good.
---

# Review ghost copy

1. Pick the app (`apps/benefits` or `apps/shop`). Run `node ../../kit/bin/familiar.mjs print --kiro .kiro` in it, or call `familiar_explain`.
2. Read `familiar.rewrites.json` next to `.kiro`. Each value is `{ quip, fix }` for one spec'd error.
3. Score each error on four checks:
   - **Specific**: the quip names this error's actual problem, not a generic "something went wrong".
   - **Fix-first**: the fix says exactly what to type, tick or tap, with an example where a format is involved.
   - **Kind**: no joke at the user, their money, health or status; nothing from the app's `## Never` list.
   - **Short**: quip at most 10 words, fix at most 26.
4. For a weak quip, edit its value in `familiar.rewrites.json` (keep the key). For a weak fix, edit the `- Fix:` line in the spec instead, then delete nothing: the next `familiar build --rewrite` re-asks the LLM only for the changed entry.
5. Run `npm run -s familiar` and `npm run -s familiar:check`. Report a table: error code, old line, new line, which check it failed.
