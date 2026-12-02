# Implementation Plan

- [ ] 1. Server guard first, so every route can use it
  - [ ] 1.1 Write `lib/server/log.ts` with the restricted `Fields` type
    - _Requirements: 5.1, 5.2_
  - [ ] 1.2 Write `lib/server/limit.ts`: daily salted IP hash, buckets and windows, Neon `usage` upsert, global cap, 7 day cleanup, in-memory fallback
    - _Requirements: 4.1, 4.2, 4.3, 4.5, 4.6_
  - [ ] 1.3 Make every model route return its offline answer with status 200 when `limit()` says no, and set `Cache-Control: no-store` on responses with user text
    - _Requirements: 4.4, 5.3_

- [ ] 2. Consent
  - [ ] 2.1 Add `getConsent` and `setConsent` to `lib/store.ts`, and `lib/useConsent.ts`
    - _Requirements: 1.1, 1.4_
  - [ ] 2.2 Build `app/consent/page.tsx` with the three statements, the disabled Continue and the voice note line
    - _Requirements: 1.2, 1.3, 1.4, 1.6_
  - [ ] 2.3 Gate `app/feed/page.tsx` and leave the Mara demo ungated
    - _Requirements: 1.1, 1.5_

- [ ] 3. Labels
  - [ ] 3.1 Build `components/OrganLabel.tsx` with `ORGAN_LABELS` copied from the voice-and-tone steering
    - _Requirements: 2.1, 2.2_
  - [ ] 3.2 Write `lib/clipboard.ts` `copyLabelled` and its test
    - _Requirements: 2.4_
  - [ ] 3.3 Audit every screen for outputs without an `OrganLabel`, using the `copy-lint` hook output
    - _Requirements: 2.3, 2.5_

- [ ] 4. Delete everything
  - [ ] 4.1 Write `hostedRooms` and `wipeAll` in `lib/store.ts` with injectable `fetch`
    - _Requirements: 3.3, 3.4, 3.5_
  - [ ] 4.2 Write `lib/store.test.ts`: zero keys left, one DELETE per room, 404 counts as deleted, fetch failure still clears local data
    - _Requirements: 3.4, 3.5, 3.6_
  - [ ] 4.3 Build `components/DeleteEverything.tsx` in `components/HeaderMenu.tsx` with the red confirm sheet and counts, and the "Deleted." notice on `/`
    - _Requirements: 3.1, 3.2, 3.3_

- [ ] 5. Private mode
  - [ ] 5.1 In-memory fallback in `lib/store.ts` when localStorage throws, with the banner
    - _Requirements: 1.4, 3.6_
