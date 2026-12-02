# Tasks: Precognitive Chat

- [ ] 1. Types and beat table
  - [ ] 1.1 Add `BeatId`, `Beat`, `Chip`, `ProfileText`, `ChatRequest`, `ChatResponse` to `src/lib/types.ts` next to the existing `ChatMsg` (Req 7.1)
  - [ ] 1.2 `src/lib/beats.ts` table with goals, flags, skews, chips (Req 1.1, 1.5, 2.1)
  - [ ] 1.3 `toProfileText` with explicit picks and caps, plus test that photo never appears (Req 7.7)

- [ ] 2. Time skew
  - [ ] 2.1 `skewTime` in `src/lib/time.ts` beside `clock`, capture `appOpenedAt` in `main.tsx` (Req 5.1, 5.2)
  - [ ] 2.2 Tests for every beat skew (Req 5.2)

- [ ] 3. Fallback script
  - [ ] 3.1 `src/lib/fallback.ts` lines and safe line per beat, deterministic pick (Req 8.2)
  - [ ] 3.2 Tests for placeholder fill and safe fallback (Req 8.2)

- [ ] 4. Reply client
  - [ ] 4.1 `src/lib/reply.ts` `getReply` with 6.5 s abort and fallback on every failure (Req 8.1, 8.4)
  - [ ] 4.2 `?offline=1` switch (Req 8.5)
  - [ ] 4.3 Minimum typing duration (Req 8.3)

- [ ] 5. Chat screen
  - [ ] 5.1 Message list in send order, skewed labels, `title` and SR text (Req 5.3, 5.4)
  - [ ] 5.2 Opening clone message quoting a prompt (Req 1.3)
  - [ ] 5.3 Chips row with one primary, glitch-free (Req 2.1, 2.2)
  - [ ] 5.4 Input always usable; disabled only while clone is typing (Req 2.3)
  - [ ] 5.5 Typing on focus from `ahead` onward, hide after blur (Req 3.1, 3.2, 3.3)
  - [ ] 5.6 Beat advance and wrongness dispatch (Req 1.2, 1.5)
  - [ ] 5.7 Reveal chip after `mirror` (Req 1.4)

- [ ] 6. Sentence finishing
  - [ ] 6.1 `src/lib/finish.ts` debounce, local topic completion, API fallback (Req 4.1, 4.2)
  - [ ] 6.2 Keep draft, switch primary chip to "Send anyway", one per beat (Req 4.3, 4.4, 4.5)
  - [ ] 6.3 Tests for local completion cases

- [ ] 7. Glitches
  - [ ] 7.1 Header name flicker (Req 6.1)
  - [ ] 7.2 Mirrored message for 500 ms on `before` (Req 6.2)
  - [ ] 7.3 Avatar switches to `UncannyFace intensity={0} mirror={false}` on `mirror` (Req 6.3)
  - [ ] 7.5 Tag each clone message with `uses` (prompt1, routine, pet_name, ...) for the Clone Report
  - [ ] 7.4 Reduced motion static variants (Req 2.4)

- [ ] 8. `/api/chat`
  - [ ] 8.1 Method, size, schema validation, reject `data:` strings (Req 7.2, 7.7)
  - [ ] 8.2 Hashed-IP sliding window and daily cap (Req 7.4)
  - [ ] 8.3 Azure gpt-5-mini call with system prompt and 6 s abort (Req 7.3, 7.5)
  - [ ] 8.4 Output sanitising and 160 char cut (Req 7.6)
  - [ ] 8.5 Metadata-only logging (Req 7.7)
  - [ ] 8.6 API tests with mocked fetch (Req 7)
  - [ ] 8.7 Set Azure env vars in Vercel project `kiroween-unmatch` (not in repo)

- [ ] 9. Verify
  - [ ] 9.1 Playwright MCP chat walk online, offline, and with `/api/chat` blocked (Req 2.1, 8.1)
  - [ ] 9.2 Inspect request bodies for image data (Req 7.7)
