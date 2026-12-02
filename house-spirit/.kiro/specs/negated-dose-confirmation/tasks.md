# Tasks: negated dose confirmation

- [x] 1. Add `NEGATION` and `FORGOT` patterns and clause splitting to `lib/i18n.ts`; make `saysTookIt` clause aware; export `hasNegation`.
- [x] 2. Add `guardDoseAction` to `lib/ai.ts` and use it on the model's `dose_taken`.
- [x] 3. Add regression tests to `tests/i18n.test.ts` for negated and positive sentences in en, hi, es and pl.
- [x] 4. Add `tests/ai-dose-guard.test.ts` for the offline path and `guardDoseAction`.
- [x] 5. Run `npm test` and `npx tsc --noEmit` until they pass.
- [ ] 6. Ask a native speaker to review the Hindi and Polish negation lists (not done: needs a person).
