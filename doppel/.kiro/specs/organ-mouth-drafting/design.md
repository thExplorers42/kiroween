# Design Document

## Overview

The browser builds a `TwinBrief` with `buildBrief()` from `lib/retrieve.ts` and posts it to `app/api/draft/route.ts`. The route calls gpt-5.4-mini through `lib/server/ai.ts`, scores each draft with `likeness()` from `lib/style.ts`, and answers `DraftResponse`. Every failure path ends in `fallbackDrafts()` from `lib/fallback.ts`. The same shared modules run on both sides, which is why `lib/style.ts`, `lib/retrieve.ts` and `lib/fallback.ts` must stay free of DOM and Node APIs.

`app/api/voice/route.ts` writes `Twin.voiceNotes`. `app/api/speak/route.ts` is the VOICE BOX. The inbox in the escalation-and-replacement spec reuses the draft call with `count: 1`.

## Architecture

```mermaid
sequenceDiagram
  participant D as app/draft/page.tsx
  participant R as lib/retrieve.ts
  participant API as app/api/draft/route.ts
  participant L as lib/server/limit.ts
  participant AI as lib/server/ai.ts
  participant T as lib/style.ts
  participant F as lib/fallback.ts
  D->>R: buildBrief(twin, incoming, queryVector?)
  D->>API: DraftRequest { twin, incoming, steer?, count: 3 }
  API->>L: limit(req, "draft")
  alt allowed and key present
    API->>AI: chat(gpt-5.4-mini, prompt, 12 s, json)
    AI-->>API: { drafts: string[] }
    API->>T: likeness(each, brief.profile)
    opt any draft < 50
      API->>AI: one retry for that slot
    end
    API-->>D: { drafts, mode: "model" }
  else limited, capped, no key, timeout, bad output
    API->>F: fallbackDrafts(brief, incoming, count)
    API->>T: likeness(each)
    API-->>D: { drafts, mode: "offline" }
  end
```

## Components and interfaces

### `app/api/draft/route.ts`

- Validation: `incoming` 1 to 1,000 chars; `steer` up to 60 chars; `count` 1 or 3; `twin.examples` 0 to 24 items of up to 600 chars; `twin.profile.version === 1`. Otherwise 400.
- Prompt (system): "You write text message replies as {name}. Match this style exactly." followed by a compact style sheet rendered from the profile (average words, lowercase rate as a percent, period-ending rate, top laughs, shorthand, openers, top emoji with rate), `voiceNotes`, then the examples as `them: {context}` / `{name}: {text}` pairs. Rules: reply only with JSON `{"drafts": [..]}`; each draft different in content, not only wording; never say you are an AI; never mention Doppel; never invent facts about third parties.
- Model params: `model: "gpt-5.4-mini"`, `max_completion_tokens: 400`, `response_format: { type: "json_object" }`. No `user` field.
- Distinctness: drop drafts whose lowercase text matches another; refill from fallback if fewer than `count` remain.

### `lib/fallback.ts`

```ts
import type { TwinBrief, Draft } from "./types.ts";
export function fallbackDrafts(brief: TwinBrief, incoming: string, count: 1 | 3): string[];
export function fallbackVoiceNotes(profile: TwinBrief["profile"]): string;
```

- Seeded by FNV-1a of `incoming`, so choices among openers and phrases are deterministic.
- Draft A: the example whose context best overlaps `incoming`, used verbatim.
- Draft B: top opener plus an answer template picked by intent (question, invitation, thanks, apology, other) from a small regex table, then a signature phrase, then the user's casing and end punctuation applied.
- Draft C: B's template with the top laugh or shorthand swapped in, and the length moved toward `avgWords`.
- Casing and punctuation are applied by `applyStyle(text, profile)`, shared with tests.

### `app/api/voice/route.ts`

`VoiceRequest { twin, samples }` with up to 40 samples. gpt-5.4-mini writes 3 lowercase lines describing how the person writes, not what they write about. Offline: `fallbackVoiceNotes(profile)`.

### `app/api/speak/route.ts`

- Reads the body, rejects unknown keys, checks `voice` against `STOCK_VOICES`, `text` 1 to 400 chars.
- Posts to the `gpt-4o-mini-tts` deployment with `{ model, voice, input: text, response_format: "mp3" }`. Streams `audio/mpeg` back with `Cache-Control: no-store`.
- Any failure returns 204. The client then uses `speechSynthesis`.

### Screens and components

- `app/draft/page.tsx`: incoming box, steer chips ("shorter", "warmer", "say no politely", "more me"), three `components/DraftCard.tsx`, the "what it remembered" disclosure.
- `components/DraftCard.tsx`: editable text, `components/LikenessMeter.tsx`, organ label, "Copy with label", "Speak".
- `components/LikenessMeter.tsx`: 20 cells, number, reasons popover.

## Data models

`DraftRequest`, `DraftResponse`, `Draft`, `VoiceRequest`, `VoiceResponse`, `SpeakRequest`, `StockVoice` from `lib/types.ts`. No new types. The chosen stock voice is stored in localStorage as `doppel.voice.v1`.

## Error handling

| Case | Behaviour |
|---|---|
| Model returns non-JSON or fewer drafts | Fill from `fallbackDrafts`, keep `mode: "model"` only if at least one model draft survived, and label each card by its real source |
| Network error from the browser | Run `fallbackDrafts` in the browser, label offline |
| Speak 204 | `speechSynthesis`; if that is missing too, hide Speak and say "No voice on this device." |
| Clipboard denied | Read-only field with the text selected |
| Rate limited | Drafts still appear offline; a one-line note says the twin's mouth is resting until the limit resets |

## Testing strategy

- `lib/fallback.test.ts`: same input gives the same output; three distinct drafts; all built only from brief content plus templates; Mara's offline drafts average likeness 65 or more for the 12 seed questions; `applyStyle` lowercases and strips final periods for Mara.
- Route behaviour without a key is covered by running the dev preview with no `AZURE_FOUNDRY_KEY` in the ship check: drafts must still appear with the offline label.
- `twin-voice-reviewer` agent reads model drafts for the seed questions and flags any that break `.kiro/steering/mara-persona.md`.
- The `privacy-audit` hook checks `app/api/draft`, `app/api/voice` and `app/api/speak` on every save.
