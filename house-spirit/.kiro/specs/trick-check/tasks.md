# Implementation Plan

## Overview

Built bottom-up: the pure guard and its tests first, then the event and status, the route, the device panel, the dashboard line, and an end to end walk. Each task links to the acceptance criteria in `requirements.md`. Only the first two tasks are done in this pass. No new runtime dependency.

## Tasks

- [x] 1. Write the pure guard in `lib/guard.ts`
  - Export `TrickVerdict`, `TrickKind`, `TrickSignal`, `TrickResult`, `checkMessage` and `TRICK_KIND_LABEL`.
  - Normalise text, detect the signals in English, Hindi, Hinglish and Spanish, strip negations and household passwords, apply the rules in the design order.
  - No clock, no network, no logging.
  - _Requirements: 1.1 to 1.5, 2.1, 3.1, 3.2, 4.1, 4.2, 5.1 to 5.3, 6.1, 7.1 to 7.3, 8.1 to 8.6, 9.1, 9.2, 10.1, 10.2, 11.1 to 11.3_

- [x] 2. Write `tests/guard.test.ts`
  - [x]* 2.1 Rule cases in four languages, with requirement numbers in the test names (66 tests, run with `npm test`)
    - _Requirements: 1.1, 1.3, 2.1, 3.1, 4.1, 5.1, 5.2, 6.1, 9.1_
  - [x]* 2.2 False-positive guards: legitimate OTP SMS, bank balance alert, family texts, wifi password, bank warning that never asks for an OTP
    - _Requirements: 1.3, 1.4, 3.2, 7.1, 7.2, 10.1_
  - [x]* 2.3 Shape tests: signal order, labels, non-string input
    - _Requirements: 10.2, 11.2, 11.3_

- [ ] 3. Add the event kind and status (built as the `trick` kind and `tricksToday` plus a `trick` alert in `lib/status.ts`, covered by `tests/status.test.ts`; 3.1 timezone boundary test not written)
  - Add `trick_checked` to `EventKind`, and a row to the table in `.kiro/steering/privacy.md` (the steering row is done; the type is not).
  - Add `tricksToday` to `HouseStatus`, computed in `lib/status.ts`.
  - [ ]* 3.1 Test the count over a timezone day boundary in `tests/status.test.ts`
  - _Requirements: 12.1, 12.3, 12.4_

- [x] 4. Add the check route `app/api/trick/route.ts` (built: validation, 404, rate limit, stores `{ verdict, kind, via, label, source }` with no text; the route tests in 4.1 are not written)
  - Hand validation, 16 KB limit, 404 for unknown codes, store only `{ verdict, kind, via }`, never log the body.
  - [ ]* 4.1 Route tests in `tests/trick-routes.test.ts`: 400, 404, safe stores nothing, stored event has no text
  - _Requirements: 12.1 to 12.3, 11.1_

- [ ] 5. Add the lines in `lib/i18n.ts` and `lib/spirits.ts`
  - One sentence per verdict and kind, one next step, in en, hi, es (pl as the repo requires).
  - [ ]* 5.1 Extend `tests/i18n.test.ts` so every language has every line
  - _Requirements: 13.1 to 13.3, 13.6_

- [x] 6. Build the device panel (built in `components/elder/TrickSheet.tsx`: paste, type, verdict card, trickster scene; the model can only make the verdict stricter, per `app/api/trick/route.ts`; not walked in a browser)
  - Paste box, share target in the web manifest, voice path through the existing speech code, verdict card, one flare under a second, reduced-motion fallback.
  - Nothing is called, sent or opened without her yes.
  - With an AI key the model may only rephrase the explanation; the verdict stays the guard's. Without a key the canned line is used.
  - _Requirements: 9.2, 13.1 to 13.5_

- [x] 7. Show tricks on the family dashboard (built: `trick` alert in `lib/status.ts`, `DayArc.tsx` line, `lib/brief.ts` Ask topic "tricks"; no test of the Ask answer) and in the Ask box
  - "N tricks turned away today" with `TRICK_KIND_LABEL`; Ask answers from the events only.
  - _Requirements: 12.4, 12.5_

- [ ] 8. Walk the demo with Playwright
  - Paste the fake KYC text, see the flare and the family line, in all four languages.
  - _Requirements: 13.1, 12.4_
