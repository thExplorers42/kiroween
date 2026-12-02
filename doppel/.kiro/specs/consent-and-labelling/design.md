# Design Document

## Overview

Four small pieces that every other spec depends on: the consent gate (`app/consent/page.tsx` plus a `useConsent()` hook), the label component (`components/OrganLabel.tsx`), the delete path (`wipeAll()` in `lib/store.ts` and `components/DeleteEverything.tsx`), and the server guard (`lib/server/limit.ts` and `lib/server/log.ts`). The `privacy-audit` and `copy-lint` hooks in `.kiro/hooks/` check the rules on every save, and `lib/store.test.ts` checks that delete leaves nothing.

## Architecture

```mermaid
flowchart TD
  subgraph Browser
    C[app/consent/page.tsx] -->|doppel:consent| LS[(localStorage doppel.*)]
    F[app/feed/page.tsx] -->|useConsent gate| C
    D[components/DeleteEverything.tsx] --> W[lib/store.ts wipeAll]
    W -->|DELETE per hosted room| R[app/api/rooms/code]
    W -->|remove keys| LS
    O[components/OrganLabel.tsx] -.used by.-> UI[every output]
  end
  subgraph Server
    API[app/api/*] --> L[lib/server/limit.ts]
    API --> G[lib/server/log.ts]
    L --> N[(Neon usage)]
  end
```

## Components and interfaces

### Consent

```ts
// lib/store.ts
export type Consent = { v: 1; at: number };
export function getConsent(): Consent | null;
export function setConsent(): Consent;

// lib/useConsent.ts
export function useConsent(opts: { require: boolean }): { ready: boolean; consent: Consent | null };
```

`app/feed/page.tsx` calls `useConsent({ require: true })`, which runs `router.replace("/consent")` when missing. `app/consent/page.tsx` shows three checkbox rows as 44 px tall labels, and a note on voice notes and cloning.

### Labels

```ts
// components/OrganLabel.tsx
export type Organ = "ear" | "stomach" | "memory" | "tongue" | "mouth" | "voicebox" | "nerves";
export function OrganLabel(props: { organ: Organ; mode?: "model" | "offline" }): JSX.Element;
export const ORGAN_LABELS: Record<Organ, { model: string; offline?: string }>;
```

The label text lives only in `ORGAN_LABELS`, copied from `.kiro/steering/voice-and-tone.md`, in sentence case in source and uppercased by CSS. `lib/clipboard.ts` exports `copyLabelled(text)` which appends `\ndrafted with Doppel`.

### Delete

```ts
// lib/store.ts
export function hostedRooms(): { code: string; hostToken: string }[];
export async function wipeAll(fetchImpl?: typeof fetch): Promise<{ roomsDeleted: number; roomsPending: number }>;
```

Order: delete rooms first (in parallel, 5 s timeout each, 404 counts as deleted), then clear storage, so a failure never leaves a token-less orphan the user cannot delete. `fetchImpl` is injectable for tests.

`components/DeleteEverything.tsx` sits in `components/HeaderMenu.tsx`, opens a confirm sheet with counts, uses `--warn`.

### Limits

```ts
// lib/server/limit.ts
import "server-only";
export type Bucket = "draft" | "voice" | "embed" | "transcribe" | "speak" | "roomCreate" | "poll";
export async function limit(req: Request, bucket: Bucket): Promise<{ ok: true } | { ok: false; reason: "rate_limited" | "daily_cap" }>;
export async function countModelCall(): Promise<void>;
```

- Sliding window counted in Neon: table `usage (day date, key text, n int, PRIMARY KEY (day, key))`, where key is `bucket:window:iphash` or `cap`. One `INSERT ... ON CONFLICT DO UPDATE SET n = usage.n + 1 RETURNING n` per check.
- The daily salt is `sha256(AZURE_FOUNDRY_KEY + utcDate)` truncated, so it is secret and rotates daily without storing anything.
- Without `DATABASE_URL`, a `Map` in module scope with the same windows.

### Logging

```ts
// lib/server/log.ts
import "server-only";
type Fields = {
  mode?: "model" | "offline"; status?: number; ms?: number;
  reason?: "no_key" | "rate_limited" | "daily_cap" | "timeout" | "bad_output";
  count?: number; kb?: number; room?: string;
};
export function log(route: string, fields: Fields): void; // one JSON line
```

The type has no string field that could carry content except `room`, which is a 5 character code.

## Data models

`Consent` is new and local only. `usage` is a new table. No changes to API types.

## Error handling

| Case | Behaviour |
|---|---|
| localStorage blocked (private mode) | Consent and twin held in memory for the session, with a banner "This browser won't keep your twin after you close it." |
| Room delete network error | Local data still cleared; message names the expiry time |
| Neon down during `limit()` | Fail closed to offline mode for model routes, so cost cannot run away |

## Testing strategy

- `lib/store.test.ts`: `wipeAll` with a fake `localStorage` and fake `fetch` leaves zero `doppel.*` keys, calls DELETE once per hosted room, treats 404 as deleted, and still clears local data when fetch throws.
- `lib/clipboard.test.ts`: `copyLabelled` output ends with "drafted with Doppel".
- `privacy-audit` hook on every save under `app/api/` or `lib/server/`: `limit()` called before model calls, offline path present, only `log()` used, no voice parameters beyond `STOCK_VOICES`.
- `copy-lint` hook on every save under `app/` or `components/`: organ label next to model output, no em dashes, twin whispers lowercase.
- Ship check step 5.7 walks delete end to end on the preview.
