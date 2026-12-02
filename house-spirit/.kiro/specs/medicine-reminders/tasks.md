# Implementation Plan: medicine reminders

## Overview

Reconciled against the built code. A task is ticked only when its code exists and its behaviour is covered by a test or is plainly present in the code. Tests were read, not run.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "3", "13", "14", "16", "17", "18", "21", "22", "23", "25"] },
    { "id": 1, "tasks": ["4", "5", "15", "19", "20", "24"] }
  ]
}
```

Tasks 2, 6 to 12 are done and are not scheduled.

## Tasks

- [ ] 1. Add `deactivateMed` and soft removal to the meds store (not built: `lib/store.ts` has `listMeds` and `replaceMeds` for Neon and memory, but no `deactivateMed`; `replaceMeds` deletes removed rows)
  - Table `meds` and `replaceMeds` exist in `lib/store.ts`. History for a removed or renamed med is orphaned.
  - _Requirements: 1.4, 1.5_

- [x] 2. Implement slot logic in `lib/status.ts` and `lib/time.ts`
  - Built as `doseSlots` and `slotsToConfirm` in `lib/status.ts`, `localParts` and `zonedToUtc` in `lib/time.ts`. The names `slotsForDay`, `dueSlots`, `missedSlots` from the first draft do not exist.
  - Grace comes from `households.grace_min`, default 60. Tests: upcoming, due, missed at exactly 60 minutes, taken, yesterday's event, tunable Grace, DST.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.8_

- [x] 3. Implement Confirm_Phrase matching with negation handling (built in `lib/i18n.ts`, see `negated-dose-confirmation` spec)
  - Positive matching for all 4 languages exists. Add a negation check per language, as the `lang-*.md` steering files require.
  - _Requirements: 5.2, 5.3, 5.4_

- [ ] 4. Write tests for slot boundaries and confirm phrases (not built: `tests/status.test.ts` lacks the 59-minute case, simultaneous slots and the local-midnight boundary; `tests/i18n.test.ts` lacks negation cases)
  - Exists: boundary at 08:00, 08:30, 09:00, late-day events, `slotsToConfirm`, positive and unrelated phrases.
  - _Requirements: 2.3, 2.4, 2.5, 5.4_

- [ ] 5. Build meds save path and editor validation (not built: no separate `/meds` route and the Server drops invalid meds silently; `MedsEditor.tsx` has no medical-device sentence)
  - Built: `PATCH /api/household/[code]` with `parseMeds`, `MedsEditor.tsx`, `MedRows.tsx` with client validation (name and at least one time) and an "active" checkbox.
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 6. Accept `dose_taken` events with dedupe through the Server
  - `app/api/household/[code]/events/route.ts` calls `confirmDoses` in `lib/doses.ts`, which writes `{ medId, slot, date, via }` for each confirmable slot and returns `{ confirmed, late, next }`. Alert evaluation runs after the write. Dedupe works through slot state, not an index. The client sends only `via`.
  - _Requirements: 4.1, 4.2, 4.4_

- [x] 7. Device reminder timer
  - `components/machine/Device.tsx`: 30-second check, one reminder naming all due meds, repeats 15 minutes apart at most 3 times (counter in `localStorage`), speaks at the first check after wake. Reminders also cover slots missed for less than 3 hours. No test.
  - _Requirements: 3.1, 3.3, 3.5, 3.6_

- [x] 8. Huge button I TOOK IT mode
  - `Machine.tsx` and `Device.tsx`: button relabelled and coloured green while a slot is due or missed, tap posts `dose_taken`, thanks line from `doseLine`, offline line on failure with the button kept. Reduced-motion and haunt-tier behaviour of the ring was not verified line by line.
  - _Requirements: 3.2, 3.7, 4.1, 4.3, 4.4_

- [x] 9. Voice confirmation through chat
  - `app/api/chat/route.ts` confirms on `action: "dose_taken"` and replaces the reply with `doseLine`; `lib/ai.ts` accepts the model action and backs it up with the keyword match; offline path returns `dose_taken` on a keyword match; nothing due returns the "nothing due" line; only a `chat` count event is stored. No test for the route.
  - _Requirements: 5.1, 5.2, 5.3, 5.5, 5.6_

- [x] 10. Dashboard slot list
  - `components/family/TodayMeds.tsx` (the first draft called it `DoseTimeline.tsx`): time, med, dose label, icon and state words "Taken HH:MM", "Due now", "Not confirmed", "Later today", plus "N of M taken".
  - _Requirements: 2.2, 2.7_

- [x] 11. Missed dose push alert
  - `computeStatus` in `lib/status.ts` emits key `missed:<medId>:<HH:MM>:<date>` with `push: true` (tested); `dispatchAlerts` in `lib/push.ts` claims the key and sends (the claim is tested, the dispatch is not); `RuleSentences.tsx` shows the Grace sentence; `due` is a watch with no push; the daily cron evaluates non-demo households.
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

- [x] 12. Demo household clock and seed
  - `lib/house.ts` `houseNow`, `lib/demo.ts` seed (morning taken, one dose due, one in the evening), `app/api/household/[code]/demo-skip/route.ts` with 403 for non-demo, 409 near the end of day, cap at 22:30 Local. Untested.
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [ ] 13. Make the spoken reminder say the dose label and the spoken option (not built: `remind(name, meds)` in `lib/i18n.ts` names the med only and says "Press the big button")
  - Add the dose label and "say I took it or tap the big button" in all four languages. Keep names, labels and phrases in `lib/i18n.ts`.
  - _Requirements: 3.1_

- [ ] 14. Listen for 8 seconds after a reminder (not built: the Device never opens the microphone by itself after a reminder)
  - After `say(remind...)`, start `listen(true)` for 8 seconds and pass the text through `converse`. Keep the big button working if there is no microphone.
  - _Requirements: 3.4_

- [ ] 15. Queue a failed confirmation and retry (not built: a failed POST only speaks the offline line)
  - Keep `{ via, at }` in `localStorage`, retry on the next heartbeat, and let the Server accept an original tap time.
  - _Requirements: 4.5_

- [ ] 16. Show late doses on the Dashboard (not built: no `late` field on `DoseSlot`)
  - Add `late` to `doseSlots` when `takenAt` is at or after slot time plus Grace, and mark it in `TodayMeds.tsx`. Add a test.
  - _Requirements: 2.7_

- [ ] 17. Add the not-a-medical-device sentence to the Medicines section and the slot list (not built: only `PrivacyCard.tsx`, `KnockCard.tsx` and the landing page carry it)
  - Put "Reminders do not replace a carer or medical advice" in `MedsEditor.tsx`, `TodayMeds.tsx`, and translate it for the Device if medicine data is shown there.
  - _Requirements: 1.6_

- [ ] 18. Validate meds on the Server and answer 400 with a reason (not built: `parseMeds` drops invalid items silently)
  - Return `{ error }` for blank names, no valid times, more than 12 meds, or more than 6 times. Align name and dose label limits (code 60 and 60, first draft 60 and 40).
  - _Requirements: 1.2, 1.3_

- [ ] 19. Keep history when a med is removed or renamed (not built: removal deletes the row, rename changes the id)
  - Either soft-delete with `active = false` or keep ids stable across renames, and update the Dashboard wording to match.
  - _Requirements: 1.4, 1.5_

- [ ] 20. Write tests for `confirmDoses`, `parseMeds` and the dose routes (not built: none exist)
  - Cover: early confirmation window, missed slot confirmed late, nothing due, duplicate tap, `via` values, 12-med and 6-time limits, no transcript in stored events.
  - _Requirements: 1.2, 4.2, 4.4, 5.1, 5.5, 5.6_

- [ ] 21. Close the duplicate-confirmation race (not built: no unique index on `(medId, slot, date)`)
  - Add a unique key or an insert-if-absent step in `confirmDoses` and test two concurrent calls.
  - _Requirements: 4.4_

- [ ] 22. Do not claim an alert key when nobody can be told (not built: `dispatchAlerts` claims first)
  - Claim only after at least one subscription exists and push is configured, or record "unsent" and retry. Add a test with a fake store.
  - _Requirements: 6.1, 6.2_

- [ ] 23. Guard the model action against nothing being due (not built: `lib/ai.ts` accepts the model's `dose_taken` as given)
  - Ignore the action unless a Due_Slot exists, and test it.
  - _Requirements: 5.1_

- [ ] 24. Write tests for the demo seed and `demo-skip` (not built: no demo test file)
  - Cover the seeded slot states, the 403 and 409 cases, the 22:30 cap, and offset use in `houseNow`.
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [ ] 25. Update the privacy steering to match the code (not built: `.kiro/steering/privacy.md` lists `chat_turn` and 30-day event retention; code writes `chat` and keeps 60 days)
  - Decide which is right and change the other. The `alert` event also stores `reason` and `title`, which the table does not list.
  - _Requirements: 5.6_

## Notes

- Ticked tasks 7, 8, 9, 11 and 12 have little or no automated test coverage. They are ticked because the code is plainly present, not because a test proves it.
- Tasks 13 to 25 are new and come from gaps found in reconciliation.
