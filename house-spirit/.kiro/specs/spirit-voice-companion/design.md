# Design: spirit voice companion

## Overview

The device page is a client-heavy React tree that renders the answering machine and radio and drives a small state machine: `asleep -> idle -> listening -> thinking -> speaking -> idle`. The huge button's meaning comes from state: TALK normally, I TOOK IT when a dose is due (owned by medicine-reminders). Server routes wrap Azure models and always return something usable. Spirit personas live in `lib/spirits.ts`; strings in `lib/i18n.ts`. Nothing about the conversation is persisted.

## Components

| Component | File | Role |
| --- | --- | --- |
| Device page | `app/home/[code]/page.tsx` | Server component. Loads household, meds, unplayed message count. Renders `AnsweringMachine`. |
| AnsweringMachine | `components/AnsweringMachine.tsx` | Client. Owns the state machine, turn history, timers (clock, heartbeat, message poll, dose check), and the speech queue. |
| TuningDial | `components/TuningDial.tsx` | Four stations; tap a name or a dial half to move. Needle animates unless reduced motion. |
| BigButton | `components/BigButton.tsx` | Label and colour from state: TALK, LISTENING, I TOOK IT. |
| Reels | `components/Reels.tsx` | Two SVG reels; CSS rotation driven by a `spinning` prop. |
| Lcd | `components/Lcd.tsx` | 7-segment time, or short words (`LISTEN`, `....`, `MSG 1`). |
| MessageLight | `components/MessageLight.tsx` | Owned by family-messages; shown here for layout. |
| Caption | inside AnsweringMachine | Large text of the current spoken line. |
| DemoControls | `components/DemoControls.tsx` | Judge-only buttons. |
| spirits | `lib/spirits.ts` | `spirits[lang]`: `name`, `nameNative`, `folklore`, `offering`, `personaPrompt`, `introLine`, `mischiefLines`, `ttsVoice`. |
| i18n | `lib/i18n.ts` | `t(lang, key, vars)`, `langCodes`, `confirmPhrases`, `cannedReplies`. |
| speech client | `lib/speech.ts` | `listen(lang)`, `transcribe(blob, lang)`, `speak(text, lang)`, each with browser fallback. |
| AI server | `lib/ai.ts` | `chat()`, `tts()`, `stt()` against Azure Foundry with timeouts. |
| Rate limit | `lib/ratelimit.ts` | `checkIp(ip)`, `checkDailyCap()` (increments `ai_usage`). |

## Spirit table (`lib/spirits.ts`)

| lang | name | offering | mischief | register |
| --- | --- | --- | --- | --- |
| en | Hob | cream, porridge | hides spectacles, one slipper | plain English |
| hi | Rakhwala (रखवाला) | milk, roti, chai | hides चश्मा, keys | आप, simple Hindustani, not a deity |
| es | Duende | saucer of milk, biscuit | hides gafas, keys | usted, doña/don |
| pl | Domowik | bread and salt, milk | hides okulary, pilot | formal or neutral Polish |

## Data model touched

- `households`: reads `elder_name`, `spirit_name`, `lang`, `tz`, `is_demo`; writes `lang` and `spirit_name` when the station changes.
- `events`: writes `chat_turn`, `voice` (demo).
- `ai_usage(day, count)`: incremented per Azure call.

## API contracts

```
POST /api/stt          multipart: audio (webm/ogg/mp4, <= 2 MB), lang
  200 { text: string, fallback: boolean }

POST /api/chat         { code, lang, text, history: [{role, text}] (<= 6) }
  200 { reply: string, action: "dose_taken" | null, fallback: boolean }

POST /api/tts          { lang, text (<= 600 chars) }
  200 audio/mpeg       or   200 { fallback: true }

PATCH /api/household/[code]   { lang }   -> sets lang and default spirit_name
```

AI routes return 200 with `fallback: true` rather than an error when Azure is unavailable, capped, or rate limited. Bad input returns 400.

## Chat prompt

Assembled server-side from `spirits[lang].personaPrompt` plus:

- Shared rules: warm, old, a little mischievous, never frightening, short sentences under 40 words, no medical advice, never claims to be a doctor or a person; reply only in `{lang}` and its register.
- Context: elder name, local time of day, due dose (`{med} {dose}`) if any, waiting messages count.
- Output: JSON `{ "reply": string, "action": "dose_taken" | null }`. Set `action` only when the elder clearly says they took the due medicine.

The server ignores `action` if no dose is currently due.

## Sequence: one turn

```
Elder      Device                   /api/stt   /api/chat   /api/tts   Azure
  | tap      |                          |           |           |         |
  |--------->| getUserMedia, record     |           |           |         |
  | (silence)|                          |           |           |         |
  |          | POST clip -------------->| --------------------------------->|
  |          |<--------- {text} --------|<----------------------------------|
  |          | POST text+history ------------------>| ------------------->|
  |          |<------------- {reply, action} -------|<--------------------|
  |          | if action: medicine-reminders.confirm(via "voice")          |
  |          | POST reply ------------------------------------->| ------->|
  |          |<----------------------- audio --------------------|<--------|
  |<- voice -| play at 0.9, reels spin, caption shown, VAD paused          |
```

Any Azure step can be replaced by a fallback; the device only logs which path was used.

## State machine

| State | Enter | Exit |
| --- | --- | --- |
| asleep | page load | first tap (unlocks audio) |
| idle | after greeting or speech | button tap, light tap, dose due, station change |
| listening | button tap | second tap, 2.5 s silence, 30 s cap |
| thinking | clip sent | reply or fallback |
| speaking | audio starts | audio ends or error |

Reminders and message playback queue behind the current utterance.

## Error handling

| Failure | Behaviour |
| --- | --- |
| Mic permission denied | Spirit says it cannot hear; LCD `NO MIC`; button still confirms doses and the light still plays messages. |
| STT fails | Browser SpeechRecognition; else spoken "could not hear" line. |
| Chat fails | Canned reply from the station's spirit; keyword dose detection. |
| TTS fails | speechSynthesis at 0.9; caption always shown. |
| No synthesis voice for language | Caption only plus a soft chime. |
| Offline | Queue events in memory (max 200), flush on reconnect; canned replies. |

## Testing

- `tests/i18n.test.ts`: every key in all 4 languages; placeholder parity; confirm phrases match and negations do not ("I did not take it", "nahi li", "no la tomé", "nie wzięłam").
- `tests/spirits.test.ts`: each language has a spirit with all fields; Rakhwala persona prompt contains the "not a deity" instruction; no persona text contains banned words (ghost, curse, death, bhoot, fantasma, upiór).
- `lib/ai.ts` parsing: valid JSON, fenced JSON, plain text, unknown `action`.
- Playwright MCP walk: open a demo household, tap each station, check the caption changes language and spirit; tap "Say 'I took it'"; run locally with no `AZURE_AI_KEY` and confirm the device still talks.
