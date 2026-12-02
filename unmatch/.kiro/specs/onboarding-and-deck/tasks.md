# Tasks: Onboarding and Deck

- [ ] 1. Shared types and sample data
  - [ ] 1.1 `Prompt`, `Eyes`, `Profile`, `Persona` in `src/lib/types.ts` (Req 2, 4)
  - [ ] 1.2 `SAMPLE_PROFILE` in `src/data/sample.ts` with Jordan's details, bundled photo and eye positions (Req 1.2, 1.3)
  - [ ] 1.3 6 `PERSONAS` in `src/data/sample.ts` with decreasing `km` and photos in `public/personas/` (Req 4.1, 4.7, 5.3)

- [ ] 2. App shell and store
  - [ ] 2.1 `src/app/store.ts` reducer with `profile/set`, `profile/reset`, `wrongness/set`, `act/set` (Req 1.2, 2.7, 5.1)
  - [ ] 2.2 `PhoneFrame.tsx` 390px column and `App.tsx` act router writing `data-wrongness` on `:root`
  - [ ] 2.3 Tokens in `src/styles/tokens.css` for wrongness 0 to 4 (Req 5)

- [ ] 3. Welcome screen (Req 1.1, 1.2, 1.4)

- [ ] 4. Onboarding
  - [ ] 4.1 Step shell with indicator and disabled Next (Req 2.1, 2.5)
  - [ ] 4.2 Validators in `src/lib/validate.ts` with tests (Req 2.2, 2.3, 2.4)
  - [ ] 4.3 `OvalCrop` with drag and pinch zoom (Req 3.1)
  - [ ] 4.4 `src/lib/image.ts` `loadAndCrop` and `releasePhoto`, no network or storage imports (Req 3.2, 3.4, 3.6)
  - [ ] 4.5 File type and size errors (Req 3.5)
  - [ ] 4.6 "Your photo stays on this device" copy (Req 3.3)
  - [ ] 4.7 Skip photo path with silhouette (Req 2.6)

- [ ] 5. Deck
  - [ ] 5.1 `personasFor` interest borrowing in `src/lib/clone.ts`, plus tests (Req 4.7, 5.2)
  - [ ] 5.2 `SwipeCard` drag, threshold, spring back, exit (Req 4.2, 4.3)
  - [ ] 5.3 Pass and Like buttons and arrow keys (Req 4.4, 4.6)
  - [ ] 5.4 Reduced motion variant (Req 4.5)
  - [ ] 5.5 Dispatch wrongness per card (Req 5.1, 5.4)

- [ ] 6. Clone card
  - [ ] 6.1 `CloneCard` using `buildClone` and `UncannyFace` (Req 6.1, 6.2)
  - [ ] 6.2 `MatchOverlay` with "Say hi" into chat (Req 6.3)
  - [ ] 6.3 Pass-once reinsert, like-only (Req 6.4)

- [ ] 7. Verify
  - [ ] 7.1 Playwright MCP walk at 390x844 with sample profile (Req 1, 4, 6)
  - [ ] 7.2 Check network log has no image payloads (Req 3.4)
