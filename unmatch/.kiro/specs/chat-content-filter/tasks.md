# Implementation Plan

## Overview

Add two regression artifacts for the chat content filter fix. The fix itself is already in `api/chat.ts`, `api/_shared.ts` and `src/lib/beats.ts`.

## Tasks

- [x] 1. Add the wording regression test
  - Create or extend `src/lib/beats.test.ts` with a Vitest case that checks every non-null `BEATS` instruction against `/\bcon\b/i`, `/scam/i`, `/playbook/i`, `/stage:/i` and `/never said/i`
  - Add matcher self-checks: "conversation" passes, "a con" is caught
  - Run `npm test -- --run` and confirm it passes against the current `beats.ts`
  - _Requirements: 2.3, 2.7, 3.2, 3.4_

- [x] 2. Add the production smoke script
  - Create `scripts/smoke-chat.mjs` using built-in `fetch` only, base URL from argv with default `https://kiroween-unmatch.vercel.app`
  - Post BEATS 1, 2, 3 and one `mode: "finish"` request with the Jordan sample profile text and clone name "Nadroj"
  - Assert HTTP 200, `source === "ai"` and non-empty `messages`. Print beat id, source and status only, never message text. Exit 1 on any failure. Report `limited` separately from `fallback`
  - Note in the script header how it gets the BEATS instructions
  - _Requirements: 2.1, 2.6, 3.3, 3.6_

- [x] 3. Verify
  - Run `npm test -- --run`, `npm run lint` and `npm run build`
  - After the next deploy, run `node scripts/smoke-chat.mjs` and confirm all four cases report `ai`
  - Do not commit or deploy as part of this task
  - Status: tests, build and the production smoke run (4 of 4 `ai`, see `kiro-log/smoke-chat.txt`) pass. `npm run lint` (added as the TypeScript project check, `tsc -b`) passes.

## Notes

- Do not implement or deploy from the spec step. The orchestrator handles implementation and deploy.
- The smoke script sends sample profile text only, so it respects `privacy.md`.
