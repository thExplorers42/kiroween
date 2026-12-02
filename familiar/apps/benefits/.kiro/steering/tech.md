---
inclusion: always
---

# Tech

- Static HTML, CSS and vanilla JavaScript. No framework and no build step for the form itself.
- `public/` is what Vercel serves. `api/familiar.js` is the one serverless function.
- The ghost guide comes from the Familiar kit in `../../kit`. Do not copy its source by hand: run `npm run familiar` (it calls `familiar build`), which writes `public/familiar.js`, `public/familiar.manifest.json` and `api/_familiar/`.
- Validation lives in `public/app.js`. Every error string it can show must also appear, word for word, in an acceptance criterion in `.kiro/specs/*/requirements.md`, with a `- Fix:` line. That is how the ghost recognises it.
- Error elements use the class `field-error`, an `id`, and the input points at them with `aria-describedby`. The ghost finds the field from that link.
- Accessibility target: WCAG 2.2 AA. Every input has a visible label. Focus is never trapped. Error summary at the top on submit links to each field.
- Test on a 390px wide phone first.
