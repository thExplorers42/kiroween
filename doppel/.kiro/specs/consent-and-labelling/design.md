# Design Document

## Overview

Consent and labelling is a set of rules that cut across every screen, so most of the code already exists in small pieces. This design does two things. It describes how the existing pieces meet requirements 1 to 9, and it plans ten fixes (OI-1 to OI-10) for the places where the code breaks a hard rule.

The existing pieces:

- Consent: `app/consent/page.tsx`, `setConsent()` and `useConsent()` in `lib/store.ts`, and the gate in `app/(app)/feed/page.tsx`.
- Organ names and activity: `ORGANS`, `pulse()` and `using()` in `lib/organs.ts`, shown by `components/OrganStrip.tsx`.
- Delete: `wipeAll()` in `lib/store.ts`, the Settings page, and `DELETE /api/rooms/[code]` backed by `deleteRoom()` in `lib/server/rooms.ts`.
- Limits and offline answers: `lib/server/limit.ts`, `lib/server/http.ts`, `lib/server/ai.ts`, `lib/fallback.ts`, and the routes under `app/api/`.

The new pieces are small: `lib/labels.ts` (one label source), `components/OrganLabel.tsx`, `lib/privacy.ts` (pure helpers for log fields and the salted IP hash), `lib/server/log.ts`, one new column on `rounds`, and three optional fields in `lib/types.ts`.

Design decisions:

- **Label strings live in `lib/labels.ts`, not `lib/organs.ts`.** `lib/organs.ts` starts with `"use client"` and imports React, so a plain Node test cannot treat it as a pure module. The new file imports only types.
- **Pure logic goes in `lib/` so `npm test` can reach it.** `lib/server/*` files will start with `import "server-only"`, which throws under plain Node. Anything that needs a unit test (the salted hash, the log field filter, the limit windows) sits in a pure `lib/` file, and the server file is a thin wrapper.
- **The copy line is not optional.** Rule 6 in the steering file is a hard rule. The checkbox that turns it off is removed rather than kept with a warning.
- **The code wins over `tech.md` where the two differ and no rule is broken.** See Deviations from tech.md.

## Architecture

```mermaid
flowchart TD
  subgraph Browser
    CS[app/consent/page.tsx] -->|setConsent| LS[(localStorage doppel.*)]
    FD[app/(app)/feed/page.tsx] -->|useConsent gate| CS
    LB[lib/labels.ts organLabel, COPY_LINE] --> OL[components/OrganLabel.tsx]
    OL --> SCR[Draft, Inbox, Anatomy, Feed, Guess, Meter]
    ORG[lib/organs.ts ORGANS, pulse, using] --> STRIP[components/OrganStrip.tsx]
    SCR -->|copy: text + COPY_LINE| CB[(clipboard)]
    ST[app/(app)/settings/page.tsx] -->|tap| WA[lib/store.ts wipeAll]
    WA -->|DELETE hostToken per room| RR
    WA -->|remove doppel.* keys, clear sessionStorage| LS
    CL[lib/client.ts] -->|POST| API
    CL -.network failure.-> FB[lib/fallback.ts in browser]
  end
  subgraph Server
    API[app/api/draft, voice, embed, speak, transcribe] --> LIM[lib/server/limit.ts limitModel]
    RR[app/api/rooms/code routes] --> RS[lib/server/rooms.ts]
    RR --> LIM
    LIM --> LC[lib/limitcore.ts CAPS, windows, memHit]
    LIM --> IPH[lib/privacy.ts ipHashFor]
    LIM --> DB[(Neon: hits, rooms, rounds)]
    RS --> DB
    API --> AI[lib/server/ai.ts Foundry calls with TIMEOUTS]
    LIM -->|ok false| OFF[Offline answer, mode offline]
    AI -->|timeout or bad output| OFF
    API --> LOG[lib/server/log.ts log]
    LOG --> PV[lib/privacy.ts formatLog, safeErrName]
  end
```

Data flow for one draft request:

1. The Draft_Screen calls `draft()` in `lib/client.ts`. `briefWithMemory` picks about 14 past messages and the call posts a `TwinBrief` to `/api/draft`.
2. The route validates with `sanitizeBrief`, `str` and `LIMITS`, then checks `modelConfigured()` and `limitModel(req, 1)`.
3. If either check says no, `generateDrafts(..., { offline: true })` returns drafts from `lib/fallback.ts` with `mode: "offline"` and status 200.
4. The client shows the MOUTH label for that `mode` through `components/OrganLabel.tsx`.
5. On Copy, the screen writes `withCopyLine(text)` to the clipboard.

## Components and Interfaces

### Consent (Requirements 1 and 2)

Existing, unchanged:

- `app/consent/page.tsx`: constant `TERMS` with ids `own`, `label`, `local`. The button calls `setConsent({ at: Date.now(), ownWriting: true, labelling: true })` then `router.push("/feed")`. It reads `useConsent()` to show the agreement date.
- `lib/store.ts`: `Consent = { at: number; ownWriting: true; labelling: true }`, `getConsent()`, `setConsent()`, `useConsent(): { ready: boolean; consent: Consent | null }`. The storage key is `K.consent = "doppel.consent.v1"`.
- `app/(app)/feed/page.tsx`: `if (ready && !consent)` returns the "Consent comes first." page and none of the ingest controls. The ingest path ends in `saveTwin(t)` at one call site. The other `saveTwin` calls pass `getDemoTwin()`.
- `lib/parse.ts`: `samplesFromChat(chat, me)` keeps only lines whose sender equals `me` and builds `context` from the lines before them. The voice-note picker in the Feed_Screen turns only the chosen speaker's segments into samples with `source: "voice"`.

New (OI-9): a "Privacy and delete" link to `/settings` on the consent page footer, `app/error.tsx` and `app/not-found.tsx`.

### Label source (Requirements 3 and 4, OI-1, OI-2)

New file `lib/labels.ts`, pure, type imports only:

```ts
import type { OrganId } from "./organs.ts";
import type { Mode } from "./types.ts";

/** Sentence case. CSS (.label) uppercases it. */
export function organLabel(organ: OrganId, mode: Mode = "model"): string;
export const COPY_LINE = "drafted with Doppel";
export function withCopyLine(text: string): string; // `${text}\n${COPY_LINE}`
```

Label strings, from the table in `.kiro/steering/voice-and-tone.md`:

| Organ | Mode | Returned text |
|---|---|---|
| ear | model | Fig. 1 · Ear, transcribe-diarize |
| gut | model | Fig. 2 · Gut, chat parser |
| memory | model | Fig. 3 · Memory, embeddings |
| memory | offline | Fig. 3 · Memory, word overlap |
| tongue | model | Fig. 4 · Tongue, stylometry |
| mouth | model | Fig. 5 · Mouth, gpt-5.4-mini |
| mouth | offline | Fig. 5 · Mouth, offline, stitched from your phrases |
| voicebox | model | Fig. 6 · Voice box, stock voice, not yours |
| nerves | model | Fig. 7 · Heart, live room |

Organs with no offline row in the steering table (ear, gut, tongue, voicebox, nerves) return their model text for either mode. The Ear offline case shows a stored sample transcript, which is not model output and carries the existing "stored transcript" tag instead. The Voice box offline case produces no audio.

New file `components/OrganLabel.tsx`:

```tsx
export function OrganLabel(props: { organ: OrganId; mode?: Mode; className?: string }): JSX.Element;
// renders <span className={`label ${className ?? ""}`}>{organLabel(organ, mode)}</span>
```

Placement per output:

| Requirement | Screen and file | Label |
|---|---|---|
| 4.1 | Draft_Screen, `app/(app)/draft/page.tsx`, replaces the "written by MOUTH gpt-5.4-mini" string | mouth, `res.mode` |
| 4.2 | `components/Meter.tsx` gets an optional `organ?: OrganId` prop and shows `OrganLabel organ="tongue"`. Draft and Inbox pass it. | tongue |
| 4.3 | Inbox_Screen line 173 replaces "twin · mouth" and "twin · stand-in" | mouth, `mode` |
| 4.4 | Anatomy_Screen blockquote replaces "· mouth, describing you" | mouth, `twin.voiceNotesMode` |
| 4.5 | Feed_Screen speaker list, plus the existing "stored transcript" tag | ear |
| 4.6 | Feed_Screen "Gut digested N messages" | gut |
| 4.7 | Draft_Screen memory button | memory, `res.memoryMode` |
| 4.8 | `components/Guess.tsx` stamp | mouth, `twinMode` |
| 4.9 | Room_Page footer sentence (exists, lines 74 to 76) | none, text only |

Types changed first, in `lib/types.ts`:

```ts
export type Mode = "model" | "offline";             // new alias, used by labels and responses
export type Twin = { /* existing */ voiceNotesMode?: Mode };
export type RoundPublic = { /* existing */ twinMode?: Mode };
```

`lib/client.ts` changes:

- `briefWithMemory(twin, query, k)` keeps its signature. A new `briefWithMemoryMode(twin, query, k): Promise<{ brief: TwinBrief; memoryMode: Mode }>` returns `"model"` when a query vector was obtained and `"offline"` otherwise. `briefWithMemory` calls it and returns `brief`.
- `DraftResult = DraftResponse & { brief: TwinBrief; memoryMode: Mode }`.
- The Feed_Screen stores `voiceNotesMode` from `VoiceResponse.mode` next to `voiceNotes`.

Reveal stamp (OI-2):

- `components/Guess.tsx`: replace the `twinBy` string prop with `twinMode?: Mode`. The stamp reads `TWIN` followed by `organLabel("mouth", twinMode)` when `twinMode` is set, and plain `TWIN · machine-made` when it is not set (rooms created before the column existed).
- `lib/game.ts`: `RoundState` gets `twinMode: Mode | null`, and `roundToPublic` copies it to `RoundPublic.twinMode` from `status === "revealed"` onward only, like `humanIndex`, so the mode does not tell the guesser which answer is the twin.
- `lib/server/rooms.ts`: `twinAnswerFor` returns `{ text: string; mode: Mode }`. Mode is `"model"` only when the text came from `generateDrafts` with `mode: "model"` and passed `twinAnswerOk`. Any text from `fallbackDrafts` or `perturb` is `"offline"`. `answerRound` writes it to `rounds.twin_mode`.
- `app/(app)/play/page.tsx`: the Solo_Game and `BeTheHuman` already hold the `draft()` result, so each passes `d.mode` to `Guess` as `twinMode`.

### Copy line (Requirement 5, OI-3)

`app/(app)/draft/page.tsx`:

- Remove `LABEL`, `labelOn`, `setLabelOn`, the checkbox row and the warning text.
- `copy(i)` writes `withCopyLine(texts[i])`, which reads the edited textarea value, so the edited text is copied (5.4).
- The Copy button becomes `Copy` with a second line inside the button, `<span className="label">adds "drafted with Doppel"</span>`, and `aria-label="Copy draft N and add the line drafted with Doppel"`. This puts the disclosure on the control before the tap (5.2).
- The `copied === -1` notice for a blocked clipboard stays (5.5). The `updateStats` call for non-demo twins stays (5.6).

### Voice box (Requirement 6, OI-7, OI-8)

`app/api/speak/route.ts`:

```ts
const ALLOWED = new Set(["text", "voice"]);
if (Object.keys(body).some((k) => !ALLOWED.has(k))) bad("field_unexpected"); // before the voice check
```

The rest stays: `str(body.text, "text", 600, { required: true })`, `voice` checked against `STOCK_VOICES`, `limitModel(req, 3)`, 503 `offline` and 429 `rate_limited`, headers `x-doppel-label` and `cache-control: no-store`.

`app/(app)/draft/page.tsx` read-aloud (OI-8):

- Show `OrganLabel organ="voicebox"` next to the "Read aloud" button on every draft, so the announcement comes before the tap.
- While `speaking === i`, show the same label with `role="status"` inside that draft's card, in addition to the "Speaking…" button text.
- The fixed sentence "VOICE BOX uses a synthetic stock voice. Doppel never clones your real voice." stays.

`app/api/transcribe/route.ts` stays as is: `MAX_BYTES = 8 MB`, `EXT` table, 413 and 415 codes, audio passed from memory to `transcribe()` in `lib/server/ai.ts`.

### Delete everything (Requirement 7, OI-9, OI-10)

`lib/store.ts`:

```ts
export async function wipeAll(): Promise<{ roomsDeleted: number; roomsFailed: number }>;
```

- For each `[code, hostToken]` in `getRooms()`, `fetch(`/api/rooms/${code}`, { method: "DELETE", body: JSON.stringify({ hostToken }) })`. A 2xx or 404 counts to `roomsDeleted`. Any other status or a thrown error counts to `roomsFailed`.
- After all requests settle, remove every key that starts with `doppel.`, run `sessionStorage.clear()`, then `bump()`.
- The two imports in the file (`./types`, `./replacement`) get a `.ts` extension so a Node test can load the module.

`app/(app)/settings/page.tsx`:

- On tap: `setState("wiping")`, button disabled with "Deleting…".
- If `roomsFailed === 0`: show the "Gone." status for 1.5 seconds, then `router.replace("/")` (7.11 and 7.12).
- If `roomsFailed > 0`: stay on the page and show "N rooms could not be reached and will delete themselves within 24 hours." with the "Back to the start" button (7.13).

`app/consent/page.tsx`, `app/error.tsx` and `app/not-found.tsx` each get a link "Privacy and delete" to `/settings` (OI-9). One tap to Settings plus one tap on the delete button is two taps in total (7.4).

Server side, already in place: `deleteRoom(code, hostToken)` in `lib/server/rooms.ts` compares `tokenHash(token)` with `timingSafeEqual`, answers 403 `not_host` or 404 `room_not_found`, and deletes the room, whose `rounds` rows cascade. `loadRoom` filters `expires_at > now()`, `createRoom` runs `DELETE FROM rooms WHERE expires_at < now()` first and sets `TTL_MS = 24 h`.

### Limits and offline answers (Requirement 8, OI-4)

Existing: `limitModel(req, weight = 1)` and `limitRoomCreate(req)` in `lib/server/limit.ts`, returning `LimitResult = { ok: true } | { ok: false; reason: "ip_minute" | "ip_day" | "global_day" | "rooms_hour" }`. `dbHit` upserts into `hits (key, count, window_end)` in one transaction. `hit()` falls back to `memHit` when the database throws.

Route behaviour:

| Route | Weight | Limit or no key | Model failure |
|---|---|---|---|
| `/api/draft` | 1 | 200, drafts from `lib/fallback.ts`, `mode: "offline"` | same |
| `/api/voice` | 1 | 200, `fallbackVoiceNotes`, `mode: "offline"` | same |
| `/api/embed` | 1 | 200, `{ vectors: [], mode: "offline" }` | same |
| `/api/rooms/[code]/answer` | 1 | 200, twin answer from `lib/fallback.ts` | same |
| `/api/speak` | 3 | 429 `rate_limited`, or 503 `offline` when no key | 503 `offline` |
| `/api/transcribe` | 3 | 429 `rate_limited`, or 503 `offline` when no key | 503 `offline` |
| `POST /api/rooms` | room limit | 429 `rate_limited` | n/a |

The client turns the 429 and 503 answers into the offline experience: `speak()` in `lib/client.ts` returns `null` and the Draft_Screen shows "The voice box is offline right now. The drafts still work."; `runTranscribe` in the Feed_Screen shows the 429 message or, for the sample note, the stored transcript with an offline tag.

Testing seam, new file `lib/limitcore.ts`: `CAPS`, `Window`, `windowEnd`, `memHit` and a pure `firstExceeded(counts, windows)`. `lib/server/limit.ts` imports them and re-exports `CAPS` and `LimitResult`, so the only place for numbers stays one object.

Salted IP hash (OI-4), new file `lib/privacy.ts`:

```ts
export function ipHashFor(ip: string, utcDay: string): string; // sha256(`doppel-ip:${utcDay}:${ip}`).slice(0, 32)
```

`ipHash(req)` in `lib/server/http.ts` calls `ipHashFor(clientIp(req), new Date().toISOString().slice(0, 10))`. Because the hash changes at UTC midnight, the per-IP day counter `d:<hash>` also resets at UTC midnight, which matches the "per UTC day" wording in the steering file.

### Server logging and secrets (Requirement 9, OI-5, OI-6)

New in `lib/privacy.ts` (pure):

```ts
export type OfflineReason = "no_key" | "rate_limited" | "daily_cap" | "timeout" | "bad_output";
export type LogFields = {
  mode?: "model" | "offline"; status?: number; ms?: number; reason?: OfflineReason;
  count?: number; room?: string; errName?: string;
};
export function safeErrName(e: unknown): string;               // e.name when e is an Error, else "unknown"
export function formatLog(route: string, fields: LogFields): string; // "[doppel] route {json of allowed keys}"
```

`formatLog` copies only the keys in `LogFields`, drops anything else at run time, and clamps strings to 40 characters.

New `lib/server/log.ts` (starts with `import "server-only"`): `export function log(route: string, fields: LogFields): void` calls `console.warn(formatLog(route, fields))`. It is the only file in `app/api/` or `lib/server/` allowed to touch `console`, which matches the exception already in `.kiro/hooks/scripts/privacy-grep.sh`.

Replace the six `console` calls:

| File | Today | After |
|---|---|---|
| `app/api/speak/route.ts` | `console.warn("[doppel] tts failed:", e.message)` | `log("speak", { status: 503, reason: "timeout" or "bad_output", errName: safeErrName(e) })` |
| `app/api/embed/route.ts` | same pattern | `log("embed", { mode: "offline", errName })` |
| `app/api/transcribe/route.ts` | same pattern | `log("transcribe", { status: 503, errName })` |
| `lib/server/ai.ts` (draft, voice) | `e.message` | `log("draft", { mode: "offline", errName })`, `log("voice", ...)` |
| `lib/server/http.ts` `handle()` | `e.message.slice(0, 200)` | `log("unhandled", { status, errName })` |

`foundryFetch` already throws `foundry_<status>` after discarding the body. `errName` carries only the class name (`Error`, `AbortError`, `SyntaxError`), so the status comes from the `status` field set where the route knows it.

`import "server-only"` is added as the first statement of `ai.ts`, `db.ts`, `http.ts`, `limit.ts`, `rooms.ts`, `validate.ts` and `log.ts` (OI-6). This adds the `server-only` package as a runtime dependency. The reason for the commit message: it makes the build fail if a client component imports a file that reads secrets, which is the failure the stack rule exists to prevent. Files in `lib/` that must stay testable under Node (`lib/privacy.ts`, `lib/limitcore.ts`, `lib/labels.ts`) do not import it.

Already true and kept: `json()` sets `cache-control: no-store`; the Speak_Route sets it for audio; `ai.ts` request bodies carry no user field; the secrets are read only in `lib/server/ai.ts` and `lib/server/db.ts`; `readJson(req, maxBytes)` answers 413 `too_large`.

Settings copy (9.10): the sentence "Message text is never logged." stays true after OI-5 is fixed. The sentence "A hashed copy of your IP address, for rate limits. It resets daily." becomes true after OI-4.

## Data Models

localStorage keys (all removed by `wipeAll()`):

| Key | Type | Notes |
|---|---|---|
| `doppel.consent.v1` | `Consent = { at: number; ownWriting: true; labelling: true }` | written by `setConsent()` |
| `doppel.twin.v1` | `Twin` | gains `voiceNotesMode?: Mode` |
| `doppel.rooms.v1` | `Record<string, string>` | room code to host token |
| `doppel.stats.v1` | `Stats` | feeds the Replacement meter; removed on wipe so the meter reads 0 |

Neon tables (`lib/server/db.ts`, created with `CREATE TABLE IF NOT EXISTS`):

- `rooms (code PK, host_token_hash, host_name, twin jsonb, created_at, expires_at)`. `host_token_hash` is `sha256("doppel-host:" + token)`.
- `rounds (code FK ON DELETE CASCADE, n, asker, question, asked_at, human_answer, twin_answer, human_index, guess)`. New column `twin_mode text`, added with `ALTER TABLE rounds ADD COLUMN IF NOT EXISTS twin_mode text` appended to the `DDL` array, so it runs once per instance on first use. Existing rows hold NULL and map to `twinMode: undefined`.
- `hits (key PK, count, window_end)`. Keys are `m:<ipHash>`, `d:<ipHash>`, `g:<utc date>` and `r:<ipHash>`. No raw IP is stored.

Shared types (`lib/types.ts`, changed first): `Mode`, `Twin.voiceNotesMode`, `RoundPublic.twinMode`.

## Error Handling

| Situation | Behaviour | Requirement |
|---|---|---|
| No consent when `/feed` opens | "Consent comes first." page and a link, no ingest controls | 2.1 |
| Clipboard blocked | Notice: long-press the draft to copy it | 5.5 |
| Extra key in the speak body | 400 `field_unexpected` | 6.2 |
| Voice not in `STOCK_VOICES` | 400 `voice_invalid` | 6.3 |
| Speak or transcribe failure or limit | 503 `offline` or 429 `rate_limited`, the client shows an offline notice | 6.7, 8.11, 8.12 |
| Audio over 8 MB or unknown MIME type | 413 `too_large`, 415 `unsupported_audio` | 6.9, 6.10 |
| Room delete returns 404 | Counted as deleted | 7.8 |
| Room delete fails (network or 5xx) | Local data still removed, `roomsFailed` shown with the 24 hour note | 7.9, 7.13 |
| Wrong host token on delete | 403 `not_host` | 7.15 |
| Malformed code or no such room | 404 `room_not_found` | 7.16 |
| Over a limit or no model key | Offline answer, status 200 (draft, voice, embed, room answer) | 8.7 to 8.10 |
| Model timeout or unusable body | Offline answer | 8.13 |
| `/api/draft` unreachable from the browser | `fallbackDrafts` in the browser, `mode: "offline"` | 8.14 |
| Neon unreachable | In-memory limiter, 10 per minute and 100 per day per instance | 8.15 |
| Unexpected route error | 500 `internal` (503 `db_unavailable` for room routes), log shows route, status and error name only | 9.3 |
| Request body over the cap | 413 `too_large` | 9.9 |

## Testing Strategy

`npm test` runs `node --test --experimental-strip-types lib/*.test.ts` with no network. Property tests need no new library: the repo has none, so properties use `node:test` with a seeded loop over generated inputs. Each test imports with the `.ts` extension.

| Test file | What it checks | Requirements |
|---|---|---|
| `lib/labels.test.ts` | Every (organ, mode) pair returns the exact strings in the table above. Offline mode returns the offline text for mouth and memory and the model text for the rest. Every string is sentence case with no capital-only words except the technology names. `withCopyLine(t)` equals `t + "\n" + "drafted with Doppel"`, and its last line is always the Copy_Line (property over generated strings, including empty and multi-line text). | 3.1, 3.2, 3.3, 5.1, 5.4 |
| `lib/privacy.test.ts` | `ipHashFor` is 32 hex characters, never contains the raw IP, differs for different days, and is equal for equal inputs. `formatLog` drops unknown keys and never outputs a value passed under a forbidden key (property: for random objects with extra string fields, no extra value appears in the output). `safeErrName` never returns the message of an error. | 8.16, 8.17, 9.1 to 9.4 |
| `lib/limitcore.test.ts` | `memHit` allows up to the cap and then returns the matching `reason`, window ends at the right time, weights add up, the global window is absent in the memory windows. `windowEnd("utc_day")` is the next UTC midnight. | 8.1, 8.3, 8.5, 8.6, 8.15 |
| `lib/store.test.ts` | With a fake `localStorage`, `sessionStorage` and `fetch`: after `wipeAll()` no key starts with `doppel.`, for any set of stored keys (property); `DELETE` is called once per hosted room with the host token; a 404 counts as deleted; a thrown fetch counts as failed and still clears local data. `setConsent` writes the record under `doppel.consent.v1`. | 1.5, 1.6, 7.5 to 7.9, 7.14 |
| `lib/game.test.ts` (extend) | `roundToPublic` hides `twinMode` before reveal and shows it after. | 4.8, 4.10 |
| `lib/fallback.test.ts` (existing) | Offline drafts are deterministic, which the offline routes rely on. | 8.7, 8.9, 8.10 |
| `lib/parse.test.ts` (existing, extend if missing) | `samplesFromChat(chat, me)` returns only the chosen sender and keeps others only as `context`. | 2.5, 2.6 |

Checks that are better as hooks or greps than unit tests:

- `privacy-grep.sh` already flags direct `console.*` calls and a missing `import "server-only"` in `lib/server/`. It covers 9.3, 9.4, 9.7 and 9.8 once OI-5 and OI-6 are fixed.
- A grep over `app/` and `components/` for hand-written label text such as `MOUTH gpt-5.4-mini`, `stand-in built` and `drafted with my` covers 3.4. This can be added to `.kiro/hooks/scripts/copy-lint.sh`.
- Route behaviour (6.1 to 6.3, 6.5, 6.9, 6.10, 8.2, 8.4, 8.7 to 8.12, 9.5, 9.9) is checked by calling the route handlers with a `Request` and no `AZURE_FOUNDRY_KEY`. These are example tests, not property tests, because the behaviour does not vary with input in a way that 100 runs would help. They run in a preview deploy check, since importing `lib/server/*` needs the Next build.

UI checks, run by the `doppel-qa` agent at 390 px: the consent button stays disabled until three boxes are ticked (1.4); `/feed` without consent shows the gate (2.1); each output shows its label (4.1 to 4.9); the Copy button shows the line before the tap and the clipboard ends with the line (5.1, 5.2); the VOICE BOX label shows before and during playback (6.6); delete is reachable in two taps from the landing, consent, error, not-found and every shell page (7.2 to 7.4); after delete the app is on `/` and `localStorage` has no `doppel.` key (7.12, 7.14).

## Deviations from tech.md

These are cases where the code and `.kiro/steering/tech.md` disagree and no rule in `consent-and-labelling.md` or `product.md` is broken. This design follows the code. They are not open issues.

- `/api/speak` and `/api/transcribe` answer 503 or 429 when offline or limited. `tech.md` says speak answers 204 and every limited model route answers 200. The clients handle these statuses as offline.
- The client has no `speechSynthesis` fallback for read-aloud. The Draft_Screen shows that the voice box is offline.
- The transcribe size limit is 8 MB in code and 4 MB in `tech.md`. The per-IP day counter in `limitModel` is a rolling 86,400 seconds before OI-4 and a UTC day after it.
- The counter table is `hits`, not `usage`. The global cap is 6,000, not 3,000.

## Open Issues

Each issue has one Fix task in `tasks.md`.

| Id | Problem | Fix in this design | Requirements |
|---|---|---|---|
| OI-1 | No shared label source. Screens write their own label text. The meter, the memory list and the voice description lack labels or offline variants. | `lib/labels.ts`, `components/OrganLabel.tsx`, `Twin.voiceNotesMode`, `briefWithMemoryMode`, placements in the table above | 3.1 to 3.4, 4.1, 4.2, 4.4 to 4.7 |
| OI-2 | The reveal stamp always names `gpt-5.4-mini`. `RoundPublic` has no mode. | `rounds.twin_mode`, `RoundState.twinMode`, `RoundPublic.twinMode`, `Guess` prop `twinMode` | 4.8, 4.10 |
| OI-3 | The copy line is optional and says "drafted with my Doppel". The button does not say it. | `COPY_LINE`, `withCopyLine`, remove the checkbox, put the line text on the Copy button | 5.1 to 5.3 |
| OI-4 | `ipHash()` has no daily salt. | `ipHashFor(ip, utcDay)` in `lib/privacy.ts` | 8.16, 8.17 |
| OI-5 | Six log calls write `e.message`. No log helper exists. | `lib/server/log.ts`, `formatLog`, `safeErrName` | 9.1 to 9.4 |
| OI-6 | No file in `lib/server/` has `import "server-only"`. | Add the `server-only` dependency with a written reason, import it in all seven files | 9.8 |
| OI-7 | The Speak_Route ignores extra keys. | Reject keys other than `text` and `voice` with 400 `field_unexpected` | 6.1, 6.2 |
| OI-8 | The VOICE BOX label is not shown while audio plays. | `OrganLabel organ="voicebox"` next to the button and as a status while speaking | 6.6 |
| OI-9 | Delete is three or more taps from the consent page, the error page and the not-found page. | "Privacy and delete" link on each | 7.4 |
| OI-10 | Delete does not return to the landing page. Failed room deletes are not reported. | `wipeAll()` returns `roomsFailed`, Settings redirects when it is zero and explains when it is not | 7.12, 7.13 |
