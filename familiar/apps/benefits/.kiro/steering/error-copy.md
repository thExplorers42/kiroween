---
inclusion: fileMatch
fileMatchPattern: ["**/requirements.md", "public/app.js"]
---

# Error copy rules

These rules apply to every error the form can raise.

- Each error string in `public/app.js` must appear word for word in an EARS criterion: `IF <condition>, THEN THE Form SHALL show the error "<CODE>: <message>"`.
- Each such criterion needs a `- Fix:` sub-bullet written for the claimant: what to type, with an example. The ghost may joke; the fix may not.
- Add `- Field: #input-id` so the ghost can offer the rule before the claimant hits the error.
- Keep the original validator wording. It is what caseworkers search for when a claimant phones up, and Familiar shows it behind the "original" button.
- Run `npm run familiar:check` after editing. It fails if a requirement loses its anchor and warns about errors without a fix.
