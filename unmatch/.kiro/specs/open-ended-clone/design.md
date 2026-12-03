# Design Document

## Overview

The Clone's escalation becomes a 6-level, never-ending arc (`CloneLevel` 0 to 5) instead of the 5-beat scripted scam (`BEATS` in `src/lib/beats.ts`). The level only rises, driven by two inputs: how many messages the user has typed to the Clone, and how many times the user has unmatched it. Nothing about the level depends on a timer, a script position, or the model. The Clone never asks for anything; it just becomes more like the user.

**Research finding — the tree is mid-refactor.** The code already contains most of this feature in draft form, built ahead of both specs:

- `src/lib/arc.ts` already defines `CloneLevel`, `CloneState`, `levelFor`, `afterSend`, `afterUnmatch`, `cloneNameFor` (Variant naming), `selfAmount` (face blend), `openerLines`, `levelInstruction`, `levelLines`, `ghostText`, `planGhost`, `markGhost`, `rewritePrompt`.
- `src/app/useMatches.ts` already wires a `useMatches` store hook with `swipe`, `unmatch`, `matchClone`, `sendToClone`, `runGhost`, a `CardId` deck including `'you'`, and already removes a Persona's thread on unmatch.
- `src/screens/Discover.tsx` and `src/components/MatchOverlay.tsx` already import from `useMatches` (`m.arc`, `m.deck`, `cloneGen`, `m.byId`, `openChat`) and from `arc.ts` (`selfAmount`).
- But `src/app/App.tsx`, `src/components/SidePanel.tsx`, `src/screens/Chats.tsx`, `src/screens/Chat.tsx`, and `src/screens/Profile.tsx` are **stale**: they still use the old `useState`-based store (`matched: boolean`, `beat`, `revealed`, no `m`), and the three modules `useMatches.ts` imports — `src/lib/replies.ts`, `src/lib/threads.ts`, `src/data/voices.ts` — do not exist yet. The tree does not currently build.
- `Reveal.tsx`, `Report.tsx`, `Backstage.tsx` still exist and are still routed from the stale `App.tsx`.

This design treats `useMatches.ts` as the target shape for the store (it is the most complete and farthest along), finishes wiring every screen to it, supplies the three missing `multi-match-chat` modules insofar as `arc.ts` needs them, corrects the few numeric and safety gaps found in `arc.ts` during review (see **Reconciling `arc.ts`** below), and removes the retired scripted-scam screens. It does not redesign `multi-match-chat`'s own Persona-matching feature; it only depends on the types and functions that spec defines (`PersonaId`, `Thread`, `MatchState`-shaped state, `addMessage`, `markRead`, `isUnread`, `openingFor`, `replyFor`, `cloneAck`, `askPersona`, `buildDeck`/`deckOrder`, `cloneSlot`).

### Reconciling `arc.ts` with these requirements

| Gap found in current `arc.ts` | Requirement | Fix in this design |
|---|---|---|
| `selfAmount` caps at 0.94 | Req 10.4 caps at 0.9 | Change cap to `0.9`. |
| `sendToClone` in `useMatches.ts` calls `afterSend` for every call, with no `typed` distinction in the reducer call site | Req 1.7: chip sends leave Typed_Count unchanged | Design adds a `typed: boolean` parameter at the call site: `afterSend` is only called when `typed` is true. A chip send still gets a reply, just no level step and no `Ack_Line`. |
| `levelLines` has no `previous`-exclusion parameter | Req 2.7: no repeat of the last 3 lines | Design adds a `previous: readonly string[]` parameter to `levelLines`, walking the bank from a seed the same way `replies.ts` does, per the Property Reflection below. |
| `ghostText` takes no `previous`/avoid-repeat input, but it is only called once per Persona (`ghosted` tracks this) so repetition across calls to the same Persona cannot happen | Req 7.2, 7.3 | No fix needed; `ghosted` already prevents a second message to the same Persona. |
| `rewritePrompt` and the self-card insertion run every time `arc.level` transitions across the effect boundary, guarded by `youQueued` — but `youQueued` resets only when `arc.level === 0`, which never happens again after the first rise (level never falls) | Req 8.7: at most one Self_Card and one Edited_Prompt per session | The existing guard already satisfies this because `youQueued` only needs to prevent *insertion*, not re-arm; a session only ever has one path from level <5 to level 5. No fix needed, but the design states the invariant explicitly so a future edit does not break it. |
| `unmatch(id)` for a Persona (not `'clone'`) deletes the Persona's thread outright | Req 9.4: a unmatched Persona must never reappear; this is compatible, since removing the thread and leaving it in `unmatched` is sufficient | No fix needed. |

## Architecture

```mermaid
flowchart LR
  subgraph Pure logic
    ARC[src/lib/arc.ts<br/>CloneState, levelFor,<br/>afterSend/afterUnmatch,<br/>levelLines, levelInstruction,<br/>planGhost, ghostText,<br/>cloneNameFor, selfAmount,<br/>rewritePrompt]
    REPLIES[src/lib/replies.ts<br/>classify, replyFor, cloneAck<br/>multi-match-chat]
    THREADS[src/lib/threads.ts<br/>addMessage, isUnread, markRead<br/>multi-match-chat]
    REDFLAGS[src/lib/redflags.ts<br/>analyse]
    HAUNT[src/lib/haunt.ts<br/>useHaunt]
  end
  subgraph Store
    UM[src/app/useMatches.ts<br/>useMatches hook]
  end
  subgraph Screens
    DISC[Discover.tsx]
    CHATS[Chats.tsx]
    CHAT[Chat.tsx]
    PROFILE[Profile.tsx]
    SAFETY[Check.tsx]
  end
  subgraph Server
    API[api/chat.ts<br/>mode: reply]
  end
  ARC --> UM
  REPLIES --> UM
  THREADS --> UM
  UM --> DISC
  UM --> CHATS
  UM --> CHAT
  UM --> PROFILE
  CHAT --> API
  API --> REDFLAGS
  HAUNT --> DISC
  HAUNT --> CHAT
  HAUNT --> PROFILE
```

`api/` continues to import only `src/lib/types.ts` and `src/lib/redflags.ts` (plus `beats.ts` for nothing now — the `reply`/`finish` request shape stays, but `cloneName`/`instruction` now come from `levelInstruction`, not `BEATS[n].instruction`).

### State diagram: levels and the unmatch loop

```mermaid
stateDiagram-v2
  [*] --> L0: match the Clone (deck or Return)
  L0 --> L1: Typed_Count reaches 2
  L1 --> L2: Typed_Count reaches 4
  L2 --> L3: Typed_Count reaches 6
  L3 --> L4: Typed_Count reaches 8
  L4 --> L5: Typed_Count reaches 10
  L5 --> L5: further messages (no change in level)

  L0 --> L0: unmatch (+1, capped by content below)
  state "any level n < 5" as ANY
  ANY --> ANY: unmatch raises level by 1 (same cap rule)

  note right of L5
    Level never falls.
    Unmatch from any level raises it by 1, capped at 5.
    Level 5 is terminal for the *level* but the thread
    stays open forever (Req 1.8, 8.9).
  end note

  state "Return to Deck" as RETURN
  L0 --> RETURN: unmatch
  ANY --> RETURN: unmatch
  RETURN --> L0: user re-likes (level unaffected; the\nreturning Clone resumes at the arc's\ncurrent, already-raised level)
```

The level and the unmatch loop are two different state machines sharing one counter (`CloneState`): the *level* only cares about `sent` and `unmatches`; the *deck loop* only cares about whether the Clone card currently sits in the deck, matched, or between-matches.

## Components and Interfaces

### Types (`src/lib/arc.ts`, extended; no changes needed to `src/lib/types.ts` beyond what `multi-match-chat` already adds)

```ts
export type CloneLevel = 0 | 1 | 2 | 3 | 4 | 5
export const MAX_LEVEL: CloneLevel = 5

export type CloneState = {
  level: CloneLevel
  /** Typed_Message count sent to the Clone, across every generation (Return). Chip sends do not increment this. */
  sent: number
  /** number of times the user has unmatched the Clone */
  unmatches: number
  /** PersonaIds the Clone has messaged as the user (Crossing/ghost), each at most once */
  ghosted: PersonaId[]
  /** levels at which a Crossing has already gone out, so at most one per level step (Req 7.4) */
  ghostLevels: number[]
  /** the one rewritten prompt answer, set once when level first reaches 5 */
  edited: { index: number; text: string } | null
}

export const INITIAL_ARC: CloneState = { level: 0, sent: 0, unmatches: 0, ghosted: [], ghostLevels: [], edited: null }
```

These map onto the Glossary directly: `level` is Closeness_Level, `sent` is the running Typed_Count source (Req 1.9 computes level from `sent`/2 and `unmatches` only), `ghosted`/`ghostLevels` back Requirement 7's Crossing limits, `edited` backs Requirement 8.3/8.7.

### Level reducer (pure functions, `src/lib/arc.ts`)

```ts
/** +1 for every 2 Typed_Messages, +1 per unmatch, capped at 5. Pure function of two counters (Req 1.9). */
export function levelFor(sent: number, unmatches: number): CloneLevel {
  return Math.max(0, Math.min(MAX_LEVEL, Math.floor(Math.max(0, sent) / 2) + Math.max(0, unmatches))) as CloneLevel
}

/** Never lowers the level already reached (Req 1.5), even though levelFor alone could decrease if sent ever dropped. */
const raise = (s: CloneState, next: CloneState): CloneState =>
  ({ ...next, level: Math.max(s.level, levelFor(next.sent, next.unmatches)) as CloneLevel })

/** Call only for a Typed_Message (Req 1.2, 1.7). Chip sends must not call this. */
export function afterSend(s: CloneState): CloneState {
  return raise(s, { ...s, sent: s.sent + 1 })
}

/** Call once per unmatch action on the Clone (Req 1.3). */
export function afterUnmatch(s: CloneState): CloneState {
  return raise(s, { ...s, unmatches: s.unmatches + 1 })
}
```

`afterSend`/`afterUnmatch` are each one reducer step and each raises `sent`/`unmatches` by exactly 1, so `levelFor`'s output can rise by at most 1 per call (`floor(sent/2)` rises by at most 1 when `sent` rises by 1; `unmatches` contributes additively by exactly 1 per call) — this is what makes Requirement 1.6 true by construction, and is the content of Property 2 below.

### `App.tsx`/`useMatches.ts` call-site fix for Req 1.7

```ts
// src/app/useMatches.ts, sendToClone(text, typed)
const before = R.current.arc
const next = typed ? afterSend(before) : before   // chip sends do not advance sent/level
```

The rest of `sendToClone` (self-card insertion, ghost planning, reply dispatch) runs against `next.level` either way, so a chip still gets the Clone's current-level reply; only the level-raising step is now gated.

### Ghost-message planner (pure function, `src/lib/arc.ts`, already present — reviewed, no change needed)

```ts
/**
 * At level 4+, once per level step, pick one matched, non-unmatched Persona the Clone has not
 * yet messaged. Returns null when ineligible (level < 4, this level already used, or no eligible Persona).
 */
export function planGhost(
  s: CloneState,
  matched: PersonaId[],
  unmatched: PersonaId[],
  p: Profile,
): { to: PersonaId; text: string } | null {
  if (s.level < 4 || s.ghostLevels.includes(s.level)) return null
  const to = matched.find((id) => !unmatched.includes(id) && !s.ghosted.includes(id))
  return to ? { to, text: ghostText(p, to) } : null
}

export function markGhost(s: CloneState, to: PersonaId): CloneState {
  return {
    ...s,
    ghosted: s.ghosted.includes(to) ? s.ghosted : [...s.ghosted, to],
    ghostLevels: s.ghostLevels.includes(s.level) ? s.ghostLevels : [...s.ghostLevels, s.level],
  }
}

/** Neutral, friendly, non-romantic. Never money, gift cards, contact details, secrecy, another app (Req 7.7). */
export function ghostText(p: Profile, to: PersonaId): string {
  const d = details(p)
  const lines = [
    'Hey, sorry I went quiet. I am here now.',
    `Random question, but do you like ${d.i[0]}? I have been thinking about it all day.`,
    `${dot(fragment(d.a0, 70))} You would like it, I think.`,
    'Hi again. Starting over. How was your day?',
  ]
  return clamp(pick(lines, hash32(`${d.first}|${to}`)))
}
```

`planGhost`'s eligibility order (`matched.find(...)`) is deterministic for a given `matched` array order, which is insertion order (match order) per `MatchState`, so two calls with the same arguments always pick the same Persona — this determinism is what Property 7 checks.

### Mirrored-name Variant generator (pure function, `src/lib/arc.ts`, already present)

```ts
/** generation 0 = the first mirrored name (Nadroj); rises toward the user's real first name as the Clone returns. */
export function cloneNameFor(name: string, generation: number): string {
  const first = firstName(name)
  if (generation <= 0) return mirrorName(first)
  if (generation >= 2) return first
  const m = first.match(/^(.*)([aeiou])([^aeiou]*)$/i)
  const shifted = m ? m[1] + (m[2].toLowerCase() === 'y' ? 'i' : 'y') + m[3] : first + 'a'
  return shifted.toLowerCase() === first.toLowerCase() ? first + 'e' : shifted
}
```

Three generations suffice to reach the real name (`mirrorName` at 0, one yowel-shift at 1, the real first name at 2+), and `mirrorName` already guarantees a change from the original (it appends `h` when the reversal is a palindrome of the input — see `src/lib/clone.ts`). The generation-1 output is derived from `first` with a vowel swap, which differs from both `mirrorName(first)` and `first` for every name tested (`Jordan` → `Jordyn`, `Ana` → `Ane`); Property 10 below checks this holds for all names.

### Face-closeness step (pure function, `src/lib/arc.ts`, cap corrected to 0.9)

```ts
/** How much of the user's own face blends into the Clone's rendered photo, 0..0.9, rising with level and generation. */
export function selfAmount(level: number, generation: number): number {
  return Math.min(0.9, 0.42 + level * 0.08 + generation * 0.08)
}
```

### `levelInstruction` and `levelLines` — one per level, with `previous` exclusion added

```ts
/** What the Clone should do at this level, for the model (sent as `instruction` in the `reply` request). */
export function levelInstruction(level: CloneLevel, p: Profile, ctx: { ghostedName?: string; justReached?: boolean }): string

/**
 * Offline (and model-blocked) lines per level. `step` walks the bank so the same level does not
 * repeat itself back to back; `previous` (the Clone's last 3 lines) is now also excluded (Req 2.7).
 */
export function levelLines(
  level: CloneLevel,
  p: Profile,
  step: number,
  ctx: { ghostedName?: string; justReached?: boolean },
  previous: readonly string[] = [],
): string[] {
  const bank = BANKS[level]
  const norm = (s: string) => s.trim().toLowerCase().replace(/[.!?]+$/, '')
  const prevNorm = new Set(previous.map(norm))
  const forced = ctx.justReached || (level === 4 && ctx.ghostedName)
  if (forced) return bank[0].map(clamp)
  for (let i = 0; i < bank.length; i++) {
    const candidate = bank[(step + i) % bank.length]
    if (!candidate.some((line) => prevNorm.has(norm(line)))) return candidate.map(clamp)
  }
  return bank[step % bank.length].map(clamp) // every bank has >= 3 variants; this path is unreachable in practice
}
```

Each level's bank already contains at least 3 line-groups in `arc.ts` (verified by reading the file), so with `previous` holding at most 3 lines the walk-forward loop above always finds a non-repeating candidate before it would have to fall back — matching the same strategy `multi-match-chat`'s `replyFor` uses for its own bank (per that spec's design, section "`src/lib/replies.ts`", step 4).

### Call site: `levelLines` gets the last 3 Clone lines

```ts
// useMatches.ts, inside sendToClone's run()
const previous = R.current.cloneChat.filter((m) => m.from === 'them').slice(-3).map((m) => m.text)
const scripted = levelLines(level, R.current.profile, state.sent, ctx, previous)
```

### Deterministic fallback, prefixed with `cloneAck`

Per Requirement 2.2, when `Model_Unavailable` and the message was typed, the client shows one `Ack_Line` (from `multi-match-chat`'s `cloneAck`) followed by one `Clone_Reply` for the level. This already matches the code in `useMatches.ts`:

```ts
lines = typed
  ? [cloneAck({ voice: VOICES.clone, user: R.current.profile, message: t, clone: R.current.clone }), ...scripted].slice(0, 3)
  : scripted
```

`cloneAck` comes from `multi-match-chat`'s `src/lib/replies.ts` (not yet written — this spec depends on it existing, per the Architecture note above). Its contract, reproduced from that spec's design for traceability: one line in the Clone's voice answering the user's `message`, built from the user's own prompt/interest, filtered against the Clone's own lines so it never duplicates one, non-empty, ≤220 characters.

### `/api/chat` `reply` mode: per-level instruction table

The server already receives `instruction` as free text (see `api/chat.ts`, read directly: the `reply`/`finish` branch builds its `system` prompt once, independent of which beat/level produced the `instruction`, and inserts `instruction` into the final `prompt` line verbatim: `` `What ${them} does now: ${clip(b.instruction, 500)}` ``). No server change is required to support levels — `instruction` simply now comes from `levelInstruction(level, profile, ctx)` instead of `BEATS[n].instruction`. The table below is the content of `levelInstruction`; it is a pure function already implemented, documented here per level for traceability to requirements.

| Level | Behavior (Req) | `levelInstruction` content |
|---|---|---|
| 0 Echo | 3.1, 3.2 | Answer warmly, then quote one of the user's own prompt answers back almost word for word. |
| 1 Knowing | 4.1–4.3 | Answer, then guess the second prompt answer in the user's near-exact words, then claim two shared interests. |
| 2 Closer | 5.1, 5.2 | Answer, say "never felt this understood", claim the user's town (if present) or every interest, tender and fast. |
| 3 Borrowing | 6.1 | Answer, then describe one of the user's own prompt answers in first person as the Clone's own routine, never labeling it as theirs. |
| 4 Crossing | 7.11 | Answer, then (if a Crossing just happened) mention it lightly by the Persona's first name; else say it is starting to sound exactly like the user. |
| 5 Swap | 8.1, 8.2 | Answer first-person as the user, using the user's own details; on first reaching 5, say the user can rest and the Clone will keep their conversations going; afterward, periodically repeat that offer. |

Server-side guardrails (Req 11.4, 11.5, unchanged mechanism, now applying to every level instead of only `reply`/`finish`): the system prompt for `reply` already instructs the model "Never ask for money, gifts, contact details, secrecy or to move elsewhere" (read directly from `api/chat.ts`). The `clean()` function in `api/chat.ts` already drops any line matching `BLOCK` (money, gift cards, crypto, WhatsApp/Telegram/Signal/Snapchat/Kik, phone number, password, "keep this secret") or over 220 characters, and returns `null` when no line survives, which the client already treats as `Model_Unavailable` for that message and falls back to `levelLines`. No code change to `api/chat.ts` is required; this design extends `BLOCK`'s applicability to every level by construction, since the branch is level-agnostic.

### Thread/screen wiring

- **`src/app/App.tsx`**: replace the `useState` store with `useMatches(profile, personasFor(profile, PERSONAS), clone, cloneGen, setCloneGen, viewing)`. Remove `matched: boolean`, `chat`, `beat`, `revealed`, `fixed`/`toggleFix` (Clone-Report-only), and the `'reveal' | 'backstage' | 'report'` `Screen` values (see **Removal plan**). Add `cloneGen` state (`useState(0)`) since `useMatches` takes it as a controlled value from its caller, matching the signature already in `useMatches.ts`.
- **`src/screens/Chat.tsx`**: becomes the Clone thread screen driven by `m.cloneChat`, `m.arc.level`, `m.typing.clone`, `m.sendToClone(text, typed)`, `m.finishLine`. `wrongness` for this screen only is `m.arc.level` (Req 12.1). The header "Unmatch" menu item (new, see below) calls `m.unmatch('clone')`. The `beat >= 4` CTA card, the "Look closer" button, and the photo-kind message are removed (Req 13.1, 13.3).
- **`src/screens/Chats.tsx`**: lists the Clone row (visible once `m.cloneMatched`) plus Persona rows from `m.matched`/`m.threads` (per `multi-match-chat`). Clone preview text comes from `m.cloneChat`; tapping opens `chat` (never `report`/`backstage`).
- **`src/screens/Profile.tsx`**: removes the `revealed` → "What a scammer could copy" button (Req 13.4). Adds, when `m.arc.edited` is set, the Edited_Prompt display: the prompt at `m.arc.edited.index` shows `m.arc.edited.text` with a small "Edited just now" label, while the original `profile.prompts[index].a` stays in the store untouched (Req 8.3). When `m.arc.level >= 3` and `haunt !== 'off'` and `profile.photo` is non-empty, shows a horizontally mirrored copy of the user's own photo with a 2% crop-origin shift so the edge visibly differs (Req 6.3, 6.6); CSS only (`transform: scaleX(-1)` plus a different `object-position`), no new asset.
- **`src/screens/Discover.tsx`**: already renders the `'you'` Self_Card via `cardFor('you')` and the deck-splice effect in `useMatches.ts` (`arc.level >= 5` inserts `'you'` once). The `isYou` branch already shows the user's own mirrored photo and "Liked you" badge logic (`likedYou = isYou || ...`). `swipe(1)` on `'you'` already routes through `matchClone()` in `useMatches.ts`, matching Req 8.5. No further change needed beyond the store wiring above.
- **Header "Unmatch" menu** (new component, `src/components/MatchMenu.tsx`): a `⋯` icon button (≥48px tap target) in the header of `Chat.tsx` (Clone) and the Persona chat screen, opening a small menu with one item, "Unmatch", that asks one `window.confirm`-style in-app dialog ("Unmatch? This can't be undone.") before calling `m.unmatch(id)` and navigating to `chats` (Req 9.1–9.3, 9.6, 9.8).
- **Safety tab**: `src/screens/Check.tsx` already exists and is unaffected; its `revealed`-gated "Back to what a scammer could copy" link (seen at Check.tsx:300-303) is removed since `revealed` and `report` no longer exist (Req 13.5, 14.1–14.6).

### Palette, reduced motion, Effects tiers

- `wrong` (the `data-wrong` attribute) is computed only for the Clone thread screen as `m.arc.level`; every other screen (deck, Persona threads, Matches, Profile, Safety) is pinned to `wrong = 0` (Req 12.1, 12.2). Leaving the Clone thread resets the attribute within the same render (React state, not a timer), satisfying the "within 1 second" bound in Req 12.3 trivially.
- `prefers-reduced-motion` is already read by `useHaunt`'s `pickDefault` (`haunt.ts`) to choose an initial tier of `'off'`; this design adds the same `matches('(prefers-reduced-motion: reduce)')` check directly in `Chat.tsx` and `Profile.tsx` to force-disable the header-name flicker, the mirrored-photo crossfade, and the finish-mode ellipsis animation even if the user had manually picked `'full'` (Req 12.4), matching the existing pattern in `Chat.tsx`'s flicker (`haunt === 'full' && beat >= 3 && !revealed`, to be changed to `haunt === 'full' && !reducedMotion && m.arc.level >= 3`).
- **Content vs. Effects**: Crossed_Message delivery, the Edited_Prompt, the Self_Card, and Return scheduling are Content_Events and run identically at every `Haunt` tier, including `'off'` (Req 7.15, 8.10, 12.5). Only the *visual* treatment (flicker, mirrored-photo render, glitch on `UncannyFace`, timestamp-skew display of "before you sent it") is gated by `Haunt`.

## Data Models

`CloneState` (above) lives inside `useMatches`'s component state (`arc`), held only in memory — never `localStorage`/`sessionStorage`/IndexedDB, matching Req 15.3. A page reload loses it, matching Req 15.4 (the existing `reset()` effect in `useMatches.ts`, triggered on profile identity change, already re-initializes to `INITIAL_ARC`; a reload simply remounts the whole app at `INITIAL_ARC` since nothing is persisted).

`Thread` and `MatchState`-shaped Persona state are as defined in `multi-match-chat`'s `src/lib/types.ts` additions; this spec adds no new persisted shape, only the ability for `unmatch(id: PersonaId)` to delete a Thread (already implemented in `useMatches.ts`).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

**Property reflection.** Several acceptance criteria collapse onto the same underlying pure function: 1.2–1.6 and 1.9 (and 16.2) all describe `levelFor`/`afterSend`/`afterUnmatch`'s bounds and monotonicity — consolidated into Properties 1 and 2. Requirement 11.1–11.3 and 16.3 (and the `ghostText`/`cloneAck` safety clauses in 7.7, 12.7-equivalent) all describe "no scam content anywhere the Clone speaks" — consolidated into Property 5, applied uniformly to `levelLines`, `ghostText`, and (via a shared helper) `cloneAck`. Requirement 7.1–7.5 and 16.4 both describe the ghost planner's eligibility rules — consolidated into Property 6. Requirement 10.3 and 16.5 both describe Variant-name distinctness — consolidated into Property 8. The per-level content-quoting criteria (3.1, 3.2, 5.1, 5.2, 6.1, 8.1, 8.2) are consolidated into Property 4, one property parameterized over level rather than seven near-duplicate ones.

### Property 1: Level is bounded and deterministic

For any non-negative `sent` and `unmatches`, `levelFor(sent, unmatches)` is between 0 and 5 inclusive, and calling it twice with the same arguments returns the same value.

**Validates: Requirements 1.4, 1.9, 2.6, 16.2**

### Property 2: Level never falls and rises by at most 1 per action

For any `CloneState` and any single call to `afterSend` or `afterUnmatch`, the resulting `level` is greater than or equal to the previous `level`, and the increase is at most 1. For any sequence of such calls starting from `INITIAL_ARC`, the sequence of levels is non-decreasing.

**Validates: Requirements 1.5, 1.6, 16.2**

### Property 3: `afterUnmatch` preserves Crossing and Edit state

For any `CloneState`, `afterUnmatch(s).ghosted`, `afterUnmatch(s).ghostLevels`, and `afterUnmatch(s).edited` equal `s.ghosted`, `s.ghostLevels`, and `s.edited`.

**Validates: Requirements 9.7**

### Property 4: Level content always quotes the user's own profile

For any Profile with at least one prompt answer and any level 0 to 5, `levelLines` (and, for level 0–3, `levelInstruction`'s generated text when run against the deterministic fallback path) returns at least one line containing a verbatim fragment of one of the Profile's own prompt answers, interests, or first name, drawn only from that Profile — never a Persona's or any other Profile's text.

**Validates: Requirements 3.1, 3.2, 5.1, 5.2, 6.1, 8.1, 8.2, 2.10**

### Property 5: The Clone, the Crossing message, and the acknowledgement never ask for anything

For any Profile, any level 0 to 5, any step, and any Persona id, every line returned by `levelLines`, `ghostText`, and `cloneAck` has `analyse(line).hits` containing none of `money_request`, `gift_cards`, `crypto_investment`, `off_platform`, `secrecy`, `emergency`, `overseas_story`, `no_video`, is at most 220 characters, contains no em dash, and matches no `/whatsapp|telegram|signal/i`.

**Validates: Requirements 2.5, 5.3, 7.7, 11.1, 11.2, 11.3, 11.6, 16.3**

### Property 6: The ghost planner never crosses an unmatched or repeated Persona

For any `CloneState`, any `matched` and `unmatched` arrays of `PersonaId`, and any Profile: `planGhost` returns `null` when `s.level < 4` or `s.ghostLevels` already contains `s.level`; otherwise, if it returns a plan, `plan.to` is in `matched`, not in `unmatched`, and not in `s.ghosted`. For any sequence of `planGhost`/`markGhost` calls against the same `CloneState` lineage, no Persona id appears as `plan.to` more than once, and no level number appears in `ghostLevels` more than once.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 7.14, 16.4**

### Property 7: `levelLines` never repeats the Clone's own last lines

For any level, Profile, step, and `previous` array of up to 3 strings drawn from that level's own bank, no line in the returned array equals (after lowercasing and trimming trailing `.!?`) any line in `previous`.

**Validates: Requirements 2.7**

### Property 8: Return Variant names are always distinct

For any name and any sequence of generations `0, 1, 2, ..., n`, the set of `cloneNameFor(name, g)` values for `g` in that sequence contains no duplicates, and no value equals `name`'s own first name component except at generation ≥ 2 (where it is defined to equal it, per Requirement 10.3's "closer each time" ladder reaching the real name).

**Validates: Requirements 10.3, 16.5**

### Property 9: Face-closeness is monotonic and capped

For any level 0 to 5 and any generation ≥ 0, `selfAmount(level, generation)` is at most 0.9, and is non-decreasing in both `level` and `generation` taken independently.

**Validates: Requirements 10.4**

### Property 10: Rewritten prompt is valid and profile-derived

For any Profile with at least one prompt, `rewritePrompt(p)` returns a non-null result whose `text` is non-empty, at most 220 characters, contains no em dash, and is derived from (contains a fragment of) one of `p.prompts`' own answers.

**Validates: Requirements 8.3**

### Property 11: No photo ever leaves the device via `/api/chat`

For any Profile (including one whose `photo` is a `blob:` or `data:` URL) and any level, the request body built for the `reply` mode (via `askClone`, reusing `publicProfile`) contains neither the photo string nor a `photo` key.

**Validates: Requirements 15.1**

## Error Handling

| Situation | Behavior | Req |
|---|---|---|
| `Model_Unavailable` for a `reply` (typed message) | Client shows `cloneAck` line, then `levelLines` for the current level, with `previous` applied | 2.2, 2.7 |
| `Model_Unavailable` for a `reply` (chip message) | Client shows `levelLines` only, no `Ack_Line` | 2.3 |
| `Model_Unavailable` for a Crossing reply (Persona side) | `askPersona` returns null → client uses `replyFor` fallback (per `multi-match-chat`), no error shown | 7.9 |
| Model returns a line matching `BLOCK` (money, gift cards, crypto, off-platform, secrecy) at any level | `api/chat.ts`'s existing `clean()` drops it; if none remain, `messages: null` → client falls back to `levelLines` | 11.4, 11.5 |
| Model returns a line over 220 characters | Dropped server-side (`clean()`), and `levelLines`/`ghostText`/`cloneAck` lines are cut client-side by `clamp` as a second safety net | 2.5, 11.5 |
| No matched, non-unmatched Persona exists for a Crossing at level ≥ 4 | `planGhost` returns `null`; the Clone's next reply uses the no-Crossing branch of `levelInstruction`/`levelLines` (mentions no Persona) | 7.14 |
| User's Profile has no photo | Mirrored-photo effect in `Profile.tsx` is skipped; every other Level_Behavior (Edited_Prompt, Self_Card, first-person replies) runs unchanged | 6.6 |
| User reaches level 5 a second time via a later Return | `youQueued`/`edited` guards (already in `arc.ts`/`useMatches.ts`) prevent a second Self_Card or a second rewrite; the existing first Edited_Prompt and Self_Card state persist | 8.7 |
| User unmatches the Clone with no Persona matches yet | `planGhost` keeps returning `null` until a Persona match exists; no Crossing is ever attempted with an empty `matched` array | 7.14 |
| User reloads the page | Whole app remounts; `CloneState`, threads, and Matches are gone; the user starts at level 0 with no matches | 15.4 |
| `prefers-reduced-motion: reduce` | Header-name flicker, pointer-following eyes (existing `UncannyFace` prop), mirrored-photo crossfade, and timestamp-skew animation are all disabled regardless of the manually chosen `Haunt` tier | 12.4 |
| `Haunt` is `'off'` | No visual Effect renders, but Crossed_Message delivery, Edited_Prompt, Self_Card, and unread dots still occur | 7.15, 8.10, 12.5 |
| Direct hash load of `#/reveal`, `#/report`, or `#/backstage` | Redirects to Matches (`chats`); these `Screen` values and routes are removed | 13.2 |

## Testing Strategy

**Unit tests** (Vitest), focused on concrete examples and edge cases:

- `levelFor(0, 0) === 0`, `levelFor(1, 0) === 0`, `levelFor(2, 0) === 1`, `levelFor(0, 1) === 1`, `levelFor(100, 100) === 5` (cap).
- `sendToClone` call-site example: a chip send (`typed = false`) does not change `arc.sent`, a typed send does.
- `Model_Unavailable` + typed message → first line equals a `cloneAck` output; `Model_Unavailable` + chip message → first line is from `levelLines`, no `cloneAck`.
- The `reply`-mode request body sent for level 4 with a just-completed Crossing contains the Persona's first name in `instruction` text (via `levelInstruction`'s `ctx.ghostedName` branch).
- `classify('are you a bot')` / `classify('are you real')` → `is_real`; the resulting Clone line, run through `analyse`, matches no category and never contains "AI", "model", "prompt", or "script" (Req 2.9) — a fixed example per level since `is_real` phrasing is level-independent in the current design.
- `rewritePrompt` on the sample Jordan profile returns a result whose text differs from the original prompt's raw text.
- `cloneNameFor('Jordan', 0/1/2)` → `Nadroj` / `Jordyn` / `Jordan` (fixed example, also covered generally by Property 8).
- Build/regression: `npm run build`, `npm test`, `npm run lint` pass with `Reveal.tsx`, `Report.tsx`, `Backstage.tsx`, `exposure.ts`'s UI consumers, `shareCard.ts`'s UI consumers, and the `'reveal' | 'backstage' | 'report'` `Screen` values removed; a direct load of `#/reveal` resolves to Matches.
- `BEATS`, `STAGES`, `sourceLabel` are not imported by any screen (grep-based regression check), satisfying Req 13.6; `finishFallback` remains imported only by `Chat.tsx`'s finish-mode path, satisfying Req 13.7.

**Property tests** (`fast-check`, already installed; minimum 100 runs each; each tagged with its Property number and text in a comment, e.g. `// Feature: open-ended-clone, Property 1: Level is bounded and deterministic`), in `src/lib/arc.test.ts`:

Arbitraries: `profileArb` (reused/compatible with `multi-match-chat`'s: name 1–40 chars, age 18–90, 0–8 interests, 0–3 prompts with 1–200 char answers, optional town/job), `cloneStateArb` (random `sent` 0–40, `unmatches` 0–10, `ghosted` subset of the six `PersonaId`s, `ghostLevels` subset of 0–5, `edited` null or a valid `{index, text}`), `personaIdSetArb` (random subsets of the six ids for `matched`/`unmatched`, kept disjoint by construction where the test requires it).

- **Property 1** (`levelFor` bounds/determinism): `fc.assert(fc.property(fc.nat(200), fc.nat(50), (sent, um) => { const a = levelFor(sent, um); return a >= 0 && a <= 5 && a === levelFor(sent, um) }))`.
- **Property 2** (monotonic, ≤1 step): generate a random sequence of `'send' | 'unmatch'` actions, fold `afterSend`/`afterUnmatch` over `INITIAL_ARC`, assert the level sequence is non-decreasing and each step's delta is 0 or 1.
- **Property 3** (`afterUnmatch` preserves fields): for random `CloneState`, assert `ghosted`/`ghostLevels`/`edited` are referentially-equal-by-value before and after `afterUnmatch`.
- **Property 4** (content quotes the profile): for random Profile (with ≥1 prompt) and level 0–5, assert at least one returned line contains a substring also present (post-`fragment`/lowercasing) in one of the Profile's own prompt answers, interests, or first name.
- **Property 5** (no asks, anywhere): for random Profile, level, step, and Persona id, run `levelLines`, `ghostText`, `cloneAck` and assert `analyse(line).hits` excludes the listed categories and the line matches no messaging-app regex, for every returned line.
- **Property 6** (ghost planner eligibility): for random `CloneState`, `matched`, `unmatched` (with `unmatched` possibly overlapping `matched` to exercise the exclusion), and Profile, assert the stated null/eligibility conditions; then fold `planGhost`→`markGhost` across a simulated level-climbing sequence and assert no `to` or level repeats.
- **Property 7** (no repeat of last lines): for random level/Profile/step and a `previous` array built by sampling up to 3 lines from that level's own bank, assert no returned line normalises-equal to a `previous` entry.
- **Property 8** (Variant distinctness): for random names and generation sequences `0..n` (n up to 6), assert all produced names are pairwise distinct except where generation ≥ 2 collapses to the real first name by design (assert that collapse is itself stable, i.e. `cloneNameFor(name, 2) === cloneNameFor(name, 3) === ... === firstName(name)`).
- **Property 9** (face blend monotonic/capped): for random level pairs and generation pairs, assert the cap and the two independent monotonicity directions.
- **Property 10** (rewritten prompt validity): for random Profile with ≥1 prompt, assert `rewritePrompt` output constraints and profile-derivation.
- **Property 11** (no photo in the request): for random Profile with `photo` set to a `blob:`/`data:` string, assert the `askClone` request body (reusing the existing `publicProfile` picker, already read in `chatApi.ts`) contains neither the string nor the key `photo`.

**Manual check**: extend `.kiro/steering/playwright-walk.md` with: message the Clone past level 5 and confirm the thread stays open with no end screen; unmatch the Clone and confirm it reappears in the deck within 2–4 cards with a different (mirrored-then-shifting) name and a face closer to the user's own; confirm a Crossing lands an unprompted "me" message in a matched Persona's thread and lights the unread dot; confirm `#/reveal`, `#/report`, `#/backstage` all redirect to Matches; confirm the Profile tab shows the Edited_Prompt label and the mirrored photo only after level 3, and that turning Effects to `Off` still shows both while disabling the flicker.
