# Design Document

## Overview

A family member taps Knock on the dashboard. The server stores a `knock` event. The device already polls `/api/household/[code]` every 20 seconds, so it sees a pending knock in the next state, the spirit speaks a fixed, localized line, and the huge button becomes "I am fine". A tap or a spoken "I am fine" posts `knock_answered`. The server stores the answer and sends one Web Push. If nobody answers within the household's `knock_timeout_min` while the device is online, `computeStatus` returns a watch alert that `dispatchAlerts` pushes once.

The design adds no new store methods and no new runtime dependencies. All knock state is derived from the event log by pure functions in `lib/status.ts`, in the same way that dose slots and the help window are derived today.

Decisions that fit what already exists:

- **State from events, not a new table.** `events` already holds `help`, `wake`, `chat`. Two new kinds, `knock` and `knock_answered`, are enough. The rate limit, the pending state, and the reply time are all computed from the same list the status engine already reads (last 36 hours).
- **Cooldown from stored events, not from `lib/ratelimit.ts`.** The in-memory limiter is per instance and resets on cold start. A 5 minute rule must hold across Vercel instances, so the event log is the source of truth. The per-IP limiter is kept as a second, coarse guard against floods.
- **Fixed lines, no AI.** The knock line, the thanks line, and the button label come from `lib/i18n.ts`. This keeps the feature working with no `AZURE_AI_KEY` and keeps the spirit from inventing words for a family member.
- **Voice answer checked on the device before chat.** A keyword match runs on the transcript that already exists on the device (from `/api/stt` or the browser). The match is local and the transcript is not sent anywhere extra.
- **Timezone is not used.** Every knock rule compares two instants (`event.at` and `now`). The household time zone only affects how the dashboard formats "Knock sent at 14:02" and the push body, through the existing `localParts`.

## Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Fam as Family member
    participant Dash as Dashboard (FamilyDashboard)
    participant API as /api/household/[code]/knock
    participant Store as lib/store.ts
    participant Dev as Device (Device.tsx)
    participant Evt as /api/household/[code]/events
    participant Push as lib/push.ts
    actor Elder

    Fam->>Dash: Tap Knock (name, relation)
    Dash->>API: POST { fromName, relation }
    API->>Store: getHousehold, listEvents(36 h)
    API->>API: knockCooldown(events, now)
    alt cooldown active
        API-->>Dash: 429 { error, retryAfterSec }
    else allowed
        API->>Store: addEvent("knock", { fromName, relation }, now)
        API-->>Dash: 200 HouseState (status.knock.state = waiting)
    end

    Dev->>API: poll GET /api/household/[code] every 20 s
    Note over Dev: state.status.knock is waiting
    Dev->>Elder: Spirit: "Your daughter Priya is knocking. Are you alright? Press the big button if you are fine."
    Dev->>Dev: Big button label = "I am fine", open one listening turn

    alt Elder taps the big button
        Elder->>Dev: tap
    else Elder says "yes, I am fine"
        Elder->>Dev: speech, transcript, saysFine(lang, text)
    end
    Dev->>Evt: POST { kind: "knock_answered", via }
    Evt->>Store: listEvents, pendingKnock(events, now)
    alt pending knock found
        Evt->>Store: addEvent("knock_answered", { knockId, via }, now)
        Evt->>Push: notifyKnockAnswered(house, knock, now)
        Push->>Store: claimAlert("knock_answered:<knockId>")
        Push-->>Fam: Web Push "<Elder> says they are fine"
        Evt-->>Dev: { ok, answered: true, state }
        Dev->>Elder: Spirit: "Thank you. I will tell the family."
    else nothing pending or already answered
        Evt-->>Dev: { ok, answered: false, state }
    end

    Note over Dash,Store: If no answer, a later GET, event post, or daily cron runs houseState(evaluate: true)
    Dash->>API: GET state
    API->>API: computeStatus: age >= knockTimeoutMin and deviceOnline
    API->>Push: dispatchAlerts (claimAlert "knock_unanswered:<knockId>")
    Push-->>Fam: Web Push "No answer to your knock" (once)
```

### Known limitation

Alert evaluation runs when the device posts events, when a dashboard loads the state, and on the daily cron. If the machine is online and nobody has the dashboard open, the "No answer" push is sent by the next heartbeat. The device posts a heartbeat every 2 minutes, and the events route runs the evaluation, so the delay is at most about 2 minutes in practice. If the device is off, the existing offline alert is the signal, and the knock alert waits until the device is back (Requirement 7.3, 7.4).

## Data Models

### Event kinds

`lib/types.ts`:

```ts
export type EventKind =
  | "dose_taken" | "voice" | "chat" | "heartbeat" | "alert"
  | "message_played" | "wake" | "help"
  | "knock"            // family -> device. data: { fromName: string; relation: Relation }
  | "knock_answered";  // device -> family. data: { knockId: number; via: "button" | "voice" }
```

| kind | data | Written by | Why it reveals nothing the elder said |
| --- | --- | --- | --- |
| `knock` | `{ fromName, relation }` | knock route | The family typed the name. The elder said nothing. |
| `knock_answered` | `{ knockId, via }` | events route | A single tap or a keyword match. No words are kept. |

`.kiro/steering/privacy.md` gets two rows for these kinds (Requirement 9.4). Existing code already writes `help`, `wake`, and `chat` events that the privacy table does not list; that gap is out of scope here and is noted in the task for the privacy update.

### Household column

`lib/types.ts`: `Household.knockTimeoutMin: number` with a comment: minutes to wait for an answer to a knock before the family is alerted.

`lib/store.ts` (Neon):

```sql
-- appended to SCHEMA; safe to re-run on an existing database
alter table households add column if not exists knock_timeout_min int not null default 15;
```

- `toHousehold` reads `knock_timeout_min` with `Number(r.knock_timeout_min ?? 15)`.
- `createHousehold` inserts `knock_timeout_min`.
- `updateHousehold` maps `knockTimeoutMin` to `knock_timeout_min`.
- The memory store keeps `knockTimeoutMin` on the household object. `NewHousehold` is `Omit<Household, "createdAt">`, so the two creators (`app/api/household/route.ts` and `lib/demo.ts`) must pass `knockTimeoutMin: DEFAULT_KNOCK_TIMEOUT_MIN`. The compiler finds both.
- The steering data model uses uuid keys and `grace_min`; the shipped code uses text ids and also has `clock_offset_min`. This design follows the shipped code and keeps the same snake_case column naming and `int not null default` style as `grace_min`.

No new table. `alerts_sent` is reused with two new key shapes:

| Key | Meaning | Written by |
| --- | --- | --- |
| `knock_unanswered:<knockId>` | the "No answer" push was sent | `dispatchAlerts` (alert key) |
| `knock_answered:<knockId>` | the "is fine" push was sent | `notifyKnockAnswered` |

Retention: `knock` events are removed by the existing cleanup (`events` older than the retention window). `alerts_sent` rows go with the household through `on delete cascade`.

## Pure logic: `lib/status.ts`

No I/O. Every function takes plain data and a `now` argument.

```ts
export const DEFAULT_KNOCK_TIMEOUT_MIN = 15;
export const MIN_KNOCK_TIMEOUT_MIN = 5;
export const MAX_KNOCK_TIMEOUT_MIN = 60;
export const KNOCK_COOLDOWN_MIN = 5;      // 300 s between knocks
export const KNOCK_WINDOW_MIN = 120;      // after this an unanswered knock expires

export type KnockState = "waiting" | "unanswered" | "answered" | "expired";

export interface KnockStatus {
  id: number;                 // event id of the knock
  fromName: string;
  relation: Relation;
  at: string;                 // ISO instant of the knock
  state: KnockState;
  ageMin: number;             // whole minutes since the knock, floor
  answeredAt: string | null;
  via: "button" | "voice" | null;
}
```

`HouseStatus` gains:

```ts
knock: KnockStatus | null;            // newest knock in the loaded events, or null
knockNextAllowedAt: string | null;    // ISO instant when the cooldown ends, or null when allowed
```

and `AlertReason` gains `"knock_unanswered"`.

### Functions

| Function | Signature | Rule |
| --- | --- | --- |
| `latestKnock` | `(events) => HouseEvent \| null` | Newest `knock` event by `at`, ties broken by `id`. Ignores events with an unparsable `at`. |
| `knockCooldown` | `(events, now) => { allowed: boolean; retryAfterSec: number; nextAllowedAt: string \| null }` | `elapsed = now - latest.at`. `allowed` when there is no knock or `elapsed >= 300_000` ms. Otherwise `retryAfterSec = ceil((300_000 - elapsed) / 1000)`. A knock stamped in the future (clock offset change) counts as `elapsed = 0`. |
| `knockStatus` | `(events, now, timeoutMin, deviceOnline) => KnockStatus \| null` | See the state table. |
| `pendingKnock` | `(events, now) => KnockStatus \| null` | `knockStatus(...)` when the state is `waiting` or `unanswered`, else null. Used by the events route to decide whether an answer counts. `timeoutMin` and `deviceOnline` do not change whether a knock is pending, so the route passes defaults. |

State table for the newest knock `K`, `age = now - K.at`:

| Condition | State |
| --- | --- |
| An event `knock_answered` with `data.knockId === K.id` exists | `answered` |
| `age >= KNOCK_WINDOW_MIN` minutes | `expired` |
| `age >= timeoutMin` minutes and `deviceOnline` | `unanswered` |
| otherwise | `waiting` |

Order matters: answered wins over expired, so a reply that arrives at any time keeps its reply time on the dashboard.

Boundaries, with `timeoutMin = 15`:

| Age | Online | State |
| --- | --- | --- |
| 14 min 59 s | yes | `waiting` |
| 15 min 00 s | yes | `unanswered` |
| 15 min 00 s | no | `waiting` (no alert) |
| 119 min 59 s | yes | `unanswered` |
| 120 min 00 s | yes | `expired` |

Rate limit boundaries: 4 min 59 s since the last knock gives `retryAfterSec = 1` and `allowed = false`. Exactly 5 min 00 s gives `allowed = true`.

### `computeStatus` changes

1. **Last seen.** The loop `if (e.kind !== "alert") lastSeen = ...` currently counts every kind. `knock` is written by the family, so it must be skipped too: `if (e.kind !== "alert" && e.kind !== "knock")`. Without this, a knock would make an offline machine look online and suppress the offline alert (Requirement 9.5). `knock_answered` comes from the device and still counts as presence.
2. **Knock state.** After `deviceOnline` is known, call `knockStatus(events, now, house.knockTimeoutMin, deviceOnline)` and `knockCooldown(events, now)`; put the results on the returned status.
3. **Alert.** When the state is `unanswered`, push:

```ts
{
  key: `knock_unanswered:${k.id}`,
  level: "watch",
  reason: "knock_unanswered",
  title: "No answer to your knock",
  detail: `${house.elderName} has not answered the knock from ${k.fromName} sent ${k.ageMin} minutes ago. A phone call may help.`,
  push: true,
}
```

The mood computation already maps any alert list without `level: "alert"` to `watch`, so no change there.

4. **Events window.** `houseState` loads 36 hours of events, which covers the 120 minute window and the dashboard's reply display.

## API

| Route | Method | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| `/api/household/[code]/knock` (new) | POST | `{ fromName: string, relation: Relation }` | 200 `HouseState` | 400 `{ error }` bad body; 404 unknown code; 429 `{ error, retryAfterSec }` cooldown or per-IP flood |
| `/api/household/[code]/events` | POST | `{ kind: "knock_answered", via?: "button" \| "voice" }` | 200 `{ ok, answered, state }` | 404; 429 existing per-IP limit; 400 unknown kind |
| `/api/household/[code]` | PATCH | adds `knockTimeoutMin` | 200 `HouseState` | 400 `{ error }` when not an integer from 5 to 60 |
| `/api/household/[code]/demo-skip` | POST | adds `keepOnline?: boolean` | 200 `HouseState` | 403 non-demo; 409 existing |

### Knock route (`app/api/household/[code]/knock/route.ts`)

```text
house = loadHouse(code)                         -> 404 { error } when missing
rateLimit(`knock:${ip}`, 12, 60_000)            -> 429 { error }  (coarse flood guard only)
body = await req.json().catch(() => null)       -> 400 when null
fromName = str(body.fromName, 40); relation = body.relation
validate by hand: fromName.length >= 1 and RELATIONS.includes(relation) -> else 400 { error }
now = houseNow(house)
events = store().listEvents(house.id, since 36 h)
cd = knockCooldown(events, now)                 -> 429 { error, retryAfterSec } when !cd.allowed
store().addEvent(house.id, "knock", { fromName, relation }, now)
return json(await houseState(house, { evaluate: false, baseUrl }))
```

The route reads the body at most 16 KB (the default for non-upload routes). The route never logs the body.

Two simultaneous knocks can both pass the cooldown check because the event log has no unique constraint. The result is two `knock` events a few milliseconds apart. The newest wins in `knockStatus`, so nothing breaks, and the cost is one extra spoken line at worst. This is accepted instead of adding a lock.

### Events route change

Add a case beside `help`:

```ts
case "knock_answered": {
  const events = await s.listEvents(house.id, since);
  const k = pendingKnock(events, now);
  if (k) {
    const via = body.via === "voice" ? "voice" : "button";
    await s.addEvent(house.id, "knock_answered", { knockId: k.id, via }, now);
    await notifyKnockAnswered(house, k, now, baseUrl).catch(() => 0);
    answered = true;
  }
  break;
}
```

The response is `{ ok: true, confirm, answered, state }`. If two answers race, two `knock_answered` events can be stored. Both point at the same `knockId`, `knockStatus` treats the knock as answered either way, and `claimAlert("knock_answered:<knockId>")` lets only one push through (Requirement 11.5).

### `lib/push.ts`: `notifyKnockAnswered`

```ts
export async function notifyKnockAnswered(house: Household, k: KnockStatus, now: Date, baseUrl: string) {
  if (!(await store().claimAlert(house.id, `knock_answered:${k.id}`))) return 0;
  const lp = localParts(now, house.tz);
  return sendPush(house, {
    title: `${house.elderName} says they are fine`,
    body: `Answered your knock at ${hh}:${mm}.`,
    tag: `knock_answered:${k.id}`,
    url: `${baseUrl}/family/${house.id}`,
  });
}
```

The wording avoids gendered pronouns (Requirement 6.3). Time is formatted in the household zone through the existing `localParts`. `sendPush` already returns 0 when VAPID keys are missing, so the dashboard still shows the reply time without push (Requirement 6.7).

### PATCH validation

```ts
if (body.knockTimeoutMin !== undefined) {
  const n = body.knockTimeoutMin;
  if (!Number.isInteger(n) || n < MIN_KNOCK_TIMEOUT_MIN || n > MAX_KNOCK_TIMEOUT_MIN)
    return bad("Knock timeout must be a whole number of minutes from 5 to 60");
  patch.knockTimeoutMin = n;
}
```

This is stricter than the clamping used for `quietHours` and `graceMin`. The requirement is a 400 with the value unchanged, and the check runs before `updateHousehold`, so nothing is written when it fails.

### Demo skip change

When `keepOnline` is true, after `updateHousehold` the route stores a `heartbeat` event at the new `houseNow`. Without it a 20 minute jump leaves the last heartbeat 20 minutes old, the device looks offline, and the "No answer" alert is correctly suppressed. The existing 150 minute banner button is unchanged and does not pass the flag.

## Components and Interfaces

| File | Change |
| --- | --- |
| `components/family/KnockCard.tsx` (new) | Knock button, sender name and relation (shares the `house-spirit:sender` localStorage entry with `LeaveMessage`), cooldown countdown, status line, note about emergencies. |
| `components/family/FamilyDashboard.tsx` | Render `KnockCard` in the left column after `TodayMeds`. In `DemoBanner`, add a second button "Skip 20 minutes, machine stays online" visible only when `status.knock` is `waiting` or `unanswered`. |
| `components/family/RuleSentences.tsx`, `AlertRules.tsx` | Add `knockTimeoutMin` to `Rules`, a third sentence "Alert me if a knock is not answered within [N] minutes", and include it in `rulesOf`, `same`, and the PATCH body. |
| `components/machine/Machine.tsx` | New props `knocking: boolean` and `knockHint: string`; label set gains `iAmFine`. `bigLabel` priority: listening, thinking, knocking, due, talk. Class `big-fine` while knocking. LCD line text comes from the Device (`KNOCK`). |
| `components/machine/Device.tsx` | Derive `knock` from `state.status.knock`; announcement effect; `answerKnock(via)`; voice check in `converse`; wake overlay text; demo control. |
| `lib/i18n.ts` | New keys and `saysFine`. |
| `app/globals.css` or `app/home/home.css` | `.big-fine` styling and a static (no animation) variant under `prefers-reduced-motion`. |
| `.kiro/steering/privacy.md` | Two table rows. |

### Dashboard states (`KnockCard`)

| `status.knock` | `knockNextAllowedAt` | Shown | Button |
| --- | --- | --- | --- |
| null | null | "Tap Knock to ask the spirit to check in." | enabled |
| `waiting` | in future | "Knock sent at 14:02. Waiting for a reply." (and "The machine is offline. The spirit will say it when the machine reconnects." when `!deviceOnline`) | disabled with countdown |
| `unanswered` | any | "No answer yet after {N} minutes." The alert itself shows in `StatusHero`. | per cooldown |
| `answered` | any | "Replied at 14:05, by button" or "by voice" | per cooldown |
| `expired` | any | "No reply. The knock expired after 2 hours." | per cooldown |

The countdown uses `status.now` from the server plus the time since the response arrived, so a demo clock offset does not make the button flicker. When it reaches zero the button enables without a reload (Requirement 2.5). The poll (15 seconds) also refreshes it.

### Device behaviour

State derivation in `Device`:

```ts
const knock = state?.status.knock ?? null;
const knocking = knock !== null && (knock.state === "waiting" || knock.state === "unanswered");
```

**Announcement effect.** Modelled on the dose reminder effect, with its own localStorage record `hs:knock:<code>:<knockId>` = `{ n, at }`:

- Runs when `knocking`, the phase is `idle`, and `busyRef` is false.
- Announces when `n === 0`, or when `n < 3` and at least 2 minutes passed since `at`. Updates the record, calls `say(d.knockLine(rel, name))`, then `listen()` for one turn (Requirement 3.4, 3.7).
- The first announcement happens on the next state poll after the knock, which is at most 20 seconds (Requirement 3.1: 30 seconds).
- When the answer comes, or the state changes to `answered` or `expired`, the effect stops. A new knock has a new id, so it gets a fresh record.
- `listen()` failing to get the microphone sets the existing `voiceNote` and opens the typing box today. For the knock turn the device passes a `quiet` flag so a failure is silent (Requirement 3.9). The Big_Button still answers.

**Wake.** In `wake()`, after the greeting, if the state has a pending knock, speak the knock line next. While `phase === "asleep"` and `knocking`, the wake overlay shows the knock line under `wakeHint` (Requirement 3.5, 3.6).

**Answering.**

```ts
const answerKnock = useCallback(async (via: "button" | "voice") => {
  if (busyRef.current) return;
  busyRef.current = true;
  setPhaseBoth("thinking");
  try {
    const r = await postEvent(code, { kind: "knock_answered", via });
    applyState(r.state);
    await say(t(lang).knockThanks);
  } catch {
    setOnline(false);
    await say(t(lang).offline);       // knock stays pending, button stays "I am fine"
  } finally {
    busyRef.current = false;
  }
}, [...]);
```

`onBig`: `if (phase === "listening") return listen(); if (knocking && phase !== "thinking") return answerKnock("button"); if (dueLabel ...) ...`.

**Voice.** At the top of `converse(text)`:

```ts
if (knocking && !saysHelp(text) && saysFine(lang, text)) return answerKnock("voice");
```

If `saysHelp` is true the turn falls through to chat, whose existing `help` action stores a `help` event and sends the help push (Requirement 5.4). When no knock is pending the line is skipped and the turn is an ordinary chat turn (Requirement 5.5).

**Demo control.** In the existing `demo-panel`, when `state.house.isDemo` and `knocking`, a button "Pretend I said I am fine" calls `answerKnock("voice")` (Requirement 10.2). It needs no microphone.

**Big button copy.** `bigHint` while knocking is the short form `knockHint` = `rel + " " + name` followed by the word for knocking ("Your daughter Priya is knocking"), built by `d.knockHint(rel, name)`. The LCD line shows `KNOCK` in all languages (the LCD is a 7-segment style and uses Latin letters today, for example `MSG 1`).

## i18n (`lib/i18n.ts`)

New `Dict` keys, so a missing translation is a type error and the existing parity test in `tests/i18n.test.ts` also covers them:

```ts
iAmFine: string;                 // button label
knockHint: T2;                   // (rel, name) -> short text under the button and on the wake overlay
knockLine: T2;                   // (rel, name) -> full spoken line
knockThanks: string;             // spoken after the answer is accepted
```

Draft strings. `relation[...]` already includes the possessive in en, hi, and es ("Your daughter", "आपकी बेटी", "Su hija") and is a lowercase nominative noun in pl ("córka"). Native review is needed before release, particularly for Hindi and Polish.

| Key | en | hi | es | pl |
| --- | --- | --- | --- | --- |
| `iAmFine` | I am fine | मैं ठीक हूँ | Estoy bien | Wszystko w porządku |
| `knockHint` | `{rel} {name} is knocking` | `{rel} {name} की दस्तक` | `{rel} {name} llama` | `Puka {rel} {name}` |
| `knockLine` | `{rel} {name} is knocking. Are you alright? Press the big button if you are fine.` | `{rel} {name} की दस्तक है। आप ठीक हैं ना? ठीक हैं तो बड़ा बटन दबाइए।` | `{rel} {name} está llamando a la puerta. ¿Está usted bien? Si está bien, pulse el botón grande.` | `Puka {rel} {name}. Czy wszystko w porządku? Jeśli tak, proszę nacisnąć duży przycisk.` |
| `knockThanks` | Thank you. I will tell the family. | धन्यवाद। मैं घरवालों को बता दूँगा। | Gracias. Se lo diré a la familia. | Dziękuję. Powiem rodzinie. |

The Hindi lines avoid gendered verbs for the elder ("हैं ना", "हैं तो") and the Polish lines use the neutral "Czy wszystko w porządku?" (see `lang-pl.md`). The Polish relation is lowercase on purpose; "Puka córka Ala" reads correctly because the line starts with the verb.

### `saysFine(lang, text)`

Mirrors `saysTookIt`, with a negation guard. One regex per language, matched against the transcript lowercased, plus the English list for every language. A negation regex is checked first and wins.

| Lang | Fine pattern (matches) | Negation pattern (blocks) |
| --- | --- | --- |
| en | `i('m\| am\| a?m)? (fine\|ok\|okay\|alright\|all right\|good)`, `all good`, `yes.*fine` | `not (fine\|ok\|okay\|alright\|all right\|good)`, `n't (fine\|ok\|okay\|alright\|good)`, `no\b.*fine` |
| hi | `ठीक\s*(हूँ\|हूं\|हैं)`, `theek\s*(hoon\|hun\|hai)` | `ठीक\s*नहीं`, `nahi.*theek`, `theek\s*nahi` |
| es | `estoy\s*bien`, `todo\s*bien`, `muy\s*bien`, `s[ií],?\s*estoy` | `no\s*estoy\s*bien`, `estoy\s*mal`, `no\s*me\s*encuentro\s*bien` |
| pl | `wszystko\s*(dobrze\|w\s*porz[aą]dku)`, `dobrze\s*si[eę]\s*czuj[eę]`, `jestem\s*(ca[lł]a?\|zdrow)`, `w\s*porz[aą]dku` | `nie\s*(jest\|czuj[eę]\|jestem).*(dobrze\|porz[aą]dku\|zdrow)`, `nie\s*dobrze` |

The patterns are a starting point; the unit tests pin the behaviour in the cases listed under Testing. Exact regexes are written during implementation and checked against the confirm phrases in the `lang-*.md` steering files for register.

## Error handling

| Case | Behaviour |
| --- | --- |
| Knock body is not JSON, name empty or over 40, relation unknown | 400 `{ error }`, nothing stored. Dashboard shows the message and keeps the button enabled. |
| Unknown household code | 404 `{ error: "No household with that code" }`, the same text the other routes use. |
| Knock inside the cooldown | 429 `{ error, retryAfterSec }`. Dashboard shows the countdown. |
| Per-IP flood on the knock route | 429 `{ error }`. |
| Network failure on the dashboard knock | Plain message, button stays enabled, nothing is retried silently, so a family member cannot double-knock by accident. |
| Answer posted with no pending knock (late, already answered, expired) | 200 `{ ok: true, answered: false, state }`. The device applies the state and the button reverts by itself. No push. |
| Answer post fails on the device (offline, 5xx) | Spirit says `d.offline`. Knock stays pending in the next state, button stays "I am fine", the elder can tap again. |
| `notifyKnockAnswered` throws | Caught in the events route. The answer event is already stored, so the dashboard shows the reply time. |
| VAPID keys missing or no subscription | `sendPush` returns 0. Dashboard still shows state. |
| `dispatchAlerts` throws | Already caught in `houseState`. |
| TTS server unavailable | `speak` falls back to browser speech synthesis at rate 0.9. Caption stays on screen. |
| Microphone unavailable | The listening turn is skipped quietly. The Big_Button still answers. |
| STT unavailable | `sttBrokenRef` sends the next turn to the browser recogniser, as today. |
| Device offline when the timeout passes | State stays `waiting`, no knock alert, offline alert covers it. When the device returns inside the 120 minute window, the state becomes `unanswered` and the alert is pushed once. |
| Unanswered knock older than 120 minutes | State `expired`. No prompts, no alert. |
| Existing database without `knock_timeout_min` | The `alter table ... add column if not exists` default of 15 applies on first use. |
| `knockTimeoutMin` outside 5 to 60 | 400 `{ error }`, stored value unchanged. |

Logging follows the privacy rules: route name, status, latency only. No names, bodies, endpoints.

## Privacy and tone checks

- Stored: `knock { fromName, relation }`, `knock_answered { knockId, via }`. Nothing the elder says is stored or logged. The transcript used for matching lives only in a local variable on the device.
- The family typed `fromName` on purpose, in the same way as for messages.
- The spirit line is fixed. It does not claim the family member said anything beyond "is knocking", which keeps to "never pretend a family member said something they did not".
- No scolding or fright: the line asks "Are you alright?" and offers an easy action.
- Dashboard note: "A knock is not an emergency service. Reminders do not replace a carer or medical advice."
- Elder UX: button size and spacing are unchanged. The label changes and the button gets a distinct class, so colour is not the only signal. Under reduced motion the knock cue is static. Every spoken line is also shown as the caption.

## Testing strategy

Unit tests use `node:test` and `node:assert/strict` in `tests/*.test.ts`, run with `npm test`. Pure logic takes `now` as an argument, so no clock mocking is needed. A time zone is not relevant to the knock rules, because they compare instants. One test confirms this by running the same events through two households with zones 12 hours apart and expecting the same state.

### `tests/status.test.ts` (extended) or `tests/knock.test.ts` (new)

| Area | Cases |
| --- | --- |
| Timeout boundary | Knock at T. Online. At T+14:59 state is `waiting` with no alert. At T+15:00 state is `unanswered` with one alert, key `knock_unanswered:<id>`, level `watch`, `push: true`. At T+15:01 the same alert key. |
| Tunable timeout | `knockTimeoutMin = 5`: alert at 5:00, none at 4:59. `knockTimeoutMin = 60`: none at 59:59, alert at 60:00. |
| Offline device | Last heartbeat 11 minutes before `now` and knock 20 minutes old: state `waiting`, no knock alert, offline alert present when awake. Heartbeat 10:00 old counts as online (`ONLINE_MIN` boundary), so a 20 minute old knock gives the alert. |
| Knock does not make device look online | Events contain only a recent `knock` and an old heartbeat: `deviceOnline` is false and `lastSeenAt` is the heartbeat time. |
| Answer | `knock_answered` with the knock id: state `answered`, `answeredAt` and `via` set, no alert, even when age is past 120 minutes. |
| Answer for an older knock | Answer carries the id of knock 1, newer knock 2 exists: knock 2 is `waiting`. |
| Window expiry | At T+119:59 `unanswered`. At T+120:00 `expired`, no alert. |
| Newest wins | Two knocks 6 minutes apart: status reports the newer one. |
| Mood | Unanswered knock with no other alerts gives mood `watch`. With a missed dose also present, mood `alert`. |
| Cooldown boundary | Last knock 4:59 ago: `allowed` false, `retryAfterSec` 1. Exactly 5:00: `allowed` true, `retryAfterSec` 0. No knocks: allowed. Knock stamped in the future: not allowed, `retryAfterSec` 300. |
| Cooldown independent of answers | Knock answered after 1 minute, new knock at 4 minutes: still blocked. |
| Time zone | Same events, `Asia/Kolkata` and `Pacific/Auckland` households: identical knock state and cooldown. |
| `pendingKnock` | Returns the knock for `waiting` and `unanswered`, null for `answered`, `expired`, and no knock. |
| Property loop | For 200 generated ages from 0 to 200 minutes and timeouts 5 to 60: state is monotonic in age (`waiting` then `unanswered` then `expired`) and `unanswered` appears exactly when `timeout <= age < 120`. Plain loop with a seeded generator, no new dependency. |

### `tests/i18n.test.ts` (extended)

- Every new key exists in all four languages and is non-empty; `knockLine` and `knockHint` return strings that contain the relation and the name.
- `knockLine` for each language contains no forbidden words ("data", "server", "AI", "record").
- Hindi strings contain Devanagari characters.
- `saysFine`: positive and negative phrases per language, including "yes, I am fine", "I'm not fine", "no estoy bien", "ठीक नहीं हूँ", "nie czuję się dobrze", and a help phrase check that `saysHelp` still wins in the device flow (tested on the helper combination used by the device).

### Store parity (`tests/store.test.ts`, new, memory store only)

- Default `knockTimeoutMin` is 15 after `createHousehold` with the default.
- `updateHousehold({ knockTimeoutMin: 30 })` persists.
- Events written by the knock and answer flow round-trip through `addEvent` and `listEvents`.
- `claimAlert("knock_answered:1")` returns true once, false after.

The Neon store is exercised by the deployed walkthrough, not by unit tests, since it needs a database.

### Route-level checks (called as functions with a `Request`, memory store)

| Check | Expected |
| --- | --- |
| POST knock with valid body | 200, one `knock` event, state `waiting` |
| POST knock empty name, 41-char name, bad relation, non-JSON | 400, no event |
| POST knock twice within 5 minutes (household clock) | second is 429 with `retryAfterSec`, one event |
| POST knock after a demo clock skip of 5 minutes | 200 |
| POST `knock_answered` with a pending knock | `answered: true`, one event, one `claimAlert` claim |
| POST `knock_answered` twice | second `answered: false`, no second event |
| POST `knock_answered` with nothing pending | `answered: false` |
| PATCH `knockTimeoutMin` 4, 61, 15.5, "20", null | 400 and unchanged |
| PATCH `knockTimeoutMin` 5 and 60 | 200 |
| Demo skip with `keepOnline` on a non-demo house | 403 |

### Playwright MCP walkthrough (deployed app, before submission)

1. Open `/demo`. Tap Knock on the dashboard side. The device caption shows the knock line within about 20 seconds.
2. Tap "I am fine" on the device. The dashboard shows "Replied at ...". A second knock inside 5 minutes shows the countdown and a disabled button.
3. Knock again after the cooldown, use "Skip 20 minutes, machine stays online". The dashboard shows "No answer to your knock" and mood watch.
4. Tap "Pretend I said I am fine". The alert disappears and the reply time shows.
5. Switch the dial through all four stations while a knock is pending and read each line.
6. Open the dashboard in a second tab with Web Push enabled and confirm the single push for each case, if keys are configured.

Before deploy, `npm run build` and `npm test` pass.

## Correctness Properties

These properties hold for the pure functions in `lib/status.ts` and are checked by the tests under Testing Strategy.

### Property 1: State order

For a fixed timeout T from 5 to 60 and an unanswered knock with an online device, the state is `waiting` for ages below T, `unanswered` for ages from T up to 120 minutes, and `expired` from 120 minutes.

**Validates: Requirements 7.1, 7.2, 7.7, 7.10**

### Property 2: Offline suppression

For any age, an offline device never produces `unanswered` or a knock alert.

**Validates: Requirements 7.3**

### Property 3: Answer wins

A `knock_answered` event for the newest knock gives state `answered` at any age, and no knock alert.

**Validates: Requirements 6.4, 7.6**

### Property 4: Newest knock wins

Adding a newer knock event replaces the status of any older knock.

**Validates: Requirements 7.8**

### Property 5: Cooldown

`knockCooldown` allows a knock exactly when no knock exists or at least 300 seconds have passed, and `retryAfterSec` equals the rounded-up seconds left.

**Validates: Requirements 2.1, 2.2, 2.6**

### Property 6: Presence

Adding `knock` events to any event list does not change `lastSeenAt` or `deviceOnline`.

**Validates: Requirements 9.5**

### Property 7: Time zone independence

The same events and `now` give the same knock state and cooldown for any `tz`. 

**Validates: Requirements 7.1, 7.7, 2.1**


### Property 8: Alert idempotence

Evaluating the status twice with the same inputs returns the same alert key, so `claimAlert` sends one push.

**Validates: Requirements 7.5, 11.5**


## Requirement traceability

| Requirement | Where it is covered in this design |
| --- | --- |
| 1 (send a knock) | Knock route, `KnockCard`, error table |
| 2 (rate limit) | `knockCooldown`, knock route, `KnockCard` countdown |
| 3 (announcement) | Device announcement effect, wake handling, i18n `knockLine` |
| 4 (big button) | `Machine.tsx` props, `answerKnock`, i18n labels |
| 5 (voice) | `saysFine`, `converse` check, STT fallback |
| 6 (answer and push) | Events route case, `notifyKnockAnswered` |
| 7 (no answer alert) | `knockStatus`, `computeStatus` alert, `dispatchAlerts` dedupe |
| 8 (tunable timeout) | Household column, PATCH validation, `RuleSentences` |
| 9 (privacy) | Event kinds table, `lastSeen` exclusion, privacy steering row |
| 10 (demo) | Device demo control, `keepOnline` skip, dashboard demo button |
| 11 (offline and parity) | Fixed lines, memory store, `claimAlert` dedupe, error table |
| 12 (language and tone) | i18n draft strings, privacy and tone checks |
