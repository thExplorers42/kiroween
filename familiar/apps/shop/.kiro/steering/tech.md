---
inclusion: always
---

# Tech

- Static HTML, CSS and vanilla JavaScript in `public/`. One page, four steps, no framework, no build step for the shop itself.
- Cart state lives in memory and `sessionStorage` (wrapped in try/catch). No backend for orders: the payment step simulates a card processor in `public/pay.js`.
- `api/familiar.js` is the only serverless function: Familiar's rewrite endpoint for errors the specs do not cover.
- The ghost comes from the Familiar kit in `../../kit`. Run `npm run familiar` to regenerate `public/familiar.js`, `public/familiar.manifest.json` and `api/_familiar/`. Never edit generated files.
- Every error element has class `field-error`, a unique id, and the input references it with `aria-describedby`.
- Every coded error string in `public/*.js` must appear word for word in a requirements.md criterion with a `- Fix:` line. `familiar audit` checks this on save.
- WCAG 2.2 AA. Mobile first at 390px. Respect prefers-reduced-motion.
