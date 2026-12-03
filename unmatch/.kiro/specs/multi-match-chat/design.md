# Design Document

## Overview

Unmatch gains five pure modules and one new screen. The Clone chat, beats, reveal and report stay as they are.

- `src/lib/matching.ts`: match decisions and deck order (Req 1, 2, 3).
- `src/lib/replies.ts`: `classify` and `replyFor` (Req 8, 9, 12, 16).
- `src/lib/threads.ts`: thread helpers, sort, unread (Req 5, 6, 7).
- `src/data/voices.ts`: one `PersonaVoice` per Persona plus the Clone's voice (Req 4).
- `src/lib/chatApi.ts`: new `askPersona` beside `askClone` (Req 10, 14).
- `api/chat.ts`: new `persona` mode (Req 11).
- `src/screens/PersonaChat.tsx`: new screen (Req 7, 10, 15).
- Edits to `App.tsx` (store), `Discover.tsx`, `Chats.tsx`, `Chat.tsx`, `MatchOverlay.tsx`, `TabBar.tsx`.

Two facts about the existing code shape the design:

- `src/lib/fallback.ts` does not exist. The Clone fallback lives in `BEATS[n].lines` and `finishFallback` in `src/lib/beats.ts`. The new fallback goes in `src/lib/replies.ts` as requested, and `beats.ts` is not touched.
- The store in `App.tsx` is `useState`-based, not a reducer, and `api/chat.ts` answers `{ messages, source }` instead of the `{ fallback: true }` shape in `privacy.md`. The design extends what exists. Failures are `messages: null`, which the client treats as fallback.

## Architecture

```mermaid
flowchart LR
  D[Discover] -->|like| M[matching.ts]
  M -->|match| S[(App store: matches, threads)]
  S --> C[Chats list]
  C --> P[PersonaChat]
  C --> K[Chat clone]
  P --> A[chatApi.askPersona]
  P --> R[replies.replyFor]
  A -->|POST mode persona| API[api/chat.ts]
  K --> R
```

`src/lib/` modules import only from `types.ts`, `clone.ts` and `data/voices.ts`. `api/chat.ts` imports `redflags.ts` and `types.ts` only. Screens never import each other.

## Components and Interfaces

### Types (added to `src/lib/types.ts`, shared by `src/` and `api/`)

```ts
export type PersonaId = 'sam' | 'lena' | 'arjun' | 'maya' | 'theo' | 'rosa'
export type MatchId = PersonaId | 'clone'

export type Intent =
  | 'greeting' | 'how_are_you' | 'what_do_you_do' | 'where_are_you' | 'age'
  | 'interests' | 'weekend' | 'food_drink' | 'about_prompt' | 'date_suggestion'
  | 'compliment' | 'is_real' | 'rude' | 'question' | 'statement'

export const INTENTS: readonly Intent[] = [
  'greeting', 'how_are_you', 'what_do_you_do', 'where_are_you', 'age', 'interests', 'weekend',
  'food_drink', 'about_prompt', 'date_suggestion', 'compliment', 'is_real', 'rude', 'question', 'statement',
] as const

/** Banks keyed by Intent. Every bank has at least 4 variants. Tokens: {user} {town} {interest} {job} {prompt}. */
export type PhraseBank = Record<Intent, readonly string[]>

export type PersonaVoice = {
  id: PersonaId | 'clone'
  /** Sent to the model. At most 300 characters. */
  description: string
  opensChat: boolean
  /** Lower-case words that make a question count as about_prompt. */
  promptKeywords: readonly string[]
  /** Date ideas, all public places before 6 pm. */
  dateIdeas: readonly string[]
  bank: PhraseBank
  /** Asked after a statement, and as the second line of a two-line reply. */
  questionBack: readonly string[]
}

export type ThreadMsg = {
  id: string
  from: 'me' | 'them'
  text: string
  /** Real Date.now(). Persona threads never skew time. */
  ts: number
}

export type Thread = {
  matchId: PersonaId
  matchedAt: number
  messages: ThreadMsg[]
  /** Time the user last opened the thread. 0 = never. */
  readAt: number
}

export type MatchState = {
  /** Personas the user liked and who matched. Insertion order is match order. */
  matched: PersonaId[]
  threads: Partial<Record<PersonaId, Thread>>
  /** Personas swiped left and not yet shown again. Deck order, no duplicates. */
  passed: PersonaId[]
}

export type ReplyInput = {
  voice: PersonaVoice
  persona: Persona
  user: Profile
  message: string
  /** The Persona's most recent lines, newest last. Excluded from the result. */
  previous?: readonly string[]
}

export type PersonaChatRequest = {
  mode: 'persona'
  persona: { id: string; name: string; age: number; job: string; voice: string; prompts: Prompt[]; interests: string[] }
  profile: { name: string; age: number; town: string; job: string; prompts: Prompt[]; interests: string[] }
  history: { from: 'me' | 'them'; text: string }[]
  message: string
}

export type PersonaChatResponse = { messages: string[] | null; source: 'ai' | 'fallback' | 'limited' }
```

### `src/lib/matching.ts`

```ts
export const MIN_MATCHES = 2
export const MAX_MATCHES = 4

export function hash32(s: string): number          // FNV-1a, unsigned 32-bit
export function hash01(s: string): number          // hash32 / 2^32, in [0, 1)
export function profileSeed(p: Profile): string    // lower-cased name | age | sorted interests. No photo.

export function matchScore(p: Profile, persona: Persona): number
// hash01(profileSeed(p) + '|' + persona.id) + 0.12 * min(3, sharedCount(p.interests, persona.interests))

/** Rank by score descending, id ascending. Count = clamp(#(score >= 0.55), 2, 4). Take the top `count`. */
export function decideMatches(p: Profile, personas: Persona[]): Set<PersonaId>

export function cloneSlot(p: Profile): 3 | 4 | 5   // 3 + hash32(name|age) % 3

/** Personas in existing order with the Clone inserted at cloneSlot. */
export function buildDeck(p: Profile, personas: Persona[], clone: Clone): (Persona | Clone)[]

/** Wrongness while swiping before reveal: 0, 1 or 2 (Req 2.6 to 2.8). */
export function deckWrongness(deckIndex: number, cloneIndex: number): 0 | 1 | 2
```

Input to `decideMatches` is the output of `personasFor(profile, PERSONAS)`, so a later Persona shares more interests. That is the existing "in common climbs" ladder and it also nudges later cards to match.

`deckWrongness`: `0` when `deckIndex < cloneIndex - 2`, `1` when `cloneIndex - 2 <= deckIndex < cloneIndex`, `2` otherwise. `App.tsx` uses it in place of `deckIndex >= 6 ? 2 : deckIndex >= 4 ? 1 : 0`.

### `src/lib/replies.ts`

```ts
export function normalise(message: string): string
// lower-case, strip surrounding punctuation, collapse whitespace

export function classify(message: string, voice: Pick<PersonaVoice, 'promptKeywords'>): Intent

export function replyFor(input: ReplyInput): string[]   // 1 or 2 lines, each 1..220 characters

export function cloneAck(input: Omit<ReplyInput, 'persona'> & { clone: Clone }): string
// One line in the Clone's voice for a Typed_Message (Req 12).
```

Classification order is fixed (Req 8.3): `rude`, `is_real`, `date_suggestion`, `compliment`, `about_prompt` (needs a question and a keyword), `how_are_you`, `what_do_you_do`, `where_are_you`, `age`, `weekend`, `food_drink`, `interests`, `greeting`, `question`, `statement`. Each rule is a case-insensitive regex tested on `normalise(message)`. `greeting` only matches when the message starts with hi, hey, hello, hiya, yo, morning or evening. `question` matches a trailing `?` or a leading question word.

`replyFor` steps:

1. `intent = classify(message, voice)`.
2. `seed = hash32(persona.id + '|' + normalise(message))`.
3. `bank = voice.bank[intent]`. Fill tokens with `fill()`: `{user}` first name (40), `{town}` town short (60), `{interest}` (30), `{job}` persona job, `{prompt}` a fragment of the Persona prompt, at most 60 characters.
4. Take variants starting at `seed % bank.length` and walk forward until one is not in `previous` (compared after `normalise`). Banks have at least 4 variants and `previous` holds at most 3, so one always remains. If none remains anyway, take the first `questionBack` variant that differs.
5. Intents `statement`, `question`, `greeting` and `compliment` get a second line from `questionBack`, picked the same way. Others return one line.
6. `clampLine` removes em dashes and cuts at 220 characters on a word boundary. Templates are written to stay under 140 characters before fill, so the cut is a safety net.
7. Interests intent: `{interest}` is the first shared interest, else `persona.interests[0]`. `date_suggestion` picks from `voice.dateIdeas`.

`cloneAck` uses `voice 'clone'`, the same classify, one line, built from the user's own prompt or interest ("Oat flat white, extra hot. I remember."). It is warm and never threatening. It is filtered against beat lines for the profile so it never duplicates one.

### `src/data/voices.ts`

`VOICES: Record<PersonaId | 'clone', PersonaVoice>`. Voice descriptions (each at most 300 characters):

| id | opensChat | Voice |
|---|---|---|
| sam | false | Dry, bookish, kind. Short sentences. Recommends a book instead of answering straight. |
| lena | true | Quick and playful. Teases a little. Talks about clay, coffee and bad bedtimes. |
| arjun | false | Steady and warm. Asks about your dog first. Plans hikes in detail. |
| maya | true | Nervous-funny. Overthinks, jokes about it, loves karaoke and odd fears. |
| theo | true | Confident, food-first, honest about salt. Always offers to cook. |
| rosa | false | Calm, caring, direct. Nurse humor. Asks how your day really was. |
| clone | n/a | Warm, attentive, a little too well informed. Never threatens. |

Date ideas are public and before 6 pm: "the farmers market at 10", "a coffee on a patio at 2", "the pottery studio open day at noon", and so on. No bank line names WhatsApp, Telegram or Signal. A unit test enforces it.

### `src/lib/threads.ts`

```ts
export function addMessage(t: Thread, m: ThreadMsg, cap = 100): Thread
export function lastActivity(t: Thread): number          // last message ts, else matchedAt
export function isUnread(t: Thread): boolean             // last 'them' ts > readAt
export function markRead(t: Thread, now: number): Thread

export type MatchRow = { id: MatchId; name: string; photo: string; preview: string; at: number; unread: boolean }
export function sortRows(rows: MatchRow[]): MatchRow[]   // at desc, then id asc, never mutates input

export function openingFor(voice: PersonaVoice, persona: Persona, user: Profile): string | null
// null when voice.opensChat is false
```

### Store (`src/app/App.tsx`)

New state next to the existing `chat`, `beat`, `matched` (those stay for the Clone):

```ts
matches: MatchState
likePersona: (id: PersonaId, now?: number) => 'match' | 'no_match'   // runs decideMatches, creates thread, adds opener
passPersona: (id: PersonaId) => void
sendToPersona: (id: PersonaId, text: string) => Promise<void>        // add 'me' msg, get reply, add 'them' msg
openThread: (id: PersonaId) => void                                  // markRead, set activeMatch
activeMatch: PersonaId | null
```

`Screen` gains `'persona-chat'`. `hashFor` maps it to `#/persona`. A direct load of `#/persona` with no active match redirects to `chats`. The Clone keeps `matched`, `chat`, `beat`, `revealed`. `unread` for the tab bar becomes: Clone unread (existing condition) OR any persona `isUnread`.

Pending replies write into the store by id, not into screen state, so leaving the screen does not drop them (Req 10.9). Replies for a Thread are serialised: one in flight per Thread, at most one queued send (Req 10.7).

### Discover changes

- `cards = buildDeck(profile, personasFor(profile, PERSONAS), clone)`; `cloneIndex = cloneSlot(profile)`.
- `decide(1)` on a Persona calls `likePersona`. On `'match'` open `MatchOverlay` with a `persona` prop. On `'no_match'` show the toast "No match yet. Keep swiping." and advance.
- `decide(-1)` on a Persona calls `passPersona` and advances.
- The Clone branch keeps its pass loop. On match it sets `matched`, shows the overlay, and on "Keep swiping" advances by one instead of jumping to `cards.length`.
- End of deck: if `passed.length`, primary button "See people you passed" rebuilds `cards` from `passed` (original deck order), clears `passed`, resets `deckIndex` to 0. Else the existing end state with "Open Matches".
- Rebuilt decks use a local `queue` state. `deckWrongness` is only used in the first pass; in a rebuilt deck wrongness follows the Clone's match state (stays at 2 after the Clone card has been seen, else 0).

`MatchOverlay` gains an optional `persona?: Persona`. Without it, it renders as today. With it, it shows the Persona photo as a plain `<img>`, no `UncannyFace`, and the line "You and {name} both like {shared interest, else first interest}."

### `Chats.tsx`

Builds `MatchRow[]` from persona threads plus the Clone (when `matched`), then `sortRows`. Clone row: activity from the last message in `chat`, else the time of match (a new `cloneMatchedAt` kept in the store). Clone rows keep the existing preview text and `UncannyFace`. Persona rows use a plain `<img>`. The unread dot is a `<span className="dot">` with an accessible name "Unread". Row height at least 48px.

### `PersonaChat.tsx`

Header (back, photo, name), a `role="log"` thread with `aria-live="polite"`, a chips row for an empty thread (up to 3 openers from greeting, weekend and date banks, filled), an input and a Send button. Typing indicator: `TypingDots` animated, or the text "typing" when `prefers-reduced-motion`. A minimum 600 ms typing time before a reply is shown, plus `min(1300, 450 + 4 * length)` ms for each following line, matching `Chat.tsx`. Text is rendered with React text nodes only.

### `Chat.tsx` changes (Clone)

Only `send` changes. It receives `typed: boolean` (true for the input, false for a chip). When `typed` and `def.instruction` is null or `askClone` returned null (scripted lines), prepend `cloneAck(...)` as a first `BeatLine` with `stage` of the beat's first line and no `uses`. When the model answers, nothing changes. Beats, chips, timestamps, `finish` mode and reveal are untouched. The `BeatLine` count rises by at most one.

### `chatApi.ts`

```ts
export async function askPersona(req: {
  persona: Persona; voice: PersonaVoice; profile: Profile; history: ThreadMsg[]; message: string
}, timeoutMs = 6500): Promise<string[] | null>
```

Builds `PersonaChatRequest` with explicit picks (no spread), so a photo field cannot leak. Returns `null` on non-2xx, `messages: null`, abort or network error. Each returned string is trimmed and cut to 220 characters. `?offline=1` returns `null` without a request.

### `api/chat.ts` persona mode

```ts
if (b.mode === 'persona') return handlePersona(req, res, b)
```

`handlePersona`:

1. Reject bodies over 8 KB with `413` and `{ messages: null, source: 'fallback' }`. The check runs before `JSON.parse`, on `JSON.stringify(req.body).length` when the body is already parsed.
2. Rate check with the existing `allow()` happens first for all modes. Over limit gives `200 { messages: null, source: 'limited' }`.
3. Clip fields: name 40, job 60, voice 300, prompt answers 240, 8 interests of 30, history last 10 turns of 240, message 240.
4. System prompt: the Persona card and voice, the public Profile text, a style block (casual texting, warm, at most 20 words per message, answer the last message first, 1 or 2 messages), and a safety block (never ask for money, gift cards, crypto, contact details or another app, never mention AI, a profile or a clone, only suggest public places in daytime).
5. Call `chatJSON`. Filter messages: strings only, trimmed, 1 to 220 characters, and `analyse(m).hits` must not contain `money_request`, `gift_cards`, `crypto_investment`, `off_platform` or `secrecy`. Keep up to 2.
6. Return `{ messages, source: 'ai' }`, or `{ messages: null, source: 'fallback' }` when none remain or `chatJSON` returned null.
7. Log `persona`, status and latency only.

The `reply` and `finish` branches are not edited.

## Data Models

`Thread.messages` is capped at 100 (oldest dropped). `MatchState.matched` has no duplicates. `MatchState.passed` has no duplicates and never contains a matched Persona. Nothing is persisted (Req 7.8, 14.3). `ThreadMsg.id` is `uid()` as in `Chat.tsx`.

## Sequence: free-typed Persona message

```mermaid
sequenceDiagram
  participant U as User
  participant P as PersonaChat
  participant S as Store
  participant C as chatApi.askPersona
  participant A as /api/chat
  participant M as Model
  participant R as replies.replyFor
  U->>P: types "what do you do?" and taps Send
  P->>S: sendToPersona(id, text)
  S->>S: add 'me' message, show typing
  S->>C: askPersona(persona, voice, profile text, last 10 turns)
  alt model key set and under limits
    C->>A: POST {mode: persona, ...} (no photo)
    A->>A: allow(ip), clip fields, build prompt
    A->>M: chatJSON
    M-->>A: {messages: [...]}
    A->>A: filter by redflags, length
    A-->>C: 200 {messages, source: ai}
    C-->>S: lines
  else no key, limited, 413, timeout, error, offline=1
    A-->>C: {messages: null} or error or abort at 6.5 s
    C-->>S: null
    S->>R: replyFor({voice, persona, user, message, previous})
    R-->>S: 1-2 lines
  end
  S->>S: wait for min typing time, add 'them' lines, mark unread if screen left
  S-->>P: thread updated
```

## Error Handling

| Situation | Behavior | Req |
|---|---|---|
| No model key | `chatJSON` returns null, API answers `messages: null`, client uses `replyFor` | 10.5, 11.10 |
| Rate limit or hourly cap | `source: 'limited'`, client uses `replyFor` | 11.8 |
| Body over 8 KB | `413`, client uses `replyFor` | 11.9 |
| Timeout 6.5 s or network error | `askPersona` returns null, client uses `replyFor` | 10.5, 10.6 |
| Model line asks for money or another app | Line dropped server-side; all dropped gives fallback | 11.6, 11.7 |
| Model line over 220 characters | Dropped on server, cut on client | 10.4, 11.6 |
| Empty or whitespace message | Send button disabled; `classify` still returns `statement` | 8.2 |
| Reply arrives after the user left the screen | Written to the Thread by id, marked unread | 10.9 |
| User sends while a reply is pending | One send queued, extra taps ignored | 10.7 |
| `#/persona` loaded with no active match | Redirect to Matches | 7.4 |
| Persona liked twice (rebuilt deck) | Same decision from the same seed; no duplicate Thread | 3.4, 5.5 |
| `prefers-reduced-motion` | Static "typing" text | 15.6 |
| All bank variants excluded by `previous` | Fall through to `questionBack`, then the first variant; never empty | 9.4, 9.5 |

## Testing Strategy

Vitest for example tests and `fast-check` (installed) for properties, 100 runs each. Pure modules only; screens are checked with the Playwright walk.

Arbitraries: `profileArb` (name 1..40 chars incl. accents, age 18..90, 0..8 interests drawn from `INTEREST_CHOICES`, prompts up to 3 with answers up to 200 chars), `personaArb` from `PERSONAS` via `personasFor`, `messageArb` (`fc.string()` mixed with `fc.constantFrom` of an example for each Intent).

Property tests, in `src/lib/matching.test.ts` and `src/lib/replies.test.ts`:

- **P1 Match rate bounds** (Req 1.4): for any profile, `decideMatches(profile, personasFor(profile, PERSONAS)).size` is between 2 and 3 (lowered from 4 after the 3 Dec walk: liking everyone gave 5 matches of 7).
- **P2 Match determinism** (Req 1.3): same text fields with a different `photo` give the same set, and repeated calls give the same set.
- **P3 Shared interests never reduce a score** (Req 1.2): adding one shared interest to a persona raises `matchScore` by 0.12 up to the cap.
- **P4 Clone slot** (Req 2.1, 2.2): `cloneSlot` is 3, 4 or 5, `buildDeck` has 7 cards, and removing the Clone leaves the Personas in their original order.
- **P5 Reply determinism** (Req 9.2): `replyFor(x)` deep-equals `replyFor(x)`.
- **P6 Intent coverage** (Req 8.1, 8.2): for any string, `classify` returns a member of `INTENTS`; for each Intent a fixed example is classified as that Intent; every Persona has at least 4 variants for every Intent (Req 4.2, 4.3).
- **P7 Fallback always valid** (Req 9.4, 9.13): for any profile, persona and message, every returned line is non-empty, at most 220 characters, and has no em dash or emoji; the array has 1 or 2 entries.
- **P8 No repeat** (Req 9.5): for any `previous` of up to 3 lines taken from the bank for the same input, no returned line equals a `previous` line after `normalise`.
- **P9 Never echoes the Clone** (Req 16.2): for any profile and message, no Persona line equals any `BEATS[n].lines(profile)` text, and no `cloneAck` line equals one either (Req 12.5).
- **P10 Not a scammer** (Req 16.1, 16.3, 12.7): `analyse` on every Persona line returns none of the listed categories, and no line matches `/whatsapp|telegram|signal/i`.
- **P11 Thread cap and sort** (Req 6.2, 6.3, 7.7): `addMessage` never exceeds 100 messages; `sortRows` is sorted by `at` desc then `id` asc and is a permutation of its input.
- **P12 Unread** (Req 6.4, 6.5): `markRead` makes `isUnread` false; adding a `them` message after it makes `isUnread` true.
- **P13 Opening message** (Req 5.1, 5.2): `openingFor` is non-null exactly when `opensChat` is true, and is deterministic.
- **P14 Request has no photo** (Req 14.1): the `PersonaChatRequest` built by `askPersona` for a profile whose photo is `blob:` or `data:` contains neither the photo string nor the key `photo`.

Example tests: priority order (a message that is both `rude` and a `question` is `rude`), `about_prompt` needs a keyword and a question, `date_suggestion` answers contain a public place and an hour before 6 pm, `deckWrongness` boundaries, the sample profile (Jordan) gives 2 to 4 matches, three voices have `opensChat` true, no voice text contains `—`, a URL or an emoji.

API tests (`api/chat.persona.test.ts`, with a mocked `chatJSON`): filtering drops a money line, null model gives `fallback`, over-limit gives `limited`, an oversized body gives `413`, and `reply`/`finish` output is unchanged for a fixed mocked model.

Manual check: the `/playwright-walk` steering, extended with: like all six people, see 2 to 4 matches, open one, type a free question with `/api/chat` blocked, see a relevant reply, confirm no request body contains image data, confirm the Clone still reaches the reveal.

## Correctness Properties

*A property is a statement that holds across all valid inputs. Each property below maps to a fast-check test listed in the Testing Strategy.*

### Property 1: Match rate bounds

For any profile, the number of matching Personas is at least 2 and at most 4.

**Validates: Requirements 1.4**

### Property 2: Match determinism

For any profile, the set of matching Personas is the same on every call and does not depend on the photo value.

**Validates: Requirements 1.3**

### Property 3: Shared-interest bonus

For any profile and Persona, each shared interest up to 3 adds 0.12 to the Match_Score.

**Validates: Requirements 1.2**

### Property 4: Clone slot

For any profile, the Clone sits at index 3, 4 or 5 and the Personas keep their relative order.

**Validates: Requirements 2.1, 2.2**

### Property 5: Reply determinism

For any equal `ReplyInput`, `replyFor` returns equal output.

**Validates: Requirements 9.2, 9.3**

### Property 6: Intent coverage

For any string, `classify` returns exactly one Intent, and every Persona has a bank of at least 4 variants for every Intent.

**Validates: Requirements 8.1, 8.2, 4.2, 4.3**

### Property 7: Fallback validity

For any profile, Persona and message, `replyFor` returns 1 or 2 non-empty lines of at most 220 characters, with no em dash or emoji.

**Validates: Requirements 9.4, 9.13**

### Property 8: No repeated line

For any `previous` lines, no returned line equals one of them after normalising case and trailing punctuation.

**Validates: Requirements 9.5**

### Property 9: No echo of Clone beat lines

For any profile and message, no Persona line and no Clone acknowledgement equals a Clone beat line for that profile.

**Validates: Requirements 16.2, 12.5**

### Property 10: Personas are not scammers

For any profile and message, no Persona line or Clone acknowledgement matches a scam red flag category or names WhatsApp, Telegram or Signal.

**Validates: Requirements 16.1, 16.3, 12.7**

### Property 11: Thread cap and sort order

For any thread, `addMessage` keeps at most 100 messages, and for any rows, `sortRows` orders by latest activity descending then id ascending.

**Validates: Requirements 6.2, 6.3, 7.7**

### Property 12: Unread state

For any thread, `markRead` clears unread, and a later message from the Match sets it again.

**Validates: Requirements 6.4, 6.5**

### Property 13: Opening message

For any Persona and profile, `openingFor` returns a non-empty string exactly when `opensChat` is true, and the same string on every call.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 14: Request has no photo

For any profile, the request built by `askPersona` contains no photo value and no `photo` key.

**Validates: Requirements 14.1, 14.2**
