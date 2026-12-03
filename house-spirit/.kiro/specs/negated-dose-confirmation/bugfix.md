# Bugfix: negated sentences confirm a dose

## Status after the December 2026 rebuild

The negated-dose guards still hold in en, hi and es, in `saysTookIt` and `guardDoseAction`. Polish was removed, so its cases and the Polish review task no longer apply.

## Current behaviour

`saysTookIt` in `lib/i18n.ts` tests each language's "took it" pattern against the whole sentence and ignores negation. These sentences record a dose as taken, so the family sees a medicine marked taken when it was not:

- en: "I didn't take it", "I have not taken it"
- es: "no la tomé", "todavía no la he tomado"
- hi: "maine dawa nahi li", "मैंने दवा नहीं ली", "abhi nahi li"
- pl: "nie wzięłam", "jeszcze nie wziąłem"

Two paths use it:

- `offlineChat` in `lib/ai.ts` returns `dose_taken` on a match.
- `chat` in `lib/ai.ts` backs up the model with `if (!action && saysTookIt(...) && ctx.dueMeds.length) action = "dose_taken"`, and also accepts the model's own `dose_taken` whatever the elder said.

## Expected behaviour

- A negation in the same clause as the "took it" words wins, whether it comes before or after the verb.
  - en: not, n't, never, forgot, yet to
  - es: no, todavía no, aún no, nunca, olvidé
  - hi: नहीं, नही, न, ना, भूल, nahi, nahin, na, bhool
  - pl: nie, jeszcze nie, nigdy, zapomniałam, zapomniałem
- A leading yes or no word followed by a positive clause stays positive: "no, I took it", "sí, ya la tomé", "haan, le li", "tak, wzięłam", "nie, wzięłam".
- When the model returns `dose_taken` but the elder's words contain a negation and no positive clause, the dose is not recorded. The reply is replaced by the offline line, so the spirit does not thank the elder for a dose they denied.
- All four languages are covered, and the English list also applies to every language.

## Unchanged behaviour

- Positive phrases still match: "I took it", "मैंने दवा ले ली", "maine dawa le li", "ya la tomé", "wzięłam lek".
- Unrelated questions do not match.
- `saysHelp` and `saysFine` are untouched. Help phrases are still checked before the model and the cap.
- The big button still confirms a dose with no words.
- No new strings, so the i18n key parity rules are unaffected. Nothing the elder says is stored.

## Root cause

`TOOK` holds one regular expression per language and `saysTookIt` returned `TOOK[lang].test(text)` on the whole sentence. A negated sentence contains the same verb as a positive one, so it matched. `saysFine` already had a `NOT_FINE` guard, and `saysTookIt` had none, although `lang-*.md` says to exclude matches preceded by a negation. The model backup in `lib/ai.ts` repeated the gap by trusting `action: "dose_taken"` without looking at the words.

## Fix

- `lib/i18n.ts`: add per-language `NEGATION` token patterns and a `FORGOT` stem pattern. Split the text into clauses on punctuation and on "but" words. `saysTookIt` is true when some clause matches a "took it" pattern and holds no negation. Export `hasNegation`.
- `lib/ai.ts`: add `guardDoseAction(lang, text, action)`, which drops `dose_taken` when the words are negated and no clause is positive. `chat` calls it and falls back to the offline answer when it drops the action.

## Regression tests

- `tests/i18n.test.ts`: every negated example above, both positive and negative cases in all four languages, a per-language coverage check, and `hasNegation`.
- `tests/ai-dose-guard.test.ts`: with no Azure variables set, `chat` takes the offline path and never returns `dose_taken` for the negated examples, and returns it for positive ones. `guardDoseAction` is tested directly for the model path.
