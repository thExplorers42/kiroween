# Design Document

## Overview

This design describes what was built for the spirit voice companion, read from the code on the day of reconciliation. It replaces the first draft, which was written before any code existed.

The device page `/home/[code]` is a client-heavy React tree. `components/machine/Device.tsx` owns all behaviour and renders `components/machine/Machine.tsx`, which is purely presentational. The device runs a small state machine: `asleep -> idle -> listening -> thinking -> speaking -> idle`. The Big_Button's meaning comes from state, in this order: `listening` label, `thinking` label, `I am fine` (a knock is pending), `I took it` (a dose is due), `Talk`. Server routes wrap Azure models and degrade to deterministic answers. Spirit personas live in `lib/spirits.ts`, strings in `lib/i18n.ts`. Nothing the elder says is stored.

Assumptions made while reconciling:

- Where code and the steering files disagree (for example `chat` versus `chat_turn`, 15 s versus 12 s timeouts), this document describes the code and the requirements carry a `Known gap`.
- Behaviour that belongs to other specs (dose confirmation rules, message storage, knock timing, quiet-house alerts) is described only where this feature touches it.

## Architecture

```
Elder -> /home/[code] (Device.tsx) -> Machine.tsx (dial, reels, LCD, caption, buttons)
            |            |
            |            +-- lib/client/voice.ts   speak, Recorder, browserRecognition, VoiceActivity
            +-- fetch --> /api/household/[code]            GET state, PATCH lang
                          /api/household/[code]/events     voice, heartbeat, wake, dose_taken, knock_answered, help, chat
                          /api/stt  /api/chat  /api/tts    Azure wrappers in lib/ai.ts
                          /api/household/[code]/messages/[id]/audio|played
```

## Components and Interfaces

| Component | File | Role |
| --- | --- | --- |
| Device page | `app/home/[code]/page.tsx` | Server component. Normalises the code and renders `Device` with `embedded` from `?embed=1`. It does not load data; the client fetches state. |
| Device | `components/machine/Device.tsx` | Client. Polls `GET /api/household/[code]` every 20 s, posts a heartbeat every 120 s, keeps the household clock offset, runs reminders, knock announcements, message playback, the chat turn, the dial, and the room listener. |
| Machine | `components/machine/Machine.tsx` | Presentational. Dial (four `role="radio"` station buttons and a needle at `12.5 + index * 25` percent), tape window with two SVG reels and spirit eyes, LCD, Caption (`aria-live="polite"`), message button, Big_Button, side button (Talk when a dose is due, Stop while speaking). Exports `Phase`. |
| SpiritCut | `components/paper/SpiritCut.tsx` | The spirit portrait, one paper-cutting tradition per language. Shown in the brand corner and on the wake overlay. Cuts live in `components/paper/cuts/*`. |
| HauntToggle | `components/HauntToggle.tsx` | Three-way control for the effects tier. `variant="device"` uses the `motion*` strings in `lib/i18n.ts` ("Movement"). |
| Voice client | `lib/client/voice.ts` | `unlockAudio()`, `speak(text, lang, {allowServer})`, `stopSpeaking()`, `playUrl()`, `getMic()`, `Recorder`, `browserRecognition(lang)`, `hasBrowserRecognition()`, `VoiceActivity`. |
| Spirits | `lib/spirits.ts` | `SPIRITS[lang]`: `station`, `frequency`, `name`, `lore`, `bcp47`, `ttsVoice`, `ttsInstructions`, `persona`. `spiritFor(lang)`. |
| Strings | `lib/i18n.ts` | `DICTS`, `t(lang)`, `saysTookIt`, `saysFine`, `saysHelp`. |
| AI server | `lib/ai.ts` | `chat()`, `tts()`, `stt()`, `aiConfigured()`, daily cap check through `store().bumpAiUsage`. |
| Rate limit | `lib/ratelimit.ts` | `rateLimit(key, max, windowMs)` sliding window per key, `clientIp(req)`. In memory, per serverless instance. |
| Dose lines | `lib/doses.ts`, `lib/lines.ts` | `confirmDoses(house, via)` and `doseLine(lang, result)`. Shared with medicine-reminders. |
| Demo clock | `lib/house.ts`, `app/api/household/[code]/demo-skip/route.ts` | `houseNow(house)` adds `clockOffsetMin` minutes to the real clock. |

There is no `AnsweringMachine`, `TuningDial`, `BigButton`, `Reels`, `Lcd`, `MessageLight` or `DemoControls` file. Those names in the first draft are folded into `Machine.tsx` and `Device.tsx`.

### Spirit table

| lang | name | station | frequency | bcp47 | TTS voice | register |
| --- | --- | --- | --- | --- | --- | --- |
| en | Hob | English | 88.1 | en-GB | fable | plain English, first name |
| hi | रखवाला (Rakhwala) | हिन्दी | 92.7 | hi-IN | sage | "आप", simple Hindustani, not a deity |
| es | Duende | Español | 97.3 | es-ES | ballad | "usted" |
| pl | Domowik | Polski | 101.5 | pl-PL | onyx | polite, gender-neutral where possible |

## Data Models

The schema is created on first use by the `SCHEMA` array in `lib/store.ts`, and mirrored by the memory store when `DATABASE_URL` is missing.

- `households`: `id` (text, 8 characters, family code), `elder_name`, `family_name`, `spirit_name`, `lang`, `tz`, `quiet_hours` (default 4), `wake_hour` (8), `sleep_hour` (21), `grace_min` (60), `clock_offset_min` (0), `is_demo`, `created_at`, plus added columns `knock_timeout_min` (15), `phone`, `family_relation` (`family`), `device_code` (unique index `households_device_code`).
- `events(id, household_id, kind, at, data jsonb)`, index `events_house_at`. This feature writes `wake`, `heartbeat`, `voice` (`{ seconds, simulated }`), `chat` (`{ seconds, turns: 1, source }`), `help` (`{ via }`), and, through shared paths, `dose_taken` and `knock_answered`.
- `ai_usage(day date primary key, count int)`: one row per day. Every Azure call (chat, speech, transcription) increments it once through `bumpAiUsage(cap)`; the call is allowed when the new count is at most `cap`.
- Reads only: `meds`, `messages` (for the unplayed count and playback), `push_subs` and `alerts_sent` (for `help` alerts).
- The household is changed by this feature in one place: `PATCH` with `lang` also sets `spirit_name` to `spiritFor(lang).name`.

Types are in `lib/types.ts` (`Lang`, `Household`, `EventKind`, `HouseStatus`, `KnockStatus`). `EventKind` includes `chat`, not `chat_turn`.

## API contracts

```
POST /api/stt     multipart: audio (webm, ogg, mp4/m4a or wav; <= 1,500,000 bytes), lang
  200 { text }
  400 no audio | 413 clip too long | 429 over 20 per minute per IP | 503 transcription unavailable
  Azure: <resource>.openai.azure.com/openai/deployments/gpt-4o-transcribe-diarize, 15 s abort

POST /api/chat    { code, lang, text (<= 600 chars), history: [{ role, content }] (server keeps the last 6) }
  200 { reply, action: "dose_taken" | "help" | "play_messages" | null, source: "ai" | "offline", confirmed: string[] }
  400 empty text | 404 unknown code | 429 over 20 per minute per IP
  Azure: gpt-5-mini via <AZURE_FOUNDRY_OPENAI_V1>chat/completions, reasoning_effort minimal,
         response_format json_object, max_completion_tokens 400, 15 s abort

POST /api/tts     { lang, text (<= 600 chars) }
  200 audio/mpeg (Cache-Control: no-store) | 204 use the browser voice | 400 no text
  Azure: gpt-4o-mini-tts, per-spirit voice and instructions, speed 0.92, 15 s abort

PATCH /api/household/[code]   { lang }  -> 200 state; device code may send only lang (403 otherwise)
POST  /api/household/[code]/events   { kind: voice | heartbeat | wake | chat | help | dose_taken | knock_answered, ... }
```

Rate limits (`rateLimit`): chat 20 per 60 s, stt 20 per 60 s, tts 30 per 60 s, events 180 per 60 s, `GET` state 240 per 60 s, `PATCH` 60 per 60 s, all per IP and per route prefix.

### Fallbacks and caps in order

| Route | Order of checks | Fallback the elder gets |
| --- | --- | --- |
| `/api/chat` | per-IP limit (429 on failure) -> household lookup -> help words (answered without the model) -> key present -> Daily_Cap -> model | `offlineChat`: help, took-it, message words, else a canned `fallback` line picked by a hash of the words |
| `/api/tts` | per-IP limit (204 on failure) -> key present -> Daily_Cap -> model | 204, then the browser voice |
| `/api/stt` | per-IP limit (429 on failure) -> key present -> Daily_Cap -> model | 503, then browser recognition on later turns, or the typing box |

The draft promised HTTP 200 with `fallback: true` everywhere. The built routes use 204 (speech out), 503 (speech in) and `source: "offline"` (chat), and the chat route's 429 is a gap against that promise (requirement 7.4).

## Chat prompt

`chat()` in `lib/ai.ts` assembles the system prompt from `spirit.persona`, then shared rules, then context:

- Rules: reply only in the station language; at most two short sentences under 35 words; not a doctor, no dosages or diagnoses, suggest family or doctor; `dose_taken` when the person says they took medicine; `help` for a fall, pain or a request for help; `play_messages` when asked to hear messages; never frightening.
- Context: elder name, family name, local `HH:MM`, due medicine names, next medicine with time, count of waiting messages.
- Output: JSON `{ "reply": string, "action": null | "dose_taken" | "help" | "play_messages" }`.
- After parsing: dashes in `reply` become commas, `reply` is cut to 400 characters, an unknown `action` becomes `null`, and a took-it keyword with a due medicine backs up a missing `dose_taken`. An empty reply with no action goes to `offlineChat`.

The route then acts on the action. For `dose_taken` it calls `confirmDoses(house, "voice")` and replaces the reply with `doseLine(...)`, so the spoken words always match what was recorded (with no slot to confirm, nothing is written and the line says nothing is due). For `help` it writes a `help` event and dispatches the `help` alerts. `play_messages` is handled on the device.

## Sequence: one turn

```
Elder      Device (Device.tsx)             /api/stt    /api/chat    /api/tts
  | tap Big |                                  |            |            |
  |-------->| Recorder.start (12 s cap)       |            |            |
  | tap Big |                                  |            |            |
  |-------->| Recorder.stop; blob >= 1200 B    |            |            |
  |         |-- multipart audio, lang -------->|            |            |
  |         |<-- { text } or 503 --------------|            |            |
  |         |-- { code, lang, text, history } ----------->    |            |
  |         |<-- { reply, action, source } ----------------|  |            |
  |         |   dose_taken: record, replace reply            |            |
  |         |-- { text: reply, lang } ----------------------------------->|
  |<- voice-|<-- audio (200) or 204 -> speechSynthesis rate 0.88 ----------|
  |         | Caption shows the line; reels turn while Phase is speaking
```

If the server returned 503 once, `sttBrokenRef` is set and later turns use `browserRecognition` (stops after 9 s). When the device has no `MediaRecorder` or no microphone, the typing box opens instead and its text enters the same `converse()` path.

## State machine

| Phase | Enter | Exit |
| --- | --- | --- |
| asleep | page load | tap on the wake button |
| idle | after wake, after any speech | Big_Button tap, message button tap, dose or knock announcement, station change |
| listening | Big_Button or side button tap | second tap, 12 s cap |
| thinking | clip sent, or a confirm or knock request in flight | reply or fallback |
| speaking | `say()` starts | speech ends, Stop button |

The Big_Button handler picks in order: `listening` -> stop and send; knock pending -> `answerKnock("button")`; dose due -> `tookIt("button")`; else start listening. While `thinking` the Big_Button is disabled.

Wake does five things at once: unlock audio, post `wake`, start the room listener (`VoiceActivity`), speak the greeting (plus the waiting-message line), and, if a knock is pending, speak the knock line and open a quiet listening turn.

## Room listener

`VoiceActivity` (in `lib/client/voice.ts`, not `lib/vad.ts`) samples a band-pass-filtered analyser every 100 ms, keeps a moving noise floor, counts frames above `max(0.006, floor * 3)`, and every 60 s posts `{ kind: "voice", seconds }` (at most 60). It is muted while the Phase is `speaking` or `listening`. No audio leaves the device. The heartbeat is every 120 s.

## Demo clock offset

`houseNow(house)` returns `Date.now() + clockOffsetMin * 60000`. The device and the routes use it for the clock, the greeting hour, dose slots and event timestamps. `POST /api/household/[code]/demo-skip` (family code only, demo households only) adds 10 to 300 minutes (default 150), limited so the demo stays before 22:30 local time, and records a simulated heartbeat when the machine was seen in the last 15 minutes so the device does not look unplugged. The device reads `status.now` from each state response and keeps `offsetRef = server now - Date.now()` for its LCD.

## Effects tiers (haunt tiers)

The tier lives in `html[data-haunt]` with the values `full`, `calm`, `off`.

- Source: the inline `HAUNT_SCRIPT` in `app/layout.tsx` runs before first paint. It uses `localStorage["hs:haunt"]` when valid; otherwise `off` for `prefers-reduced-motion: reduce`, `prefers-contrast: more` or `hardwareConcurrency <= 4`; otherwise `full`.
- `full`: reels turn (2.4 s while speaking, 4 s reversed while listening, 6 s while thinking), spirit eyes blink, the message light blinks, the Big_Button ring pulses, the wake overlay blurs the page.
- `calm` (rules at the end of `app/home/home.css`): all looping animation stops. State stays visible through static markers: a steady amber ring on the tape window (speaking), a red ring (listening), a dashed outline (thinking), a steady message light, a steady ring on the Big_Button.
- `off`: everything in `calm`, plus no needle transition, no dial or tape-window sheen overlays, no wake-overlay blur, and the paper art drops its filters and textures (`components/paper/paper.css`, `spirit-cut.css`).
- `prefers-reduced-motion: reduce` applies the same static markers whatever tier is stored, and `globals.css` shortens all animation and transition durations to 0.001 ms.
- On the device the control is named "Movement" (`motionTitle`, `motionFull`, `motionCalm`, `motionOff`) so no haunting word appears in the kitchen. On the family dashboard it is named "Haunt".

## Papercraft diorama and spirit cuts

The papercraft look is split by side, as in `design-system.md`:

- The device uses the kitchen-machine look in `app/home/home.css` (bakelite, walnut, amber LCD, one red LED) with a paper-printed finish layered on top (the Big_Button is a thick disc of card). The spirit portrait (`SpiritCut`) appears in the brand corner and on the wake overlay. There is no three.js on the device.
- The family dashboard hero uses `components/diorama/HouseDiorama.tsx`: a three.js pop-up house (`scene.ts`, lazy imported after mount, pixel ratio capped at 1.5, static WebP fallback in `public/diorama/{calm,watch,alert}.webp` for no WebGL, tier `off`, or reduced motion). `state.ts` maps `HouseStatus` to windows (lit, dark, future), dose cards, the LED and the spirit's spot. This belongs to the family-side specs and is listed here only because the same spirit portraits and tier rules apply.

## Error handling

| Failure | Behaviour |
| --- | --- |
| Microphone denied or missing | `micOff` note under the machine, typing box opens on the next Talk tap, Big_Button still confirms doses and answers knocks, message button still plays messages. |
| `/api/stt` fails | `couldNotHear` spoken, typing box opens when the browser has no recognition. 503 switches later turns to browser recognition. The failed clip is not retried. |
| `/api/chat` fails or returns 429 | The device speaks `offline` ("No connection. The spirit will keep trying."). |
| `/api/tts` 204 or error | Browser `speechSynthesis` at rate 0.88; the Caption is always shown. No synthesis voice: the estimate timer ends the turn and only the Caption remains. |
| State fetch fails | Device shows `offline` in the header and keeps the last state; with no state yet it shows a retry card. |
| Unknown code | "No house with that code" card with a link to `/pair`. |
| Events fail (dose, knock) | `offline` line; the button stays active so the elder can tap again. |

The draft's queue of up to 200 offline events is not built.

## Testing Strategy

Tests run with `npm test` (`node --test --experimental-strip-types tests/*.test.ts`).

| File | Covers |
| --- | --- |
| `tests/i18n.test.ts` | Key and type parity across `en`, `hi`, `es`, `pl`; relation maps; equal-length `fallback` arrays; function strings carry their arguments; no en or em dash in any string or spirit text; `saysTookIt` positives and unrelated phrases; `saysHelp` positives and "hello"; spirit required fields; Rakhwala persona contains `देवता नहीं`; knock strings; no "data, server, AI, recording" words in knock lines; button labels; `saysFine` with negations. |
| `tests/status.test.ts`, `tests/knock*.test.ts`, `tests/store.test.ts` | Dose slots, quiet, offline, knock timing and routes, memory store. Shared logic only. |

Not covered by any test (reconciled from the first draft's list): `lib/ai.ts` parsing (valid, fenced, plain, unknown action), `/api/chat`, `/api/tts`, `/api/stt` routes, the rate limiter, `bumpAiUsage` and the daily cap, took-it negation, the `PATCH lang` route, the greeting hour buckets, the tier script and toggle, and every device component. `tests/spirits.test.ts` and `tests/demo.test.ts` named in the structure steering do not exist; the spirit checks live in `tests/i18n.test.ts`. End-to-end walking with the Playwright MCP server is done by hand (`walk-demo` skill) and is not recorded as a test. `npm run ui-check` (`scripts/ui-check.mjs`) covers contrast token pairs, reduced-motion coverage, pure black or white in paper and device styles, flashing faster than 3 Hz, and `min-height` of five device selectors.

## Correctness Properties

A property is labelled tested only when a test in `tests/` asserts it.

### Property 1: Language parity (tested)

For every key in `DICTS.en`, each of `hi`, `es`, `pl` has the key with the same type, and the `relation` map has all 8 relations. Test: `tests/i18n.test.ts`.

**Validates: Requirements 2.8**

### Property 2: No dashes in spoken text (tested)

No string, function result, array item or spirit text contains an en dash or em dash. Test: `tests/i18n.test.ts`.

**Validates: Requirements 2.8**

### Property 3: Took-it detection, positive cases (tested)

`saysTookIt` is true for the sample confirmations in each language and false for the sample unrelated questions. The negation case of 7.8 is not true today and not tested.

**Validates: Requirements 7.7**

### Property 4: Help detection (tested)

`saysHelp` is true for the four sample help phrases and false for "hello". The route behaviour in 9.2 is untested.

**Validates: Requirements 9.1, 9.3**

### Property 5: Rakhwala is not a deity (tested)

The Hindi persona contains `देवता नहीं`.

**Validates: Requirements 2.7**

### Property 6: No transcript is stored (untested)

`/api/chat` writes one `chat` event whose data holds only `seconds`, `turns` and `source`. Holds by reading `app/api/chat/route.ts`; no test asserts it.

**Validates: Requirements 7.9**

### Property 7: Reply matches what was recorded (untested)

For `dose_taken` the spoken reply is `doseLine` of the `confirmDoses` result. Holds by reading the route; no test.

**Validates: Requirements 4.6**

### Property 8: Failed fetches map to a friendly line (untested)

The device maps every failed fetch to `offline` or `couldNotHear`. Partly false today: rate limiting yields the wrong line.

**Validates: Requirements 7.4, 5.2**

## Changes from the first draft

- **Components renamed and merged.** The draft listed `AnsweringMachine`, `TuningDial`, `BigButton`, `Reels`, `Lcd`, `MessageLight`, `DemoControls`. The code has `Device.tsx` (behaviour) and `Machine.tsx` (everything drawn). Reason: one presentational file was simpler than seven small ones.
- **Voice code moved.** The draft had `lib/speech.ts`; the privacy steering has `lib/vad.ts`. The code has one file, `lib/client/voice.ts`, with the recorder, speech, and the room listener.
- **Fallback signalling changed.** The draft said all AI routes return 200 with `fallback: true`. Built: 204 for speech out, 503 for speech in, `source: "offline"` for chat. Chat rate limiting returns 429, which is a gap.
- **Timeouts and speed.** The draft and `tech.md` said chat 12 s, speech 10 s, transcription 15 s, TTS speed about 0.9. Built: 15 s for all three, TTS speed 0.92, browser rate 0.88.
- **Listening limits.** The draft said silence stop at 2.5 s and a 30 s cap. Built: second tap or 12 s. No silence detection.
- **Actions widened.** The draft had only `dose_taken`. Built: `dose_taken`, `help`, `play_messages`, with help words answered before the model.
- **Chat event kind.** The draft said `chat_turn { count }`. Built: `chat { seconds, turns, source }`.
- **Station change.** The draft had a tuning sound, dial-half taps and an introduction line within 2 s. Built: four station buttons, an optimistic switch, and the normal greeting. Reason: only the station buttons were needed for the demo.
- **Demo controls.** The draft had three buttons and `?demo=1`. Built: "Pretend someone spoke" (30 s), "Pretend I said I am fine" (knock), and a link to the two-sided demo; no `?demo=1`. The demo clock offset (`clockOffsetMin`, demo-skip route) was not in the draft and is now described.
- **Added sections.** Effects tiers, the papercraft split, the room listener, and the demo clock were added because they exist in the code and shape the device.
- **Dropped.** `introLine`, `mischiefLines`, `offering` and `nameNative` spirit fields (the code has `lore` instead), the 200-event offline queue, the Wake Lock, the click sound, and the `AZURE_AI_KEY` variable (the real names are `AZURE_FOUNDRY_KEY`, `AZURE_FOUNDRY_OPENAI_V1`, `AZURE_FOUNDRY_RESOURCE`).
- **Properties.** The draft's testing list claimed negation tests and `lib/ai.ts` parsing tests. Neither exists, so the properties are now labelled tested or untested.
