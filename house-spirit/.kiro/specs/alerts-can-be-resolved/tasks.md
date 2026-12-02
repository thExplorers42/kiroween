# Tasks: alerts can be resolved

- [x] 1. Add the `ack` event kind and the privacy row
  - Add `"ack"` to `EventKind` in `lib/types.ts`.
  - Add the `ack` row to the event table in `.kiro/steering/privacy.md`, with the reason it reveals nothing that was said.

- [x] 2. Resolve alerts in `lib/status.ts`
  - Drop alerts whose key has an `ack` event.
  - Skip a help event when a `knock_answered` event is at or after it.
  - Keep `ack` out of `lastSeen`.

- [x] 3. Write status regression tests in `tests/status.test.ts`
  - Ack drops the alert; one missed slot acked does not hide another; quiet ack is per key; knock answer resolves help only when later; ack does not mark the device online.

- [x] 4. Add the ack route
  - `app/api/household/[code]/ack/route.ts` with `loadFamilyHouse`, rate limit, body limit, validation, and the current-alert check.

- [x] 5. Write route regression tests in `tests/ack-routes.test.ts`
  - Family code works, device code gets 404, bad bodies get 400, unknown key writes nothing, stored data is only `{ key, by }`.

- [ ] 6. Build the dashboard changes (built, type-checked and passes ui-check; not ticked because no browser walk has run on it yet)
  - "I've checked in" on each alert, Call link or "Add phone number" link on each alert and in the hero.
  - `HouseDetails.tsx` with the phone field, added to `FamilyDashboard.tsx`.
  - Styles in `app/family/family.css`.

- [ ] 7. Verify
  - `npm test` (73 pass), `npx tsc --noEmit` and `npm run ui-check` pass.
  - Walk `/family/<code>` on the deployed app with the Playwright MCP server after the next deploy. Not done in this session: no deploy and no dev server were allowed.
