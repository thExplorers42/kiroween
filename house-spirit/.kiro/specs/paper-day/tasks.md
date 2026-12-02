# Implementation Plan: Paper day

## Overview

`lib/elder.ts` and `lib/day.ts` were written by another agent. This plan covers the spec and the tests. UI components and CSS are out of scope.

## Tasks

- [x] 1. Write the spec (`requirements.md`, `design.md`, `tasks.md`)
  - _Requirements: all_

- [x] 2. Write `tests/elder.test.ts`
  - Big button priority, wake moment, missed-dose state, taken beat boundaries, scene order.
  - _Requirements: 1.1 to 1.5, 2.1 to 2.4, 3.1 to 3.5, 4.1 to 4.5, 5.1 to 5.3_

- [x] 3. Write `tests/day.test.ts`
  - Ordering, first sign, chat merging, pinned doses, future doses, other-day exclusion.
  - _Requirements: 6.1 to 6.5, 7.1 to 7.4, 8.1 to 8.3, 9.1 to 9.3, 10.1 to 10.6_

- [x] 4. Run `npm test` and make it pass
  - _Requirements: all_

- [ ] 5. Walk `/home/<code>` and `/family/<code>` on the deployed app with the Playwright MCP server (not done: needs a deploy and the UI wiring of these modules)
  - _Requirements: 1.1 to 1.5, 6.1_

- [x] 6. Fix the `DayItem.detail` comment in `lib/day.ts`: it is seconds; the family timeline rounds to minutes (done by the UI author)
  - _Requirements: 7.2_
