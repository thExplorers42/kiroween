# Tasks: Check a Match

- [ ] 1. Engine
  - [ ] 1.1 Confirm `FLAGS` ids, names, weights and copy match `.kiro/steering/red-flags.md` exactly (Req 3.1, 3.3)
  - [ ] 1.2 Extract `levelFor` from `analyse` and test level boundaries (Req 3.2)
  - [ ] 1.3 Tests for `SCAM_EXAMPLE`, `NORMAL_EXAMPLE` and known false positives (Req 2.3, 3.2)
  - [ ] 1.4 `addMirroring` with yes/no and profile phrase counting (Req 4.1, 4.2, 4.3)
  - [ ] 1.5 Add `(account|card) (is )?(frozen|locked|blocked)` to `emergency` so SCAM_EXAMPLE also hits it (Req 3.3)

- [ ] 2. Screen
  - [ ] 2.1 `/check` route and entry links from Welcome and Clone Report (Req 1.1, 1.2)
  - [x] 2.2 Text area, Paste, Clear, examples, on-device notice (Req 2.1, 2.2, 2.5, 2.6)
  - [x] 2.3 Results: level label, category cards with why and what to do (Req 3.1, 3.3, 3.6, 3.7)
  - [x] 2.4 Highlighted text with labelled marks and jump-to-phrase (Req 3.4, 3.5)
  - [ ] 2.5 Mirroring question (Req 4.1)
  - [x] 2.6 Reporting resources, bank line, "Copy a summary" (Req 5.1, 5.2)
  - [x] 2.7 One primary action per state (Req 5.3)

- [ ] 3. Second opinion client
  - [x] 3.1 `src/lib/redact.ts` with tests (Req 6.2)
  - [x] 3.2 Opt-in button with disclosure note (Req 6.1)
  - [x] 3.3 Call `/api/check` with 8 s abort, merge as "Found by AI", fallback message (Req 6.3, 6.4, 6.5)

- [ ] 4. `/api/check`
  - [ ] 4.1 Shared limiter in `api/_lib/limit.ts`, used by chat and check (Req 7.2)
  - [ ] 4.2 Method, size and shape checks (Req 7.1)
  - [ ] 4.3 Prompt built from `FLAGS`, JSON response, 8 s abort (Req 7.3)
  - [ ] 4.4 Output validation: known ids, quotes present in text, length caps, no verdicts (Req 7.4)
  - [ ] 4.5 Metadata-only logging (Req 7.5)
  - [ ] 4.6 API tests with mocked fetch (Req 7)

- [ ] 5. Verify
  - [ ] 5.1 Playwright MCP: scam example, no requests before opt-in, blocked API fallback (Req 2.4, 6.5)
  - [ ] 5.2 Fetch MCP: reporting URLs resolve (Req 5.1)
