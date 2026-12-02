# Design Document

## Overview

Backstage is a new screen, `src/screens/Backstage.tsx`, shown between Reveal and the Clone Report. It is a read-only debrief: it takes the profile, the clone, the chat log and the beat the user actually reached, and explains how each part of the con was built. Nothing on Backstage is computed by the component itself — every number, every line, and every chip comes from a new pure module, `src/lib/backstage.ts`, that the component only renders.

The screen has five sections (build stats, the face, the playbook timeline, the precognition explained, Clone Report CTA) plus a fixed bottom action bar. All copy, citations and labels live in `src/data/backstage.ts` so the tone and fact hooks can check them in one place, consistent with the rest of the codebase (`src/data/awareness.ts`, `src/data/resources.ts`).

Backstage introduces no new state. It reads `profile`, `clone`, `chat`, `beat` and `buildMs` from the existing `App.tsx` store (`useStore()`) and calls `go('report')` / `go('reveal')` for navigation, exactly like `Reveal.tsx` and `Report.tsx` already do.

### Open decision: the "written scripts" claim (Requirement 5.7-5.9)

The requirements document asks for a claim that scam operations run from prepared, systematized conversations, sourced from Pankajakshan et al., arXiv:2512.16280 (USENIX Security Symposium 2026). The abstract was fetched directly from `https://arxiv.org/abs/2512.16280` during design authoring (2026-12-02) and supports, verbatim in substance: the paper interviewed 145 insiders and found **87% of scam labor consisted of "systematized conversational tasks" readily susceptible to automation**. The abstract does not use the phrase "written scripts," does not claim conversations are read verbatim from a document, and the study is about romance-baiting operations run by organized crime syndicates — not every romance scam.

Because this source clears the bar in `scam-facts.md` (fetched, checked, and the claim text stays within what the page supports), the design uses it, worded narrowly:

> "Researchers who interviewed 145 insiders found that 87% of scam labor was systematized conversational tasks."

This sentence is stored as a single `Citation`-backed string in `src/data/backstage.ts`, not hard-coded in the component, so it can be pulled per Requirement 5.9 (the omit-if-unverified fallback) without touching JSX. If a future edit to `backstage.ts` ever sets `checked` to `null` or removes the `pankajakshan2026` citation, `getPrecognitionCopy()` (see Data Models) drops the sentence and the stat with it, and Backstage falls back to the Requirement 5.6 explanation alone ("the match could 'answer' before you because every line came from a plan built in advance from your public profile"), with no number and no citation link. This fallback path is exercised by a unit test (Requirement 5.9) so the omission behavior is verified, not just assumed.

## Architecture

```mermaid
flowchart TB
    subgraph Store["App.tsx store"]
        profile[profile]
        chatLog[chat]
        beatN[beat]
        buildMsV[buildMs]
    end

    subgraph Logic["src/lib/backstage.ts (pure)"]
        getStageTimeline["getStageTimeline(profile, chat, beat)"]
        getPrecognition["getPrecognition(chat)"]
        getDetailCount["getDetailCount(timeline)"]
        formatBuildTime["formatBuildTime(buildMs)"]
    end

    subgraph Data["src/data/backstage.ts (static copy)"]
        citations[Citations]
        stageFlagMap[Stage -> FlagId map]
        copyStrings[Stat labels, explanations]
    end

    subgraph External["Existing modules, read-only"]
        beatsTs["src/lib/beats.ts\nSTAGES, BEATS, sourceLabel"]
        redflagsTs["src/lib/redflags.ts\nFLAGS"]
        faceComp["src/components/UncannyFace.tsx\nSTRANGER"]
    end

    Store --> Logic
    beatsTs --> Logic
    Logic --> Component
    Data --> Component
    redflagsTs --> Component
    faceComp --> Component

    subgraph Component["src/screens/Backstage.tsx"]
        s1[Build stats section]
        s2[Face section]
        s3[Playbook timeline section]
        s4[Precognition section]
        s5[Bottom action bar]
    end

    Component -->|go('report')| Store
    Component -->|go('reveal')| Store
```

**Layering rule:** `Backstage.tsx` never computes a Stage_Reached, a count, or a chip label itself. It calls the four `backstage.ts` functions once per render (they are cheap, pure, and memoized with `useMemo` keyed on `[profile, chat, beat]` / `[chat]` / `[timeline]` / `[buildMs]`) and passes the results, plus static strings from `backstage.ts`, into presentational JSX. This mirrors how `Report.tsx` consumes `src/lib/exposure.ts` and `src/data/awareness.ts` today.

## Sequence: Reveal → Backstage → Report

```mermaid
sequenceDiagram
    actor User
    participant Reveal as Reveal.tsx
    participant Store as App.tsx store
    participant Backstage as Backstage.tsx
    participant Logic as lib/backstage.ts
    participant Data as data/backstage.ts
    participant Report as Report.tsx

    User->>Reveal: tap "See how the con was built"
    Reveal->>Store: go('backstage')
    Store->>Backstage: render (profile, clone, chat, beat, buildMs)
    Backstage->>Logic: getStageTimeline(profile, chat, beat)
    Logic-->>Backstage: 5 StageTimelineEntry (source, reached, lines)
    Backstage->>Logic: getPrecognition(chat)
    Logic-->>Backstage: {precognitive, finished}
    Backstage->>Logic: getDetailCount(timeline)
    Logic-->>Backstage: n (0..8)
    Backstage->>Logic: formatBuildTime(buildMs)
    Logic-->>Backstage: display string
    Backstage->>Data: citations, stage-flag map, copy strings
    Data-->>Backstage: static text + Citation records
    Backstage->>Backstage: move focus to h1 on mount
    Backstage-->>User: render 5 sections + fixed CTA bar
    alt user taps "See your Clone Report"
        User->>Backstage: tap primary button
        Backstage->>Store: go('report')
        Store->>Report: render
    else user taps "Back to the reveal"
        User->>Backstage: tap secondary link
        Backstage->>Store: go('reveal')
    end
```

No network, storage, or clock access happens anywhere in this flow (Requirement 9.1-9.3): every input the logic layer needs is already present in the store, and `formatBuildTime` consumes the `buildMs` number computed earlier by `App.tsx`'s existing `performance.now()` call, not a fresh timestamp read inside Backstage.

## Components and Interfaces

### `src/screens/Backstage.tsx`

One component, no children files (one component per file, per `structure.md`). Internal layout, top to bottom:

1. `<h1>` screen title, `tabIndex={-1}` and `ref`-focused on mount (Requirement 1.7).
2. `<section aria-labelledby="bs-stats-h">` — Build stats (Requirement 2).
3. `<section aria-labelledby="bs-face-h">` — The face (Requirement 3), renders `<UncannyFace>` three times with fixed `self` values plus the user's own `<img>`.
4. `<section aria-labelledby="bs-timeline-h">` — Playbook timeline (Requirement 4), an `<ol>` of five `<li>` stage blocks.
5. `<section aria-labelledby="bs-precog-h">` — Precognition explained (Requirement 5).
6. A fixed bottom bar (not a `<section>`, it is chrome) with the primary button and the secondary text link (Requirement 1.3-1.6).

Props: none. It reads everything through `useStore()`.

### `src/lib/backstage.ts` (new, pure, no DOM/network/clock)

```ts
export type StageSource = 'actual' | 'script'
export type ReachedState = 'reached' | 'passed' | 'not_reached'

export type TimelineLine = {
  text: string
  stage: StageId
  uses: Source[]          // [] when the line carries no profile detail
  mirrored: boolean
}

export type StageTimelineEntry = {
  stage: StageId
  name: string
  what: string
  source: StageSource     // 'actual' if >=1 ChatMsg qualifies, else 'script'
  reached: ReachedState
  lines: TimelineLine[]   // always length >= 1
}

export function getStageTimeline(profile: Profile, chat: ChatMsg[], beat: number): StageTimelineEntry[]
export function getPrecognition(chat: ChatMsg[]): { precognitive: number; finished: number }
export function getDetailCount(timeline: StageTimelineEntry[]): number
export function formatBuildTime(buildMs: number): string
```

- `getStageTimeline` walks `STAGES` in order. For each stage it filters `chat` for Actual_Lines (`from === 'them' && stage === thisStage && kind !== 'photo' && kind !== 'finish'`). If any exist, `source = 'actual'` and `lines` are those messages in chat order, each mapped to `{ text, stage, uses: msg.uses ?? [], mirrored: msg.mirrored ?? false }`. Otherwise `source = 'script'` and `lines` come from `BEATS[*].lines(profile)` filtered to that stage (every `BeatLine` has a defined `stage`, and `STAGES` guarantees at least one `BeatLine` targets each stage, so `lines` is never empty regardless of `source`).
- Stage_Reached: if any Actual_Line exists anywhere in `chat`, it's the last `STAGES`-order stage with an Actual_Line. Otherwise it's derived from `beat` via the mapping in the Glossary (0,1→`mirroring`; 2→`love_bombing`; 3→`isolation`; 4→`money`; `isolation`'s `emergency` stage is never itself a `beat`-derived target, so when `beat` is used as the fallback, `emergency` only receives `reached: 'passed'` when `money` is reached, and `not_reached` otherwise — this matches `STAGES` order, where `emergency` sits between `isolation` and `money`). Every stage before Stage_Reached is `passed`; every stage after is `not_reached`.
- `getPrecognition` mirrors the exact test `Chat.tsx` uses for "Sent before your message" (`m.from === 'them' && m.ts < lastMeTs && chat.slice(0, i).some(x => x.from === 'me' && x.ts > m.ts)`), applied to every `them` message, plus a `kind === 'finish'` message always counts as both precognitive and finished.
- `getDetailCount` collects the `Set` of `Source` values across every `uses` array in every `TimelineLine` of the timeline and returns its size.
- `formatBuildTime`: `!Number.isFinite(buildMs) || buildMs < 0` → `"under 1 s"`; `buildMs < 1000` → `` `${Math.round(buildMs)}ms` ``; else → `` `${(buildMs / 1000).toFixed(1)}s` ``.

### `src/data/backstage.ts` (new, static copy and citations)

```ts
export type Citation = {
  id: 'debruine2002' | 'debruine2005' | 'pankajakshan2026'
  authors: string
  title: string
  journal: string
  year: number
  volume?: string
  pages?: string
  doi: string
  url: string
  checked: string // ISO date
}

export const CITATIONS: Citation[]

export const FACE_EXPLANATION: { lead: string; readingLine: string; scopeNote: string }
export const STAGE_FLAG_IDS: Record<StageId, FlagId[]>
// mirroring: ['mirroring'], love_bombing: ['love_bombing'], isolation: ['off_platform','secrecy'],
// emergency: ['emergency'], money: ['money_request','gift_cards']

export const STAT_LABELS: { builtIn: string; measuredOn: string; detailsUsed: string; photosUploaded: string; photoNeverLeft: string }
export const PRECOGNITION_COPY: {
  explainStaged: string
  explainPlanned: string
  scriptedClaim: { citationId: 'pankajakshan2026'; text: string } | null
  closingFlag: { id: 'mirroring' } // name + todo pulled live from FLAGS, never duplicated
}
```

`PRECOGNITION_COPY.scriptedClaim` is `null` if the `pankajakshan2026` citation is ever removed from `CITATIONS` or its `checked` date is cleared; the component checks for a matching, checked citation before rendering the sentence and its number, satisfying Requirement 5.9 without a separate feature flag.

### Reused interfaces (no changes)

- `STAGES`, `BEATS`, `Source`, `StageId`, `sourceLabel` from `src/lib/beats.ts` — imported, never duplicated (Requirement 6.13).
- `FLAGS`, `FlagId` from `src/lib/redflags.ts` — Backstage looks up `FLAGS.find(f => f.id === id)!.name` / `.todo` for each id in `STAGE_FLAG_IDS[stage]` and the closing `mirroring` flag; it never writes a flag string itself.
- `ChatMsg`, `Profile` from `src/lib/types.ts` — unchanged.
- `STRANGER` from `src/components/UncannyFace.tsx` — unchanged; Backstage renders `<UncannyFace src={STRANGER.src} eyes={STRANGER.eyes} self={0} .../>`, `<UncannyFace src={profile.photo} eyes={profile.eyes} self={0.62} .../>`, and a plain `<img src={profile.photo}>` for the "You" thumbnail (self=1 is just the real photo, no shader needed, matching Reveal's own pattern at `phase === 'you'`).

`Chat.tsx` is not modified: Backstage only reads `ChatMsg` values that already exist (`uses`, `stage`, `kind`, `mirrored`, `ts`, `from`), all already defined in `types.ts` per the requirements' "existing code this spec builds on."

## Data Models

```mermaid
classDiagram
    class StageTimelineEntry {
      +StageId stage
      +string name
      +string what
      +"actual"|"script" source
      +"reached"|"passed"|"not_reached" reached
      +TimelineLine[] lines
    }
    class TimelineLine {
      +string text
      +StageId stage
      +Source[] uses
      +boolean mirrored
    }
    class Precognition {
      +number precognitive
      +number finished
    }
    class Citation {
      +string id
      +string authors
      +string title
      +string journal
      +number year
      +string volume
      +string pages
      +string doi
      +string url
      +string checked
    }
    StageTimelineEntry "1" --> "1..*" TimelineLine
```

No persistence. No server model. `Profile`, `ChatMsg`, `Clone` are the existing in-memory types from `src/lib/types.ts` and `src/lib/clone.ts`; Backstage adds no field to them.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Finished, precognitive and sender counts are ordered

For any chat log, the number of Finished_Messages returned by `getPrecognition` is less than or equal to the number of Precognitive_Messages, which is less than or equal to the number of messages with `from` equal to `them`.

**Validates: Requirements 6.5**

### Property 2: Stage timeline is deterministic

For any profile, chat log and beat value, calling `getStageTimeline` twice with the same arguments returns deeply equal results.

**Validates: Requirements 6.6**

### Property 3: Stage timeline always has five non-empty, ordered entries

For any profile, chat log and beat value, `getStageTimeline` returns exactly five entries, in the same order as `STAGES`, and every entry's `lines` array has at least one element.

**Validates: Requirements 4.1, 6.1, 6.7**

### Property 4: Exactly one stage is reached, and every earlier stage is passed

For any profile, chat log and beat value, exactly one entry in the timeline returned by `getStageTimeline` has `reached` equal to `"reached"`, and every entry before it in `STAGES` order has `reached` equal to `"passed"`, and every entry after it has `reached` equal to `"not_reached"`.

**Validates: Requirements 4.10, 4.11, 6.8**

### Property 5: A stage shows Actual_Lines when they exist, otherwise Scripted_Lines

For any profile and chat log, for any stage that has at least one Actual_Line in the chat, `getStageTimeline` reports `source: 'actual'` for that stage and its `lines` equal exactly the chat's Actual_Lines for that stage in chat order; for any stage with no Actual_Line, `getStageTimeline` reports `source: 'script'` and its `lines` equal exactly the Scripted_Lines `BEATS[*].lines(profile)` produces for that stage, regardless of whether those Actual_Lines originated from `fallback.ts` or from `/api/chat`.

**Validates: Requirements 4.3, 4.4, 9.5**

### Property 6: Detail count is a bounded, consistent tally of sources in use

For any profile, chat log and beat value, `getDetailCount(getStageTimeline(profile, chat, beat))` returns a number between 0 and 8 inclusive, equal to the number of distinct `Source` values appearing across every `uses` array in the timeline.

**Validates: Requirements 6.3, 6.9**

### Property 7: Every rendered Source_Chip label matches `sourceLabel` for a tag the line actually carries

For any `TimelineLine` with a non-empty `uses` array and any index into that array, the Source_Chip text rendered for that index equals `sourceLabel(uses[index], profile)`, and the number of chips rendered for that line equals `uses.length`.

**Validates: Requirements 4.7, 6.10**

### Property 8: `formatBuildTime` renders a single correct bucket for every input

For any finite number `n >= 0`, `formatBuildTime(n)` returns a whole-millisecond string ending in `"ms"` when `n < 1000`, or a one-decimal string ending in `"s"` when `n >= 1000`; for any input that is not finite or is negative, `formatBuildTime` returns exactly `"under 1 s"`.

**Validates: Requirements 2.1, 2.2, 2.4, 6.4**

### Reflection on redundant candidates

The initial pass produced candidate properties for 2.5 (details stat equals Detail_Count), 4.5/4.6 (label text follows from `source`), and 4.10-4.12 (reached/not-reached visible text). Each is a thin rendering layer over a value already pinned down by Property 3, 4 or 6 — testing the rendering text is an example test (fixed string per `source`/`reached` value), not a new universal property, so they were folded into unit tests instead of separate properties. Property 5 subsumes the original separate 4.3 and 4.4 candidates, since "actual when present, script otherwise" is one branch condition on one function. Property 6 merges the original 6.3 (definition) and 6.9 (bound) candidates, since the bound only has meaning in terms of the same count. Property 7 merges 4.7 and 6.10, which were the same claim stated from the UI side and the logic side. Property 8 merges 2.1, 2.2, 2.4 and 6.4, which together describe the three branches of one formatting function.

## Error Handling

| Condition | Handling |
|---|---|
| `profile.photo` fails to load (`<img onError>`) | Face section keeps the stranger and blend thumbnails, swaps the "You" thumbnail for a text placeholder (`"Photo unavailable"`), and leaves the other four sections untouched (Requirement 3.11). No thrown error, no blank screen. |
| WebGL unavailable or context lost on the blend thumbnail | Delegated entirely to `UncannyFace`'s existing Canvas2D fallback (Requirement 3.12); Backstage passes the same props it always does and renders whatever `UncannyFace` returns. |
| `buildMs` is `NaN`, negative, or `Infinity` | `formatBuildTime` returns `"under 1 s"` and the "Measured on this device" label is suppressed per Requirement 2.4 (handled by Property 8 and a matching unit test, not a thrown error). |
| Chat log is empty (fresh load, `?skip=backstage`, or after `startOver`) | `getStageTimeline` returns all five stages with `source: 'script'`; `getPrecognition` returns `{ precognitive: 0, finished: 0 }`; the precognition section renders "The chat was skipped, so no message was stamped early." (Requirement 5.4). No special-casing needed in the component beyond that string branch. |
| `pankajakshan2026` citation missing, or `checked` falsy, in `backstage.ts` | The scripted-labor sentence and its number are omitted; Requirement 5.6's planning explanation still renders. Covered by a unit test that temporarily clears `PRECOGNITION_COPY.scriptedClaim` via a test-only module mock, or more simply by asserting the component's render function given `scriptedClaim: null`. |
| A `ChatMsg.uses` entry contains a `Source` not recognised by `sourceLabel` | Cannot happen by construction: `uses` is typed as `Source[]` from `src/lib/beats.ts` and only ever populated by `BEATS[*].lines()` or the (unmodified) `/api/chat` path, which is validated server-side against the same `Source` union in `types.ts`. No runtime guard added; this is a type-level invariant, not a handled error. |
| Offline (`navigator.onLine === false`) | No behavior change: Backstage never issues a network request (Requirement 9.1), so "offline" and "online" render identically except that citation `<a>` links simply fail to navigate if tapped, same as any external link with no connection. |

## Testing Strategy

**Unit tests** (`src/lib/backstage.test.ts`, Vitest, sibling to the new module per `structure.md`):

- `getStageTimeline` example cases: empty chat (all `script`, Stage_Reached from `beat`), a chat with Actual_Lines through `isolation` only (stages after `isolation` are `script`/`not_reached`), and a chat that reaches `money` (Requirement 6.14's named cases — "skipped chat" and "ends before `money`").
- `getPrecognition` example cases: no messages, one `finish` message, a chat with out-of-order timestamps matching `Chat.tsx`'s own "Sent before your message" fixture if one exists.
- `formatBuildTime` example cases: `0`, `999`, `1000`, `1999.6`, `NaN`, `-5`, `Infinity`.
- Component-level render tests (React Testing Library) for: exactly one primary button and one secondary link (1.3, 1.6); focus moves to the `h1` on mount (1.7); build stats render as labelled pairs with the constant "Photos uploaded: 0" and "Your photo never left this device." (2.6-2.8); Face_Strip renders three captions and correct `alt` text, and swaps to the text placeholder on an `img` error event (3.2-3.3, 3.11); each Stage block shows `aria-current="step"` only on Stage_Reached and the literal "Not reached in your chat" text on every stage after it (4.10-4.11); the three flag-bearing stages (`isolation`, `money`, plus `mirroring`/`love_bombing`/`emergency`) render the exact `FLAGS` name and `todo` strings (4.13-4.15); Stage_Line text renders via a text node, never `dangerouslySetInnerHTML` (4.16); `mirrored: true` lines render without any mirror CSS class (4.17); the precognition section renders the citation-backed sentence when `pankajakshan2026` is present/checked and omits it (with no number) when it is not (5.7-5.9); citation links carry `target="_blank"` and `rel="noopener noreferrer"` plus adjacent "This link leaves Unmatch." text (7.6-7.7); `reduced-motion` media query mocked true/false drives the no-animation vs fade-and-rise paths (8.7-8.8); a mocked `fetch`/`XMLHttpRequest`/`localStorage`/`sessionStorage` spy records zero calls through a full render and both button taps (9.1-9.3).

**Property-based tests** (same file, using `fast-check`, the existing project convention for the Vite/TS/Vitest stack — not implemented from scratch): each property above becomes one `fc.assert(fc.property(...))` block, minimum 100 runs, generating random `Profile`-shaped objects (name/town/job/prompts/interests of bounded length), random `ChatMsg[]` logs (random `from`, `ts`, `kind`, `stage`, `uses`, `mirrored` within their typed domains), and random `beat` integers in `[0, BEATS.length - 1]`. Each test is tagged with a comment naming its design property, for example:

```ts
// Feature: scam-backstage, Property 4: Exactly one stage is reached, and every earlier stage is passed
```

Property-based tests cover the logic module only (`src/lib/backstage.ts`); the component-level behaviors in the unit test list above stay example-based, consistent with the project's existing split (`src/lib/redact.test.ts` tests pure logic; nothing in the repo property-tests a screen component).
