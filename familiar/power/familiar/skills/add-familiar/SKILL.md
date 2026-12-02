---
name: add-familiar
description: Add the Familiar ghost guide to an existing web app that has (or should have) Kiro specs. Use when the user asks for onboarding, a product tour, a walkthrough, friendlier error messages, or "add the ghost".
---

# Add Familiar to an app

## Step 1: Make the project ghost-ready

Call `familiar_init` with the ghost's name (ask the user, or pick one that fits the product), the source folder and the static output folder. It adds:

- `.kiro/steering/ghost-voice.md`: persona, voice, never-list, quips. Rewrite it for this product with the user.
- `.kiro/steering/error-copy.md`: the spec conventions.
- `.kiro/hooks/familiar.json`: recompiles the ghost on spec save and audits error strings on code save.

## Step 2: Anchor the requirements

For each existing spec, read `requirements.md` and the page markup. Under each requirement heading add a familiar comment whose anchor is a real element id. Add ids to the markup when needed. Budget 4 to 7 tour stops for the whole app; mark the rest `tour="off"`.

## Step 3: Give every error a fix

Call `familiar_audit` on the source folder. For each unknown error string, find the requirement it belongs to and add an EARS criterion quoting it, with `- Fix:` and `- Field:`. If there is no fitting requirement, write a bugfix spec. Re-run until the audit lists only strings the user deliberately leaves to the live rewrite.

## Step 4: Build and embed

1. Call `familiar_build` with `outDir` set to the static folder (and `apiDir` if the app deploys serverless functions, e.g. `api/_familiar`).
2. Paste the snippet returned by `familiar_init` before `</body>`.
3. If `apiDir` was used, add `api/familiar.js`:

```js
import { createRewriteHandler } from './_familiar/server.mjs';
import manifest from './_familiar/manifest.mjs';
export default createRewriteHandler({ manifest });
```

Set `FAMILIAR_LLM_BASE_URL` and `FAMILIAR_LLM_KEY` (OpenAI-compatible) on the host to enable live rewrites. Without them the endpoint answers with a deterministic offline rewrite.

## Step 5: Verify

Call `familiar_explain` and read the tour back to the user. Call `familiar_preview_error` on two real errors and confirm the fix is literal. Open the app: the ghost should offer the tour on first visit, Escape should close it, and each rewritten error should have an "original" button.
