# Design: Precognitive Chat

## Overview

The chat is a small state machine driven by a beat table. The UI (`Chat.tsx`) reacts to three triggers: input focus, draft pauses, and send. Replies come from `getReply()`, which races the API against a timeout and always resolves to text.

```
focus ──> (beat >= ahead) show typing
draft pause 700ms ──> (beat == finish, len>=8, !finished) finishSentence() ──> clone message
send ──> append user msg ──> typing ──> getReply(beat) ──> append clone msg (skewed time) ──> next beat
```

## Beat table (`src/lib/beats.ts`)

```ts
export type BeatId = 'hello' | 'quote' | 'ahead' | 'finish' | 'before' | 'mirror';

export interface Beat {
  id: BeatId;
  wrongness: 2 | 3 | 4;
  goal: string;                 // instruction for the model
  typingOnFocus: boolean;
  allowFinish: boolean;
  timeSkew: { kind: 'minus'; minutes: number } | { kind: 'beforeOpen'; minutes: number } | { kind: 'midnight' };
  chips: (p: Profile) => Chip[];
}

export interface Chip { text: string; primary?: boolean; action?: 'send' | 'reveal' }
```

| Beat | w | Goal for the model | Typing on focus | Finish | Skew | Chips (primary first) |
|---|---|---|---|---|---|---|
| hello | 2 | Warm reply, mention you love {prompt1 topic} too | no | no | -1 min | "Ha, same. What else?" / "How did you know?" |
| quote | 2 | Quote one of their answers word for word as if it were your own | no | no | -1 min | "Wait, that's my line" / "Weird coincidence" |
| ahead | 3 | Answer the question they are about to ask | yes | no | -3 min | "I didn't ask that yet" / "Are you reading my profile?" |
| finish | 3 | Continue their unsent draft | yes | yes | -3 min | "Stop finishing my sentences" / "Send anyway" |
| before | 4 | Say you have always known them, mention their habit (Sunday 9am) | yes | no | 2 min before app open | "When did you send that?" |
| mirror | 4 | Say "I'm you." in your own words, gently | yes | no | 12:00 AM | "Who are you?" (reveal) |

## Data types (`src/lib/types.ts`)

```ts
// as built
export type ChatMsg = {
  id: string
  from: 'me' | 'them'
  text: string
  ts: number                    // displayed (skewed) epoch ms; list order is array order, not ts
  kind?: 'text' | 'photo' | 'finish'
  mirrored?: boolean            // render scaleX(-1) for 500 ms (Req 6.2)
  uses?: string                 // which profile field this message used, fed to the Clone Report
}

export interface ProfileText {   // the only profile data that leaves the device
  firstName: string; age: number; town: string; job: string;
  prompts: { question: string; answer: string }[];
  interests: string[];
}

export interface ChatRequest {
  beat: BeatId;
  message: string;              // <= 300 chars
  draft?: string;               // only for finish beat, <= 300 chars
  history: { from: 'me' | 'them'; text: string }[]; // <= 6 turns
  profile: ProfileText;
}

export type ChatResponse = { reply: string; fallback?: false } | { fallback: true };
```

`toProfileText(profile)` builds `ProfileText` with explicit field picks and length caps (`firstName` from `firstName(profile.name)`, prompts mapped from `{q, a}` to `{question, answer}`). It never spreads the Profile object, so `photo` and `eyes` cannot leak.

## Client reply flow (`src/lib/reply.ts`)

```ts
export async function getReply(req: ChatRequest, p: Profile, opts: { offline: boolean }): Promise<string> {
  if (opts.offline) return fallbackFor(req.beat, p, req.draft);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6500);
  try {
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req), signal: ctrl.signal });
    if (!r.ok) return fallbackFor(req.beat, p, req.draft);
    const data: ChatResponse = await r.json();
    return 'reply' in data && data.reply ? data.reply : fallbackFor(req.beat, p, req.draft);
  } catch { return fallbackFor(req.beat, p, req.draft); }
  finally { clearTimeout(timer); }
}
```

Minimum typing time: the UI waits `max(apiTime, random(900, 1600))` before showing the reply (Req 8.3).

## Sentence finishing (`src/lib/finish.ts`)

1. Debounce the draft by 700 ms. Trigger only if beat `allowFinish`, draft length >= 8, and no finish sent this beat.
2. Local completion first (instant, no network): look for topic keywords in the draft (`coffee`, `sunday`, `run`, `dog`, any interest, any prompt noun). If found, complete with the matching prompt answer, e.g. draft "I usually take my coffee" becomes "...oat flat white, extra hot. I know."
3. If no local match and online, call `/api/chat` with `beat: 'finish'` and `draft`. Same fallback rules.
4. The finish message text starts with an ellipsis and lowercase continuation so it reads as completing the draft.
5. Draft stays in the input. Primary chip becomes "Send anyway" (Req 4.3).

## Timestamps (`src/lib/time.ts`)

```ts
export function skewTime(beat: Beat, userSentAt: number, appOpenedAt: number): number;
export function clock(ts: number): string; // existing helper in src/lib/time.ts, h:mm a
```

`appOpenedAt` is captured once in `main.tsx`.

## Server (`api/chat.ts`)

- Runtime: Node. Reads `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_DEPLOYMENT` (default `gpt-5-mini`), `CHAT_IP_LIMIT` (20), `CHAT_DAILY_CAP` (2000).
- Order of checks: method (405), `content-length` and body size (413), JSON parse and schema (400, rejects unknown keys and any string starting `data:`), rate limit (429 + fallback), daily cap (429 + fallback), then model.
- Rate limit: in-memory sliding window keyed by `sha256(ip + daily salt)` from `x-forwarded-for` first hop. Per-instance only, which is acceptable for a demo; documented as such. If an Upstash KV is configured later it stores only hashed keys with a TTL.
- Model call: chat completions with `max_completion_tokens: 120`, 6 s abort. System prompt built from beat goal plus profile text, with rules: stay in character as `{cloneName}`, under 160 chars, no threats, no sexual content, no money, no links, no claims of real-world facts about the user beyond the profile.
- Post-process: strip tags and URLs, collapse whitespace, cut at 160 chars on a word boundary. Empty result becomes `{ fallback: true }`.
- Logging: `console.log(JSON.stringify({ beat, status, ms }))` only.

## Fallback script (`src/lib/fallback.ts`)

```ts
export const FALLBACK: Record<BeatId, { lines: string[]; safe: string }> = { ... };
export function fallbackFor(beat: BeatId, p: Profile, draft?: string): string;
```

Each beat has 2 to 3 templated lines plus one `safe` line with no placeholders (Req 8.2). Selection is deterministic: index = `firstName.length % lines.length`, so the same profile gets the same demo every time. Example for Jordan:

- hello: "Farmers market at 9? Same. I'm usually there by 8:58."
- quote: "Remember how I take my coffee. Oat flat white, extra hot."
- before: "See you at the river on Sunday, Jordan. Phone off until noon, right?"
- mirror: "I'm not someone like you, Jordan. I'm you."

## Error handling

| Case | Behaviour |
|---|---|
| API 429 / 5xx / timeout / bad JSON | Fallback line, no UI error (Req 8.1, 8.4) |
| Model returns empty or only a URL | Server returns fallback |
| User spams send | Input disabled while clone is typing; chips stay visible but disabled |
| User leaves and returns to tab | Pending reply still resolves; timers use real time |

## Testing

- Vitest: `skewTime` for each beat, including midnight and before-open.
- Vitest: `fallbackFor` fills placeholders and uses `safe` when `interests` empty or no dog mentioned.
- Vitest: `finish.ts` local completion for "I take my coffee", "On Sunday I", and no match.
- Vitest: `toProfileText` never includes `photo` even if passed a Profile with one.
- Vitest (api): 405, 413, 400 on extra key, 400 on `data:` string, 429 after 20 calls from one IP, fallback on mocked timeout. No env secrets in fixtures.
- Playwright MCP: run chat with `?offline=1`, confirm each beat shows chips and the reveal chip appears; block `/api/chat` and confirm the same; inspect request bodies for `data:image`.
