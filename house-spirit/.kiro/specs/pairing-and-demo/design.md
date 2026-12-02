# Design: pairing and demo

## Overview

A household is identified by its code; there are no user accounts. `/setup` and `/demo` both call one store function, `createHousehold`, and `/demo` then runs a seeder that writes backdated events relative to now. Code helpers live in `lib/codes.ts` and are pure. QR codes are rendered server-side as SVG with the `qrcode` package.

## Data model

```sql
households(id uuid pk, code text unique, elder_name text, family_name text, spirit_name text,
           lang text, tz text, quiet_hours int default 4, wake_hour int default 8,
           sleep_hour int default 21, grace_min int default 60, is_demo bool default false,
           last_seen timestamptz, created_at timestamptz default now())
```

All child tables (`meds`, `events`, `messages`, `push_subs`, `alerts_sent`) reference `households(id) on delete cascade`, so deleting a demo household removes everything.

## Codes (`lib/codes.ts`)

```ts
export const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // 31 chars, no 0 O 1 I L
generateCode(rand = crypto.getRandomValues): string   // 8 chars, rejection sampling to avoid modulo bias
normalizeCode(input: string): string | null           // uppercase, strip dash and spaces, validate
formatCode(code: string): string                      // "ABCD-EFGH"
```

31^8 is about 8.5 * 10^11 codes; with a 30 per minute per IP lookup limit, guessing a live code is impractical for a hackathon threat model.

## API

```
POST /api/household            { elderName, familyName, lang, tz, demo?: boolean }
  201 { code, display, deviceUrl, familyUrl, qrSvg }
GET  /api/household/[code]      -> state for dashboard and device (404 if unknown)
PATCH /api/household/[code]     { lang?, quietHours?, wakeHour?, sleepHour?, graceMin?, tz? }
```

`demo: true` is only honoured from the `/demo` page's server action, which also applies the per-IP demo rate limit.

## Pages

| Page | Notes |
| --- | --- |
| `/setup` | Form, then a result card with `ShareCard` (code, links, QR) and an inline `MedEditor`. Not-a-medical-device note. |
| `/pair` | Keypad of 31 keys in a grid, 8 display boxes, delete key, auto-submit at 8. On success store `hs.code` in localStorage. |
| `/demo` | Server component creates and seeds a demo household on each request, then renders two iframes (`/home/<code>?demo=1`, `/family/<code>`) side by side, or tabs under 900 px. Links to open each in a new tab. |
| `/` | If localStorage has `hs.code` (client check), redirect to `/home/<code>`; else landing with "Try the demo" and "Set up for your family". |

## Demo seeder (`lib/demo.ts`)

Inputs: household, `now`, `tz`. Let `h` = current local hour.

1. Medicines: "Blood pressure tablet, 1 tablet" and "Vitamin D, 1 capsule".
   - Default times `08:00` and `14:00`.
   - If `h < 15` (14:00 slot not yet missed), shift: morning slot = now minus 5 h (rounded to 15 min, at least 00:15 local) and afternoon slot = now minus 2 h, so one is taken and one is missed. If that would cross midnight, use slots at now minus 3 h and now minus 90 min.
2. `dose_taken` for the morning slot at slot plus 7 minutes, `via: "button"`.
3. No confirmation for the afternoon slot, so `slotsForDay` marks it missed.
4. Voice counts: for each minute from `max(wake, now - 10 h)` to `now - 20 min`, with probability 0.25 post a `voice` event with 5 to 40 seconds; leave the last 20 minutes quiet so the bars look real but status is not quiet.
5. Heartbeat at now minus 1 minute and `last_seen = now` so the device shows online.
6. One unplayed text message from "Priya", relation "granddaughter": "Hello Nani, I will call you on Sunday. Love you."
7. Pre-insert nothing in `alerts_sent`, so opening the dashboard produces the missed-dose alert state.

Seeding uses one batched insert.

## Sequence: demo

```
Visitor      /demo (server)        store            demo.ts          /home iframe     /family iframe
  | GET ------->| rate limit IP      |                 |                 |                  |
  |             | createHousehold -->| insert          |                 |                  |
  |             | seed(now, tz) ------------------------>| batch insert   |                  |
  |<-- HTML with two iframes --------|                 |                 |                  |
  |                                                   |  GET state      |  GET state       |
  |                                                   |                 | LED blinks       | status: alert (dose missed)
```

## Error handling

| Case | Behaviour |
| --- | --- |
| Code collision | Retry up to 5 times, then 500 with a plain message. |
| Demo rate limit hit | Reuse the visitor's most recent demo code from a cookie if present; else a friendly "Too many demos, try again in a few minutes". |
| No `DATABASE_URL` | Memory store; demo still works within one instance. Note in README that the device and dashboard must hit the same instance (true for `next dev`). |
| QR generation fails | Show links only. |
| Timezone invalid | Fall back to `UTC` and show it. |

## Testing

- `tests/codes.test.ts`: alphabet excludes 0 O 1 I L; generated codes match `/^[A-HJ-KMNP-Z2-9]{8}$/`; normalise accepts "abcd-efgh" and " ABCD EFGH "; rejects "ABCD-EFG0" and 7 chars; format round trip.
- `tests/demo.test.ts`: for `now` at 07:00, 11:00, 16:00, 23:30 local, the seeded state has exactly one taken slot, one missed slot, voice in the last 10 hours, one unplayed message, and status alert.
- Playwright MCP walk on the deployed app: `/demo` loads both sides, the dashboard shows "missed", the device light blinks; `/pair` with a known code opens the device.
