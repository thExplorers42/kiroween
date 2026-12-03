# Bugfix: alerts can be resolved

## Status after the December 2026 rebuild

Acks still resolve alerts: the `ack` event and `/api/household/[code]/ack` clear the alert with that key, and `tests/ack-routes.test.ts` covers it. The family button is "I've checked".

Found by a judge-panel QA pass on the live app.

## Current behaviour

1. The elder says "help". The dashboard shows "Asha asked for help" with "Please call now." The alert stays for `HELP_WINDOW_MIN` (120 minutes), even when the elder then answers a family knock with "I am fine".
2. The family has no way to mark any alert (help, missed dose, quiet house, machine not answering, unanswered knock) as dealt with. Each one stays until its own time rule lets go.
3. The alert text says "call", but the dashboard has no way to call. The household already has a `phone` field (set in `/setup`, accepted by `PATCH /api/household/[code]`), and nothing shows it.

## Expected behaviour

1. A family member can press "I've checked in" on any alert in `StatusHero`. This records an `ack` event `{ key, by }` through a new family-only route, `POST /api/household/[code]/ack`. `computeStatus` drops any alert whose key has an `ack` event.
   - A quiet alert has the key `quiet:<reference time>`. After an ack it stays dropped until new voice moves the reference time and a later silence produces a new key.
   - A missed-dose alert key holds the medicine, slot and date, so an ack covers one slot on one day only.
2. When the elder answers a knock ("I am fine", by tap or voice) after a `help` event, that help alert is resolved automatically.
3. When `house.phone` is set, each alert and the status hero show a "Call <elderName>" `tel:` link styled as a primary button, 48 px tall. When it is not set, they show a quiet link "Add <elderName>'s phone number" that opens the House details section, where the phone number can be edited and saved.

## Unchanged behaviour

- All alert wording (titles and details) stays as it is.
- Alert keys, levels, the `push` flag, and push deduplication through `alerts_sent` stay as they are. An acked alert is simply not part of the status, so it is not pushed again.
- An ack never counts as a sign of the device being online or of voice. `ack` events are written by the family, like `alert` and `knock`.
- The device code still cannot reach family-only routes. The kitchen device never receives the phone number (`forDevice` already blanks it).
- Help alerts with no later knock answer, and all other alerts with no ack, behave as before.
- `lib/status.ts` stays pure and takes `now` as an argument.
- Privacy: an `ack` stores an alert key and the name the family typed. No audio, no transcript, no conversation text.

## Root cause

- `computeStatus` builds each alert from the event log and has no notion of "resolved". A `help` event produces `help:<id>` for 120 minutes, and nothing in the log can end it. `knock_answered` is only read by `knockStatus`, which does not look at help events.
- There is no event kind or route for the family to say "dealt with", so the status engine has nothing to read.
- `StatusHero` renders `title` and `detail` only. `house.phone` is loaded into the dashboard state but no component reads it, and the dashboard has no field to edit it.

## The fix

- `lib/types.ts`: add `"ack"` to `EventKind`.
- `lib/status.ts`:
  - Collect the keys of `ack` events. Drop alerts with those keys before the mood is computed.
  - Skip a `help` event when a `knock_answered` event exists at or after the help time.
  - Leave `ack` out of `lastSeen`, because the family wrote it, not the device.
- `app/api/household/[code]/ack/route.ts`: `POST`, using `loadFamilyHouse` (the device code gets 404), a per-IP rate limit, a 16 KB body limit and hand-written validation of `key` and `fromName`. The key must be one of the alerts currently shown. A key that is no longer shown writes nothing and returns the current state, so a double tap is harmless. The response is the house state.
- `components/family/StatusHero.tsx`: an "I've checked in" button on each alert, a Call button or an "Add <name>'s phone number" link on each alert and in the hero. The sender name comes from the same local storage entry as the knock and message forms.
- `components/family/HouseDetails.tsx`: a new "House details" section with a phone field, saved through `PATCH /api/household/[code]`, added to `FamilyDashboard.tsx`.
- `app/family/family.css`: styles for the new buttons.
- `.kiro/steering/privacy.md`: add the `ack` row to the event table.

## Regression tests

In `tests/status.test.ts` (pure logic):

- An ack drops its alert, and an unrelated alert stays.
- Acking one missed slot does not hide another missed slot, or the same slot on another day.
- A quiet ack stays dropped while nothing changes, and a new key after new voice and a new silence is shown again.
- A knock answered after a help event resolves the help alert. A knock answered before the help event does not.
- An ack does not make an offline device look online.

In `tests/ack-routes.test.ts` (route, memory store):

- The family code stores an ack and the alert disappears from the returned state.
- The device code gets 404 and stores nothing.
- Bad bodies (not JSON, missing key, bad key shape, empty name, 41 character name) get 400 and store nothing.
- A key that is not a current alert stores nothing and returns 200.
- The stored event holds only `{ key, by }`.
