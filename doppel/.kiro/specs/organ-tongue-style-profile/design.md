# Design Document

## Overview

Four pure modules, one store and two screens.

- `lib/parse.ts` and `lib/unzip.ts` (GUT) turn pasted text, `.txt` files and WhatsApp exports (`.txt` or `.zip`) into `Sample[]`, keeping only the user's own lines.
- `lib/style.ts` (TONGUE) turns `Sample[]` into a `StyleProfile` and scores text with `likeness()`.
- `lib/store.ts` keeps the twin in `localStorage`.
- `app/(app)/feed/page.tsx` is the intake and build screen. `app/(app)/anatomy/page.tsx` draws the profile. `components/OrganStrip.tsx` and `lib/organs.ts` light the organs.
- `scripts/fixtures.ts`, `lib/__fixtures__/mara-profile.json` and `lib/fixtures.test.ts` pin the profile of the Mara seed corpus. These three files are planned and do not exist yet. The `fixtures` npm script is also missing.

No server call is involved. The feature works with no network.

This design describes the code as it is. Where the code breaks a steering rule, the rule is the target and the case is listed under Open issues.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    IN[paste / .txt / .zip] --> Z[lib/unzip.ts firstTextFromZip]
    IN --> P[lib/parse.ts GUT]
    Z --> P
    P -->|ParsedChat| PICK[Sender picker in feed/page.tsx]
    PICK -->|samplesFromChat| PEND[Pending_List state]
    P -->|samplesFromPlain| PEND
    PEND --> C[lib/style.ts computeProfile TONGUE]
    C -->|preview| PEND
    PEND -->|Build| SAVE[lib/store.ts saveTwin]
    C --> SAVE
    SAVE --> LS[(localStorage doppel.twin.v1)]
    LS --> AN[app/anatomy/page.tsx]
    AN --> L[likeness, likenessBreakdown]
    ORG[lib/organs.ts pulse / using] --> STRIP[components/OrganStrip.tsx]
    PEND -.pulse gut, tongue.-> ORG
  end
  SEED[lib/seed.ts DEMO_SAMPLES] --> FS[scripts/fixtures.ts]
  FS --> FX[lib/__fixtures__/mara-profile.json]
  FX --> FT[lib/fixtures.test.ts]
  C --> FT
```

## Components and interfaces

### `lib/parse.ts` (GUT)

```ts
export type ParsedChat = {
  senders: { name: string; count: number }[];
  messages: { sender: string; text: string; at?: number }[];
};
export function looksLikeWhatsApp(raw: string): boolean;
export function parseWhatsApp(raw: string): ParsedChat;
export function samplesFromChat(chat: ParsedChat, me: string): Sample[];
export function samplesFromPlain(raw: string, source: Sample["source"]): Sample[];
export function newId(): string;
```

- Header detection uses one regex, `HEADER_RE`, covering iOS and Android headers, `/`, `.` and `-` separators, 12-hour times and year-first dates. `matchHeader` is internal. Criteria: 3.1 to 3.3.
- Date order: `dayFirst` defaults true, flips to false when a second number is above 12, and flips back to true when a first number is above 12. A first number above 31 means year first. Criteria: 3.4, 3.5, 3.6.
- Continuation lines join to the entry above. `isSystem` checks the body against `SYSTEM_RES`. A body with no `: ` after the header has no sender and is dropped. Criteria: 3.7 to 3.9.
- `senders` sort by count descending, then name ascending. Criterion: 3.10.
- `samplesFromChat` keeps only `sender === me`. For each kept message it walks back over the user's own run, then collects other senders' messages while each gap is at most `CONTEXT_GAP_MS` (12 hours) and the total stays within `MAX_CONTEXT` (280 characters). Ids are `"w" + hash(text + "\0" + index)`. Criteria: 3.13 to 3.16.
- `samplesFromPlain` splits on blank lines, joins wrapped prose with the two rules below, caps each sample at `MAX_SAMPLE` (1,200), dedupes by text, and ids as `"p" + hash(text + "\0" + index)`. Criteria: 2.1 to 2.8.
- Prose rule: more than one line and the mean length of all but the last line is at least 45, with at least half of those lines not ending in sentence punctuation. Long rule: mean line length at least 80.
- `hash` is FNV-1a 32-bit in base 36. `newId` uses `crypto.getRandomValues` when present. Criterion: 2.9.

### `lib/unzip.ts` (GUT)

```ts
export async function firstTextFromZip(buf: ArrayBuffer): Promise<string | null>;
```

Reads the end-of-central-directory record, then the central directory. It prefers an entry matching `_chat.txt`, then any `.txt`. Method 0 is decoded directly. Method 8 is inflated with `DecompressionStream("deflate-raw")`. It returns `null` for every other case. Criteria: 1.5 to 1.7.

### `lib/style.ts` (TONGUE)

```ts
export function tokenize(text: string): string[];
export function extractEmoji(text: string): string[];
export function isLaugh(token: string): boolean;
export const SHORTHAND: Set<string>;
export const STOPWORDS: Set<string>;
export function emptyProfile(): StyleProfile;
export function computeProfile(samples: Sample[]): StyleProfile;
export type LikenessPart = { label: string; score: number; note: string };
export function likenessBreakdown(text: string, profile: StyleProfile): LikenessPart[];
export function likeness(text: string, profile: StyleProfile): number;
```

- `features(text)` computes the per-message flags that both `computeProfile` and `likeness` use, so the two cannot drift apart.
- Signature words use the rank of a word in the inlined `COMMON_WORDS` list (about 800 words, rank = index + 1, unknown words rank 3,000) to predict `expectedShare = 0.06 / rank`. Score is `count * ln(count / (expected * totalWords + 0.5))`. Criterion: 4.9.
- Phrases come from `clauses(text)`, which split on `. ! ? \n , ; : ( ) …`, so n-grams do not cross punctuation. Criteria: 4.10, 4.11.
- Every ranked list sorts by count descending, then term ascending, which is what makes order invariance hold. Criteria: 4.1, 4.14.
- `likeness` builds parts with `parts()`: length 18, casing 22, punctuation 22, emoji 14, vocabulary 20, laugh up to 10, stretch up to 6. Then it adds the caricature bonus, shrinks short texts toward 60, shrinks scores above 60 for corpora under 30 samples (factor `0.7 + sampleCount / 100`), applies a soft ceiling above 85, and clamps to 0 to 99. Criteria: 5.1 to 5.7.
- The weights are literals inside `parts()`. They are not an exported constant yet. See Non-blocking gaps.

### `lib/store.ts`

`getTwin()`, `saveTwin(twin)`, `getConsent()`, `wipeAll()`, `useTwin()`, `useConsent()`. Keys: `doppel.consent.v1`, `doppel.twin.v1`, `doppel.rooms.v1`, `doppel.stats.v1`. `saveTwin` retries without `vectors` when the first write throws, and returns `{ ok, droppedVectors }`. Criteria: 8.5 to 8.7.

### `lib/organs.ts` and `components/OrganStrip.tsx`

- `ORGANS` lists seven organs with `id`, `name`, `tech`, `job`.
- Module state holds `{ active, uses, offline? }` per organ. `pulse(id, ms = 1400, offline?)` raises both counts and lowers `active` after `ms`. `using(id, work)` does the same around a promise, keeps the organ lit 500 ms after it settles and reads `mode` from the result. `useOrgans()` is a `useSyncExternalStore` hook. Criteria: 7.6, 7.7.
- `OrganStrip({ highlight? })` renders a button with seven cells and the `ABBR` map. A cell has classes `on` (active), `used` (uses above 0), `hl` (highlighted) and `offline`. The button toggles the sheet and sets `aria-expanded`. Criteria: 7.1 to 7.5.
- `components/Shell.tsx` renders the strip in the header of every `(app)` screen. Criterion: 7.8.

### `app/(app)/feed/page.tsx`

State: `tab`, `name`, `pending` (Pending_List), `paste`, `chat` (ParsedChat), `chatErr`, voice state, `building`, `buildErr`. `existing = twin && !twin.demo ? twin : null`, so a borrowed Mara twin is never extended. Criterion: 1.13.

Flow:

1. `useConsent()` returns no consent: render the consent prompt only. Criterion: 1.1.
2. Paste tab: `add(samplesFromPlain(paste, "paste"))`. Criterion: 1.2.
3. Chat tab: `onFile(f)` reads `.zip` through `firstTextFromZip`, otherwise `f.text()`. `looksLikeWhatsApp` decides between the picker and `samplesFromPlain(raw, "text")`. Criteria: 1.3, 1.4, 1.9.
4. The picker lists `chat.senders` and calls `add(samplesFromChat(chat, name))` then `setChat(null)`. Criteria: 3.12, 3.15, 3.17.
5. `add` pulses `gut` (900 ms) and `tongue` (1,200 ms), skips texts already saved or pending, and keeps the newest 2,000 pending. Criteria: 1.10 to 1.12.
6. `preview = computeProfile([...existing.samples, ...pending])` feeds the summary line. Criterion: 8.1.
7. `build()` checks the 5-sample floor, calls `computeProfile`, embeds, describes the voice, calls `saveTwin` and routes to `/anatomy?new=1`. Criteria: 8.2 to 8.5.

The embedding and voice description steps belong to the MEMORY and MOUTH specs. This spec covers the profile and save.

### `app/(app)/anatomy/page.tsx`

`Anatomy` renders a loading line, `Empty` or `Specimen`. `Specimen` derives `voiceCount`, `chatCount`, `vecCount`, runs `likeness` and `likenessBreakdown` on the probe, and renders: header, organ tallies (`Organ` with tags GUT, EAR, MEM, TNG), length histogram, `habits` bars with percentage text, laugh, emoji, signature words, phrases, openers, shorthand and the tongue test. Criteria: 6.1, 6.3 to 6.8, 6.11.

### `scripts/fixtures.ts` (planned)

Imports `DEMO_SAMPLES` from `lib/seed.ts` and `computeProfile` from `lib/style.ts` with `.ts` extensions. It writes `JSON.stringify(sortKeys(profile), null, 2) + "\n"` to `lib/__fixtures__/mara-profile.json`. `package.json` gets `"fixtures": "node --experimental-strip-types scripts/fixtures.ts"`. `lib/seed.ts` imports `./types` only as a type, which strip-types erases, so it loads without a bundler. The `fixtures-and-tests` hook already calls `npm run fixtures` when the script exists. Criteria: 9.1, 9.2, 9.5.

### `lib/fixtures.test.ts` (planned)

Reads the Fixture_File, computes `computeProfile(DEMO_SAMPLES)`, flattens both to dotted paths and fails with one line per differing field (`field: stored X, computed Y`). A missing file fails with "run npm run fixtures". It also holds the Mara calibration checks. `npm test` runs `lib/*.test.ts`, so it is picked up with no script change. Criteria: 9.3 to 9.6, 5.8, 5.9.

## Data models

`Sample`, `Ranked`, `StyleProfile` and `Twin` from `lib/types.ts`, unchanged. Notes:

- `Sample.context` is the only place another sender's text is stored. It is capped at 280 characters.
- `ParsedChat` is local to `lib/parse.ts` and the feed page state. It holds every sender's lines and is dropped after the pick.
- `Twin.profile` is recomputed from all samples on every build. It is never edited by hand.
- The Fixture_File is a `StyleProfile` serialised with sorted keys.

## Error handling

| Case | Behaviour | Criteria |
|---|---|---|
| No consent | Consent prompt, no intake control, nothing saved | 1.1, 8.7 |
| Zip with no text entry, unsupported method, no `DecompressionStream` | `null`, "Couldn't find a chat inside that file..." | 1.7 |
| File read throws | "Couldn't read that file." | 1.8 |
| WhatsApp-looking file with no messages | "That looked like WhatsApp but had no messages." | 3.11 |
| Invalid date in a header | Message kept, `at` omitted | 3.6 |
| Fewer than 5 samples at build | "Give it at least a few messages first." | 8.2 |
| Fewer than 40 samples | Rough-sketch note, build allowed | 8.3 |
| `localStorage` full | Retry without vectors, then "This browser is out of storage space. Try fewer messages." | 8.5 |
| Empty profile in `likeness` | Returns 50 for non-blank text, 0 for blank | 5.2 |
| Fixture file missing or stale | `lib/fixtures.test.ts` fails with a field diff or a hint | 9.3, 9.4 |

## Testing strategy

All tests run under `npm test` (`node --test --experimental-strip-types lib/*.test.ts`) with no network.

- `lib/parse.test.ts` exists. It covers iOS, Android, 12-hour and dotted dates, multiline messages, system lines, `looksLikeWhatsApp`, `samplesFromChat` context and stable ids, `samplesFromPlain` prose and cap, and `newId`. To add: year-first dates, day-first versus month-first inference, the 12-hour context gap, the 280-character context cap, other senders never appearing as samples, and a round-trip check that a re-parsed export yields identical ids.
- `lib/unzip.test.ts` is new. It builds a stored zip and a deflated zip in memory (Node `zlib.deflateRawSync`), then checks the `_chat.txt` preference, the `.txt` fallback and every `null` case.
- `lib/style.test.ts` exists. It covers the empty profile, emoji grapheme handling, fixed-corpus numbers, signature items, trigram subsumption, own-corpus and formal calibration, determinism and the breakdown parts. To add: order invariance (shuffled input gives a deep-equal profile), bucket edges at 3, 4, 7, 8, 15, 16, 30 and 31 words, rounding digits, and the 0 to 99 bounds.
- `lib/fixtures.test.ts` is new: fixture comparison, 5-fold held-out average of at least 70 and the formal sentence at 35 or less, both on the Mara_Corpus.
- Screens are not unit tested. Check them with the Playwright MCP server at 390 px: consent gate, paste and file flows, picker, build, anatomy cards, tongue test and organ strip pulses. The `doppel-qa` agent walks this.
- Privacy check: `grep` shows no `fetch` and no `lib/server` import in `lib/parse.ts`, `lib/unzip.ts` and `lib/style.ts`. Criteria 1.9, 4.15, 6.11.

## Correctness properties

A property is a statement that holds for all valid inputs. These are checked with generated or shuffled inputs in `lib/style.test.ts`, `lib/parse.test.ts` and `lib/fixtures.test.ts`.

1. **Order invariance.** For any list of samples and any permutation of it, `computeProfile` returns deep-equal profiles. Validates 4.1, 4.14.
2. **Bounds.** For any text and any profile, `likeness` returns an integer from 0 to 99, and every rate in `computeProfile` output is from 0 to 1. Validates 4.3, 5.1.
3. **Determinism.** Calling `likeness`, `computeProfile` or `samplesFromPlain` twice on the same input returns equal results. Validates 2.8, 5.1.
4. **Own lines only.** For any parsed chat and any sender `me`, every sample from `samplesFromChat(chat, me)` has text equal to one of `me`'s messages, and no other sender's text appears as a sample. Validates 3.13, 3.15.
5. **Re-parse stability.** Parsing the same export twice gives the same sample ids. Validates 3.16.
6. **Bucket total.** The sum of `lengthBuckets` equals `sampleCount`. Validates 4.5.
7. **Zip round trip.** For any text, a zip built with method 0 or method 8 around it makes `firstTextFromZip` return that text. Validates 1.5, 1.6.
8. **Fixture idempotence.** Running the Fixture_Script twice yields identical bytes. Validates 9.2.

## Open issues

These are cases where the code breaks a steering rule. Each has a Fix task in `tasks.md`.

1. **Organ labels are missing or non-standard.** `.kiro/steering/consent-and-labelling.md` rule 5 and the label table in `.kiro/steering/voice-and-tone.md` require `Fig. 4 · Tongue, stylometry` on TONGUE output and `Fig. 2 · Gut, chat parser` on the parse summary. The anatomy cards, the tongue test meter and the organ tallies use bare tags (`GUT`, `TNG`), and the feed summary says "Gut digested N messages". Requirements 1.14 and 6.9. Fix tasks 4.5 and 5.4.
2. **The sender picker lists only 8 senders.** `chat.senders.slice(0, 8)` in `app/(app)/feed/page.tsx` hides every other sender, so a person in a group with more than 8 members who is not among the top 8 cannot pick their own name. Consent rule 3 says the user picks their own sender name. Requirement 3.12. Fix task 1.5.
3. **The empty anatomy copy differs from the steering line.** Code says "No twin on the table yet." The voice-and-tone examples set "No specimen yet. Feed it at least 20 messages." The build gate in the feed is 5 samples, not 20, so the line and the gate disagree. Requirement 6.2 follows the steering line. Fix task 5.2 changes the copy. The owner must decide whether to raise the build gate (code 5, criterion 8.2) to match.
4. **Mara calibration is not tested, and the fixture does not exist.** `.kiro/steering/product.md` sets a held-out likeness average of 70 or more on Mara's seed corpus as the success bar, and the `likeness-calibration` hook expects a formal sentence at 35 or less. No test checks either, and `lib/style.test.ts` uses a 30-line corpus written in the test with a formal limit of 40. Requirements 5.8, 5.9 and 9.6. Fix tasks 3.1 to 3.3. If the measured numbers miss the limits, adjust only the weights in `lib/style.ts` and report before and after.

## Non-blocking gaps

These differ from the original draft or from a clean design, but break no steering rule. They are recorded so nobody assumes otherwise.

- No "thin specimen" stamp and no `whisperFor()`. The code has neither, so the spec has no requirement for them.
- Likeness weights are literals in `parts()`. The `likeness-calibration` hook text says "one exported constant". Extracting it is a safe refactor, not scheduled here.
- The "22 style features" value on the TNG tally in `app/(app)/anatomy/page.tsx` is a hard-coded number.
- Draft cap values differ from the code: 600-character lines became 1,200, a 6-hour context window became 12 hours, a 3,000-sample cap became 2,000 pending samples, the 2,000-word English list became about 800 words, and a "3 samples" minimum for signature words became a count of 2. The spec follows the code.
- No file size limit on `.txt` or `.zip` input. The file is read in the user's own browser.
- The length histogram exposes counts only through the bar `title`. The habit rates are text.
- `.zip` input uses only the first matching text entry.
- Dates are read in the browser's local time zone, so `at` differs between machines in different zones.
