# Design: family messages

## Overview

Messages are rows in `messages`. Text messages are spoken by the spirit through TTS. Voice messages are stored as `bytea` in Postgres (small, 400 KB cap, short-lived) so we do not need a blob store. The device polls a lightweight endpoint for the unplayed list, blinks the light, and plays on tap. Playback marks the row played and writes a `message_played` event that carries only the id.

## Data model

```sql
messages(
  id uuid pk,
  household_id uuid fk,
  from_name text not null,
  relation text not null,          -- 'daughter' | 'son' | 'granddaughter' | 'grandson' | 'friend' | 'carer' | 'neighbour' | 'family'
  kind text not null check (kind in ('text','voice')),
  text text,                       -- for kind = 'text'
  audio bytea,                     -- for kind = 'voice', <= 400 KB
  audio_mime text,                 -- audio/webm | audio/ogg | audio/mp4
  created_at timestamptz default now(),
  played_at timestamptz
)
create index on messages (household_id, played_at, created_at);
```

Relations are stored as keys and spoken through `lib/i18n.ts` (`relation.daughter` in each language).

The in-memory store keeps audio as a `Uint8Array`.

## API

```
GET   /api/household/[code]/messages            -> { unplayed: MessageMeta[], recent: MessageMeta[] }   (no audio bytes)
POST  /api/household/[code]/messages            JSON { from, relation, text }                 -> 201 { id }
POST  /api/household/[code]/messages            multipart { from, relation, audio }           -> 201 { id }
PATCH /api/household/[code]/messages            { id, played: true }                          -> 200
GET   /api/household/[code]/messages/[id]/audio -> audio bytes with stored mime, Cache-Control: private, no-store
```

`MessageMeta = { id, from, relation, kind, text?, createdAt, playedAt }`. `text` is returned only to the device and dashboard of the same household.

Upload limits are checked from `Content-Length` before reading and again on the buffer: 400 KB max, else 413.

## Components

| Component | Role |
| --- | --- |
| `MessageComposer.tsx` (dashboard) | Tabs "Record" and "Type". Sender name (remembered in localStorage) and relation select. Record shows a 30 s countdown, playback, discard, send. MediaRecorder with `audioBitsPerSecond: 64000`, mime chosen from `isTypeSupported` (webm/opus, then mp4/aac). |
| Message list (dashboard) | Last 7 days with "Waiting on the machine" or "Played at 14:32". |
| `MessageLight.tsx` (device) | Red light with "MESSAGE" label; blinks or glows steadily under reduced motion; tap target at least 96 px. |
| AnsweringMachine message queue | On tap: for each unplayed, speak intro, play audio or TTS text, PATCH played. |

## Sequence: voice message

```
Family dashboard          /messages API          Postgres          Device                 Elder
  | record 22 s             |                      |                 |                      |
  | POST multipart -------->| size/mime check      |                 |                      |
  |                         | insert bytea ------->|                 |                      |
  |<-------- 201 {id} ------|                      |                 |                      |
  |                         |<----- GET (poll 60 s) -----------------|                      |
  |                         | unplayed meta ------------------------>| light blinks         |
  |                         |                      |                 | spirit: "Your daughter left you a message"
  |                         |                      |                 |<-------- tap light --|
  |                         |<----- GET audio -----------------------|                      |
  |                         | bytes --------------------------------->| play, reels spin --->|
  |                         |<----- PATCH played --------------------|                      |
  |                         | set played_at, event message_played, push "played" receipt   |
```

## Error handling

| Case | Behaviour |
| --- | --- |
| Family browser has no MediaRecorder | Hide Record tab; Type still works. |
| Mic denied on dashboard | Plain note and switch to Type. |
| Upload too large | 413 with "Please keep it under 30 seconds". |
| Audio fetch fails on device | Spirit says it will try later; message stays unplayed. |
| TTS fails for a text message | speechSynthesis fallback; text shown on screen regardless. |
| Message deleted by cron while queued | Skip silently, continue the queue. |

## Testing

- Unit: relation keys exist in all 4 languages in `lib/i18n.ts`; message validation (name, relation, text length, URL rejection).
- Route: oversize upload returns 413 without storing; wrong mime returns 415; GET list never includes audio bytes.
- Retention: cron deletes audio 7 days after `played_at` and unplayed rows after 30 days (memory store test with a fixed `now`).
- Playwright MCP walk: on a demo household, type a message on the dashboard, see the device light blink, tap it, then see "Played at" on the dashboard.
