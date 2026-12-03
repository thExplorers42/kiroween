# Design

The beats are code, not a costume.

- `lib/health.ts` answers health turns before any model. Red flags write a `help` event with `via: "health"` and a short flag, never her sentence. `lib/status.ts` turns that into reason `emergency`.
- `lib/brief.ts` `nightClose` is the daily summary. Quiet plus a missed dose leads the brief with "The house has gone too quiet."
- Family tasks of type `ride` carry a place. Her phone shows Yes (opens Maps) and No. The link is her yes.
- `components/paper/FoldedHouse.tsx` is an SVG in normal flow. Landing stays one column below 960px, so 820px does not lay a picture over the words.
- Treat cards use paper tokens. The day list is paper tickets.
- Spoken lines stay in `lib/i18n.ts`, including Kannada. The spirit's persona is a warm family voice that always says it is the house spirit.
