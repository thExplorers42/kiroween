# Tasks: pairing and demo

- [ ] 1. Implement `lib/codes.ts`
  - `ALPHABET`, `generateCode` with rejection sampling, `normalizeCode`, `formatCode`.
  - Write `tests/codes.test.ts`.
  - _Requirements: 2.1, 2.3, 2.4_

- [ ] 2. Database schema and store
  - `households` table with defaults and cascades in `lib/db.ts`; `createHousehold`, `getByCode`, `updateHousehold`, `deleteHousehold` in `lib/store.ts`; memory fallback.
  - _Requirements: 1.2, 2.2, 2.5_

- [ ] 3. Household API
  - `POST /api/household` with validation and collision retry; `GET` and `PATCH /api/household/[code]`; per-IP lookup limit.
  - _Requirements: 1.2, 1.6, 2.2, 2.5, 2.6_

- [ ] 4. Setup page
  - Form with timezone prefill and station choice; result card with code, links, QR SVG; inline medicines; not-a-medical-device note.
  - _Requirements: 1.1, 1.3, 1.4, 1.5_

- [ ] 5. Pair page
  - 31-key keypad at 64 px, 8 boxes, auto-submit, friendly error, localStorage memory and redirects from `/pair` and `/`.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [ ] 6. Share card on the dashboard
  - Code, device link with QR, family link with copy, warning about who can see it.
  - _Requirements: 4.1, 4.2_

- [ ] 7. Demo seeder in `lib/demo.ts`
  - Medicines with time shifting, morning dose taken, afternoon missed, voice counts, heartbeat, one unplayed message.
  - Write `tests/demo.test.ts` for several local times.
  - _Requirements: 5.1, 5.2, 5.3_

- [ ] 8. Demo page
  - Create and seed per request with IP limit; side-by-side iframes or tabs; demo controls on; no push unless subscribed.
  - _Requirements: 5.4, 5.5, 5.6, 5.8_

- [ ] 9. Demo cleanup in the daily cron
  - Delete `is_demo` households older than 2 days (cascade).
  - _Requirements: 5.7_

- [ ] 10. Walk the deployed app with Playwright MCP
  - `/demo`, `/setup` to `/pair` to `/home`, QR link opens the device.
  - _Requirements: 3.5, 5.4_
