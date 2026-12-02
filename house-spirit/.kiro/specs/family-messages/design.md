# Design: family messages

## Overview

This document describes what was built, read from the code. A family member leaves a message from the dashboard. The device shows a red light, and on a press the spirit says who it is from and plays it. A message is one row in `messages`. It may carry text, a voice clip, or both. Voice clips are stored as `bytea` in Postgres (400 KB cap, cleared 7 days after played), so there is no blob store. The device does not have a dedicated "unplayed" endpoint. It reloads the whole household state (`GET /api/household/[code]`), which includes the latest 20 messages and an `unplayed` count.

Assumptions: the household code is the only credential (same as the rest of the product); times follow the household clock (`houseNow`, which adds the demo `clockOffsetMin`).

## Architecture

The Dashboard posts to Messages_API, which calls `lib/store.ts`. The Device reads messages through the household state route and plays them in `Device.tsx`. Pure rules (relation strings, intro lines) live in `lib/i18n.ts`; the routes hold the small validation guards.

## Data Models

Created by the `SCHEMA` array in `lib/store.ts`:

```sql
messages(
  id bigserial primary key,
  household_id text not null references households(id) on delete cascade,
  from_name text not null,
  relation text not null default 'family',
  text text not null default '',
  audio bytea,
  audio_mime text,
  duration_sec int not null default 0,
  created_at timestamptz not null default now(),
  played_at timestamptz
)
create index messages_house on messages(household_id, created_at desc)
```

There is no `kind` column. A message with `audio` has `hasAudio = true`; one with empty `audio` is text. The public type is `FamilyMessage` in `lib/types.ts` (`id`, `fromName`, `relation`, `text`, `hasAudio`, `audioMime`, `durationSec`, `createdAt`, `playedAt`). Audio bytes never appear in this type. `Relation` has eight values: daughter, son, granddaughter, grandson, niece, nephew, friend, family.

`MemoryStore` keeps the same shape with `audio` as a `Buffer` in a `Map` per household. Both stores share the `Store` interface: `addMessage`, `listMessages(id, limit)`, `getMessageAudio`, `markMessagePlayed` (returns true only the first time). Demo households (`lib/demo.ts`) seed one played text message from the son and one unplayed from the granddaughter, with `createdAt` and `playedAt` backdated from the household clock.

## API

```
GET  /api/household/[code]/messages                   -> { messages: FamilyMessage[] }  (latest 30, no audio bytes)
POST /api/household/[code]/messages                   JSON { fromName, relation, text }  -> 201 { message }
POST /api/household/[code]/messages                   multipart { fromName, relation, text, durationSec, audio } -> 201 { message }
POST /api/household/[code]/messages/[id]/played       -> { ok, changed }  (writes message_played { messageId } only when changed)
GET  /api/household/[code]/messages/[id]/audio        -> bytes, stored mime, Cache-Control: private, max-age=3600
GET  /api/household/[code]                            -> HouseState including messages (latest 20) and unplayed
```

Validation lives in the route with `str` and `int` from `lib/http.ts`: `fromName` cut to 40, `text` cut to 500, unknown relation becomes `family`, `durationSec` clamped to 0 to 60, 400 KB audio cap (409,600 bytes, 413), mime allow-list (`webm`, `ogg`, `mp4`, `mpeg`, `aac`, `x-m4a`, `wav`; 415), empty message returns 400, 20 posts per hour per IP returns 429 (`lib/ratelimit.ts`, in memory per instance). The messages route does not use the AI daily cap, because it calls no model. `createdAt` and the played time come from `houseNow(house)`, so the demo clock offset applies.

## Components and Interfaces

| File | Role |
| --- | --- |
| `components/family/LeaveMessage.tsx` | One form: relation select, name (localStorage key `house-spirit:sender`), 500-character text with counter, recorder, send. Hint shows the spoken relation for non-English stations. Message list below with played status. |
| `components/family/VoiceRecorder.tsx` | MediaRecorder at 48 kbps; mime chosen from `isTypeSupported` (webm/opus, mp4, webm, ogg); 30 s countdown with auto stop; rejects clips under 0.6 s or over 400 KB; preview, record again, remove; notes for unsupported and denied. |
| `components/family/StatusHero.tsx` | Passes `unplayed` to `HouseDiorama` and states in a sentence whether the red light is on. |
| `components/diorama/*` | The papercraft diorama on the dashboard. `scene.ts` pulses the LED at 0.8 Hz when a message waits, but only in `full`; `calm` holds it steady. In `off` or reduced motion the scene falls back to a static print. |
| `components/machine/Machine.tsx` | Message button with `.led`, count badge, and the LCD line from `Device.tsx` ("MSG n" or the station frequency). |
| `components/machine/Device.tsx` | State polling (`POLL_MS` 20 s, visible only), `playMessages` queue, wake greeting that appends `messagesWaiting(n)`. |
| `lib/client/voice.ts` | `speak` (server TTS with browser fallback) and `playUrl` for clips. |
| `lib/i18n.ts` | `relation`, `messageIntro`, `messageIntroNoName`, `messagesWaiting`, `noMessages`, `messagesDone`, `messages` in en, hi, es, pl. |

### Haunt tiers

The tier lives on `html[data-haunt]` (`full`, `calm`, `off`). An inline script in `app/layout.tsx` sets it before first paint: the stored choice, else `off` for reduced motion, more contrast or a low-power device (4 cores or fewer), else `full`. In `app/home/home.css`, `.msg-btn.has .led` blinks with the `led` keyframes (1.1 s, two steps) in `full`; in `calm` and `off` the animation is removed and the LED stays lit, so the state still shows. The dashboard list uses plain `.msg-played` and `.msg-waiting` text, with the `.led` dot animation removed in `calm` and `off` (`family.css`).

## Sequence: voice message

```
Dashboard                 Messages_API           Postgres        Device                   Elder
 | record up to 30 s         |                      |              |                        |
 | POST multipart ---------->| 400 KB + mime check  |              |                        |
 |                           | insert (house clock) |              |                        |
 |<------- 201 { message } --|                      |              |                        |
 |                           |<---- GET household state, every 20 s while visible          |
 |                           | messages + unplayed ------------------>| LED lit, "MSG 1"   |
 |                           |                      |              |<------ press light ----|
 |                           |                      |              | spirit says intro      |
 |                           |<---- GET audio ----------------------| plays clip, reels spin |
 |                           |<---- POST /played -------------------| after the clip ends    |
 |                           | played_at, message_played { messageId }                       |
```

## Error Handling

| Case | Behaviour |
| --- | --- |
| No MediaRecorder on the family device | Recorder shows a note; the text box still works. |
| Microphone denied | Note naming the blocked microphone; text box still works. |
| Clip too short or over 400 KB on the client | Discarded with a message. |
| Upload over 409,600 bytes or wrong mime | 413 or 415 with a plain message shown under the send button. |
| Server TTS fails or is rate limited for a text message | `speak` falls back to browser speechSynthesis at rate 0.88; the caption shows the text regardless. |
| Audio fetch fails on the device | Built behaviour: `playUrl` resolves false, but the message is still marked played. Open defect (task 13). |
| Message audio cleared by the cron after 7 days | The dashboard player cannot load the clip; the row and text remain. |
| Pressing the light while messages play | `stopGenRef` is incremented, speech stops, the current and later messages stay unplayed. |
| Pressing the light with nothing unplayed | The spirit says `noMessages`. |
| Chat action `play_messages` (also the offline fallback for "messages" phrases) | Runs the same queue. |

## Known limits

- No unprompted announcement of a new message (the greeting is the only mention). Task 12.
- No push receipt when a message is played. Task 14.
- Unplayed messages are never deleted; the memory store does no retention. Task 15.
- Audio is cacheable for one hour. Task 11.
- Dashboard "recent messages" shows 20, not "last 7 days".

## Correctness Properties

Only what code and tests back is stated as tested.

### Property 1: Relation coverage

**Validates: Requirements 4.2, 3.6**

Status: tested, `tests/i18n.test.ts`. For each of the four languages, `DICTS[lang].relation` has exactly the eight relation keys, all non-empty. Message intro and waiting functions return non-empty text that contains their arguments (same file).

### Property 2: Played once

**Validates: Requirements 4.7**

Status: built, untested. `markMessagePlayed` returns true only when `played_at` was null, and the played route writes `message_played` only when it returns true, so repeating the call adds no second event.

### Property 3: No audio in lists

**Validates: Requirements 6.7**

Status: built, untested. `listMessages` selects `audio is not null as has_audio`, never the bytes; the in-memory store strips `audio` before returning.

### Property 4: Household isolation

**Validates: Requirements 6.4**

Status: built, untested. Audio and played calls take the household id from the code and filter by it.

### Property 5: Event privacy

**Validates: Requirements 4.6**

Status: built, untested. the `message_played` event data is `{ messageId }` only.


## Testing Strategy

Existing: `tests/i18n.test.ts` for relation maps and string functions. There are no tests for the routes, store message methods, recorder or retention. The open tasks 10, 19 and 20 cover them: route tests on the memory store with `tests/route-hooks.mjs`, a retention test with a fixed `now`, and a Playwright MCP walk on a demo household.

## Changes from the first draft

- Data model: no `kind` column and no `uuid` ids; ids are `bigserial` and household ids are 8-character text codes. Added `duration_sec`. A message can hold both text and audio.
- Relations: eight values from `lib/types.ts`; carer and neighbour from the draft do not exist.
- API: no PATCH and no `{ unplayed, recent }` shape. Played is `POST /messages/[id]/played`; the device reads messages from the household state. Field is `fromName`, not `from`.
- Limits: text 500 characters not 280; no URL rejection; name optional; 48 kbps not 64; mime allow-list is wider than the draft's three.
- Device: polls every 20 s while visible, not every 60 s plus heartbeat; LCD says "MSG n"; no unprompted announcement; no replay of the last played message.
- Dashboard: one form instead of Record and Type tabs; list shows the latest 20, not 7 days; added in-page audio player and diorama LED.
- Added the haunt tiers (`full`, `calm`, `off`), the demo clock offset, and the diorama LED, which the draft did not mention.
- Dropped the claims that retention deletes unplayed rows, that the audio route is `no-store`, and that a push receipt is sent, because the code does none of them. They stay as open tasks.
- Correctness properties reduced to those backed by code, and the single tested one marked.
