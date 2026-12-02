# Design Document

## Overview

Two pure modules and one screen. `lib/parse.ts` (GUT) turns raw text into `Sample[]`. `lib/style.ts` (TONGUE) turns `Sample[]` into a `StyleProfile` and scores text with `likeness()`. `app/anatomy/page.tsx` renders the profile through `components/Specimen.tsx` and `components/OrganDiagram.tsx`. Persistence goes through `lib/store.ts`. No server call is involved, so this feature works with no network at all.

## Architecture

```mermaid
flowchart LR
  A[paste / .txt / WhatsApp export] --> P[lib/parse.ts GUT]
  P -->|Sample[]| S[lib/store.ts saveTwin]
  S --> C[lib/style.ts computeProfile TONGUE]
  C -->|StyleProfile| S
  S --> V[app/anatomy/page.tsx]
  V --> K[components/Specimen.tsx]
  V --> O[components/OrganDiagram.tsx]
  C -.-> F[lib/__fixtures__/mara-profile.json via npm run fixtures]
```

## Components and interfaces

### `lib/parse.ts`

```ts
import type { Sample } from "./types.ts";

export type ParsedChat = {
  kind: "whatsapp" | "plain";
  senders: { name: string; count: number }[]; // empty for plain
  lines: { sender?: string; text: string; at?: number }[];
};

export function detectAndParse(raw: string): ParsedChat;
export function samplesFromPlain(raw: string, source: "paste" | "text"): Sample[];
export function samplesFromWhatsApp(chat: ParsedChat, me: string): Sample[];
export function dedupe(existing: Sample[], incoming: Sample[]): { added: Sample[]; duplicates: number };
```

- Detection: a file is WhatsApp when at least 60 percent of the first 50 non-empty lines match one of two regexes, Android `^(\d{1,2}/\d{1,2}/\d{2,4}), (\d{1,2}:\d{2})(?:\s?[ap]m)? - ([^:]+): (.*)$` or iOS `^\[(\d{1,2}/\d{1,2}/\d{2,4}), (\d{1,2}:\d{2}(?::\d{2})?)\] ([^:]+): (.*)$`. A leading U+200E mark is stripped first.
- Day and month order: if any date has a first number above 12, it is day first; otherwise month first. Timestamps become local Unix ms.
- Sample ids are a stable hash (FNV-1a, base 36) of `source + text + at`, so re-uploading the same export dedupes.
- Context: the nearest previous line from another sender within 6 hours, cut to 300 characters.

### `lib/style.ts`

```ts
import type { Sample, StyleProfile } from "./types.ts";

export function computeProfile(samples: Sample[]): StyleProfile;
export const LIKENESS_WEIGHTS: {
  length: number; casing: number; punctuation: number; emoji: number;
  laughsShorthand: number; opener: number; vocabulary: number;
};
export function likeness(text: string, profile: StyleProfile): { score: number; reasons: string[] };
export function whisperFor(profile: StyleProfile): string; // lowercase, no final period
```

- Tokenising: lowercase, split on whitespace and punctuation except apostrophes, keep emoji as separate tokens using `\p{Extended_Pictographic}`.
- Sorting: every `Ranked[]` sorts by count desc, then term asc, so ties are stable. This is what makes requirement 3.1 hold for any sample order.
- Common English list: a 2,000 word frequency list inlined as a string constant in `lib/english.ts` to keep `lib/style.ts` readable.
- Length fit: a Gaussian on word count using `avgWords` and `max(stdWords, 2)`.
- Casing fit, period, exclaim, question, ellipsis, emoji fit: for each binary feature, the score is `rate` if the text has it, `1 - rate` if not.
- Vocabulary: share of the text's non-stopword tokens that appear in `signatureWords`, `shorthand`, `laughs` or `openers`, capped at 1.
- Weights start at length 0.2, casing 0.2, punctuation 0.2, emoji 0.1, laughsShorthand 0.1, opener 0.1, vocabulary 0.1. The `fixtures-and-tests` hook recalibrates them if the own-corpus average drifts below 70.
- `reasons`: the two features with the lowest fit, mapped to fixed phrases.

### `lib/store.ts`

`loadTwin()`, `saveTwin(twin)`, `addSamples(samples)` which dedupes then recomputes the profile, `wipeAll()` (see the consent-and-labelling spec). Keys: `doppel.twin.v1`, `doppel.consent.v1`, `doppel.rooms.v1`.

### Screens

- `app/feed/page.tsx`: paste box, file input accepting `.txt`, sender picker sheet for WhatsApp, result summary. Redirects to `/consent` when `doppel.consent.v1` is missing.
- `app/anatomy/page.tsx`: reads the twin, renders cards and the organ diagram. "Thin specimen" stamp when `sampleCount < 20`.
- `components/OrganDiagram.tsx`: seven organs as an SVG with `data-state="idle|active|unused"`. A tiny event bus in `lib/organs.ts` (`pulse(organ)`) lets any screen light an organ while a call runs.

## Data models

`Sample`, `StyleProfile` and `Twin` from `lib/types.ts`, unchanged. The fixture file is a `StyleProfile` serialised with 2-space indentation and sorted keys.

## Error handling

| Case | Behaviour |
|---|---|
| Empty paste | Button disabled, helper text "Paste at least one message." |
| File over 5 MB | Rejected before reading, "That file is too big. Export one chat at a time." |
| WhatsApp export with one sender | Skip the picker, ask "Is this you?" |
| localStorage full | Keep the newest 3,000 samples, tell the user how many were dropped |
| Unknown date format | Treat as plain text, say "Could not read dates. Imported as plain text." |

## Testing strategy

- `lib/parse.test.ts`: Android and iOS fixtures, multiline messages, media lines, day first and month first dates, sender picking, context window.
- `lib/style.test.ts`: order invariance, rate bounds, laugh and shorthand detection, the Mara fixture comparison, held-out average of 70 or more using a 5-fold split of the seed corpus, the formal sentence scoring 35 or less.
- No network in either file. Both run under `npm test`.
- The `fixtures-and-tests` hook runs `npm run fixtures` and `npm test` on every save of `lib/style.ts`, `lib/seed.ts`, `lib/game.ts` or `lib/fallback.ts`.
