# Design Document

## Overview

Three parts. `lib/replacement.ts` is the pure score. `lib/store.ts` keeps the counters (`Stats`) in localStorage and exposes `useReplacement()`. Screens call `updateStats()` at the moment something happens, and `components/Replacement.tsx` renders the chip and the card. No server is involved.

## Architecture

```mermaid
flowchart LR
  D["app/(app)/draft: copy"] -->|draftsCopied| U[lib/store.ts updateStats]
  I["app/(app)/inbox: thread done"] -->|suggested, twinFirst, inboxReplies, inboxByTwin| U
  R["app/(app)/r/[code]: reveal"] -->|friendGuesses, friendPickedTwin| U
  P["app/(app)/play: solo reveal"] -->|soloRounds, soloFooled only| U
  U --> LS[(localStorage doppel.stats.v1)]
  LS --> H[useReplacement]
  H --> F[lib/replacement.ts replacement]
  F --> C[components/Replacement.tsx ReplacementChip, ReplacementCard]
```

## Components and interfaces

### `lib/replacement.ts`

```ts
export type ReplacementInput = {
  draftsCopied: number; suggested: number; twinFirst: number;
  inboxReplies: number; inboxByTwin: number;
  friendGuesses: number; friendPickedTwin: number;
};
export const STAGES: readonly { at: number; name: string; line: string }[];
export function replacement(x: ReplacementInput): {
  value: number;
  stage: (typeof STAGES)[number];
  parts: { label: string; value: number; weight: number }[];
};
```

- `sat(n, full)` clamps `n / full` to 0..1.
- Each part's `value` is clamped to 0..1, then `value = round(sum(part.value * part.weight))`.
- Stage selection uses `max(1, value)` once any counter is above 0, so the first copied draft already reads "drafting".

### `lib/store.ts`

- `Stats = ReplacementInput & { soloRounds; soloFooled; yourLikeness: number[]; twinLikeness: number[] }`.
- `getStats()` merges stored values over `emptyStats()`, so new counters added later default to 0.
- `updateStats(fn)` writes and notifies subscribers through the same `useSyncExternalStore` store as the twin.
- `useReplacement()` returns `replacement(getStats())` and re-renders on change.
- `wipeAll()` removes `doppel.stats.v1` with every other `doppel.*` key.

### Inbox stages

`app/(app)/inbox/page.tsx` maps the thread index to a stage with `stageOf(index)`: the first threads are "drafting" (draft on tap), the middle are "suggesting" (offer unasked), the last are "pre-typing" (types on arrival with `components/useTypewriter.ts`). Each thread reports an `Outcome { thread, by: "twin" | "you", first, suggested, twin, you? }` and the page converts it to a `Stats` update. Updates are skipped when `twin.demo` is true.

### Components

- `ReplacementChip`: header link with the value and an `aria-label` naming value and stage. Renders nothing before hydration so the server HTML has no wrong number.
- `ReplacementCard`: value, stage, line, five-step arc, parts as `earned/weight`, phosphor when the value is 60 or more.

## Data models

`ReplacementInput` and `Stats` as above. No API types.

## Error handling

| Case | Behaviour |
|---|---|
| localStorage blocked | Counters live in memory for the session, the meter still renders |
| Corrupt `doppel.stats.v1` | `read()` falls back to `emptyStats()` |
| Demo twin active | No counter changes, so a judge's demo never inflates a real user's meter |

## Testing strategy

- `lib/replacement.test.ts` (run by `npm test` and by the `fixtures-and-tests` hook on every save of `lib/replacement.ts`): untouched is dormant at 0; one copied draft is drafting and below 20; a full run is 100 and replaced; one lucky friend round adds 14 or less and less than five rounds; value stays in 0..100 with inconsistent counters.
- Ship check: play one hosted round where the friend picks the twin and confirm the chip value rises; Delete everything and confirm it shows 0.
