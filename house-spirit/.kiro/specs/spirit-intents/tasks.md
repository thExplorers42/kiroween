# Implementation Plan

## Overview

Pure parser first, tests with it. Wiring into the chat route and the device comes after. No new dependency.

## Tasks

- [x] 1. Write the pure parser in `lib/intent.ts`
  - Export `Intent`, `parseIntent`, `findPerson`, `findPlace`.
  - _Requirements: 1.1 to 1.3, 2.1 to 2.4, 3.1 to 3.3, 4.1 to 4.5, 5.1 to 5.3, 6.1 to 6.3, 7.1 to 7.4, 8.1, 9.1, 9.2_

- [x] 2. Write `tests/intent.test.ts`
  - [x]* 2.1 Priority conflicts and safety cases
    - _Requirements: 1.1, 1.2, 2.2, 3.2, 8.1_
  - [x]* 2.2 People and places matching in four languages
    - _Requirements: 4.1 to 4.5, 6.1 to 6.3_
  - [x]* 2.3 Music queries, next dose, treats, who, none, robustness
    - _Requirements: 5.1 to 5.3, 7.1 to 7.4, 9.1_

- [x] 3. Run `npm test` and fix failures in the code (guard and intent tests pass: 128 tests)

- [x] 4. Call the parser from `app/api/chat/route.ts` before the model (built: `parseIntent` runs before the model in `app/api/chat/route.ts`; the tests cover the parser, not the route)
  - Fixed answers for help, trick and dose_question; no model call for them.
  - _Requirements: 1.3, 2.4_

- [x] 5. Act on call, music and directions on the device, after her yes (built: `ConfirmSheet` in `components/elder/Sheets.tsx` has Yes and No, and `ElderApp.tsx` records `opened` only on Yes; no automated test)
  - _Requirements: 4.1, 5.1, 6.1_
