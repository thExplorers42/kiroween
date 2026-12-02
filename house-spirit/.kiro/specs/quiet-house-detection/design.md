# Design: quiet house detection

## Overview

Three layers:

1. **Device** (`lib/vad.ts`): turns microphone energy into one number per minute. No audio leaves the browser.
2. **Pure logic** (`lib/status.ts`): turns events plus household settings plus `now` into a status, reasons, and alert candidates.
3. **Delivery** (`lib/alerts.ts`): dedupes candidates against `alerts_sent` and sends Web Push.

Vercel Hobby only runs crons daily, so evaluation is opportunistic: it runs whenever the device or the dashboard talks to the server, plus once a day.

## Data model

```sql
households(..., tz text, quiet_hours int default 4, wake_hour int default 8,
           sleep_hour int default 21, grace_min int default 60, last_seen timestamptz)
events(id, household_id, kind, at, data)
  -- 'voice'      { seconds: 1..60 }
  -- 'heartbeat'  { mic: boolean }
  -- 'alert'      { key, type: "quiet" | "missed" }
push_subs(endpoint text pk, household_id uuid fk, sub jsonb)
alerts_sent(household_id uuid, key text, at timestamptz, primary key (household_id, key))
```

`last_seen` is an addition to the base table so heartbeats can be throttled to one stored event per 10 minutes.

## VAD (`lib/vad.ts`)

- `getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })` into an `AnalyserNode` (fftSize 1024).
- Every 100 ms: sum magnitude in the 300 to 3400 Hz bins. Track a noise floor as a slow moving minimum. Voiced frame if energy > floor * 2.5 and above an absolute minimum.
- A second is voiced if at least 3 of its 10 frames are voiced.
- At each minute boundary, if the count > 0, call `onMinute(seconds)`. The device posts it.
- `pause()` and `resume()` around spirit speech and message playback.
- Never calls `MediaRecorder`, never copies buffers anywhere but a reused `Uint8Array`.

## Pure logic (`lib/status.ts`)

```ts
interface Settings { tz: string; quietHours: number; wakeHour: number; sleepHour: number; graceMin: number }
isOnline(lastSeen: Date | null, now: Date): boolean                 // < 10 min
lastVoiceAt(events: Event[]): Date | null
wakingMinutesSince(from: Date, now: Date, s: Settings): number      // counts only waking minutes
quietCheck(events, lastSeen, micOn, now, s): { tooQuiet: boolean; windowStart?: Date }
voiceByHour(events, now, tz): number[24]
houseStatus(input, now): { status: "calm" | "watch" | "alert"; reasons: string[]; candidates: AlertCandidate[] }
ruleSentences(s: Settings): { quiet: string; dose: string }
```

Quiet rule detail: `tooQuiet = online && micOn && inWakingHours(now) && wakingMinutesSince(max(lastVoiceAt, startOfToday's wake), now) >= quietHours * 60`. Using today's wake time as a floor means silence overnight never counts.

## Components

| Component | Role |
| --- | --- |
| `StatusBadge.tsx` | Word plus icon plus colour, with reasons below. |
| `ActivityBars.tsx` | 24 bars, waking hours shaded, current hour marked. |
| `RuleSentences.tsx` | Sentences with inline number inputs; saves via PATCH household. |
| `PushToggle.tsx` | Registers `sw.js`, subscribes, POSTs to `/api/household/[code]/push`. |
| `public/sw.js` | `push` shows a notification; `notificationclick` opens `/family/[code]`. |
| `/api/household/[code]` GET | Loads state, runs `houseStatus`, runs `alerts.evaluate`. |
| `/api/household/[code]/events` POST | Inserts events, throttles heartbeats, runs `alerts.evaluate`. |
| `/api/cron/check` GET | Auth check; evaluate every non-demo household; delete old demo households, old events, played voice clips. |

## Sequence: quiet alert

```
Device(vad)      /events            status.ts        alerts.ts         push service   Family phone
  | heartbeat --->| update last_seen  |                 |                  |              |
  |               | houseStatus ----->| tooQuiet=true   |                  |              |
  |               |<-- candidates ----|                 |                  |              |
  |               | evaluate ------------------------->| key new? insert  |              |
  |               |                                    | sendNotification >| ----------->| "The house has been quiet for 4 hours"
```

## Error handling

| Case | Behaviour |
| --- | --- |
| No VAPID keys configured | Push toggle hidden; dashboard shows status only. |
| Push send fails 404/410 | Delete subscription. Other failures logged by status code only. |
| Two evaluations race | `insert ... on conflict do nothing` on `alerts_sent`; send only if a row was inserted. |
| Mic denied | Quiet rule disabled; reason "Voice detection is off on the device". |
| Device offline | Quiet rule disabled; status watch with reason "Device offline since 14:05". |

## Testing (`tests/status.test.ts`)

- `isOnline` at 9:59 and 10:00 minutes.
- Quiet: 4 h silence inside waking hours alerts; silence from 22:00 to 09:00 does not alert at 9:00; alerts at 12:00 if no voice since wake at 8:00.
- Quiet suppressed when offline or mic off.
- Status precedence: missed beats quiet beats watch beats calm; reasons list matches.
- `voiceByHour` buckets by local hour across a timezone offset.
- `ruleSentences` output for defaults.
