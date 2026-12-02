# Tasks: medicine reminders

- [ ] 1. Add `meds` table and store methods
  - Schema in `lib/db.ts`; `listMeds`, `replaceMeds`, `deactivateMed` in `lib/store.ts` for Neon and memory.
  - _Requirements: 1.1, 1.4_

- [ ] 2. Implement slot logic in `lib/status.ts`
  - `localParts`, `slotsForDay`, `dueSlots`, `missedSlots` as pure functions with `now` and `tz` arguments.
  - Grace from `households.grace_min`, default 60.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

- [ ] 3. Implement `isConfirmPhrase` with negation handling
  - Uses `confirmPhrases` from `lib/i18n.ts` for all 4 languages.
  - _Requirements: 5.2_

- [ ] 4. Write `tests/status.test.ts` for slots and confirm phrases
  - Boundary minutes, late confirmation, simultaneous slots, timezone and midnight, negations.
  - _Requirements: 2.3, 2.4, 2.5, 2.7, 5.2_

- [ ] 5. Build meds API and editor
  - `/api/household/[code]/meds` GET and PUT with validation; `MedEditor.tsx` with not-a-medical-device note.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

- [ ] 6. Accept `dose_taken` events with dedupe
  - Validate `{ medId, slot, date, via }`; ignore duplicates; run alert evaluation after insert.
  - _Requirements: 4.1, 4.4, 5.1_

- [ ] 7. Device reminder timer
  - 30 s tick; speak on transition to due; group simultaneous slots; repeat every 15 min up to 3 times; speak on wake if still due.
  - _Requirements: 3.1, 3.3, 3.5, 3.6_

- [ ] 8. Huge button I TOOK IT mode
  - Relabel and glow while due; tap posts one event per due slot; thanks line; offline queue.
  - _Requirements: 3.2, 4.1, 4.2, 4.3_

- [ ] 9. Voice confirmation
  - Listen 8 s after reminder; accept chat `action` or keyword match; refuse when nothing is due; never store transcript.
  - _Requirements: 3.4, 5.1, 5.2, 5.3, 5.4_

- [ ] 10. Dashboard dose timeline
  - `DoseTimeline.tsx` with state words and late marker.
  - _Requirements: 2.1, 2.7_

- [ ] 11. Missed dose push alert
  - In `lib/alerts.ts`, key `missed:<medId>:<HH:MM>:<date>`; plain sentence for the rule on the dashboard.
  - _Requirements: 6.1, 6.2, 6.3_
