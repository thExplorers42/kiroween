---
inclusion: always
---

# Product: The House Spirit

Kiroween 2026 entry, category Resurrection.

## What it is

Many cultures have a household spirit who lives in the home and looks after the people in it: the English hob, the Scottish brownie, the Slavic domovoi behind the stove, the Spanish duende de casa. The House Spirit brings that figure back as a voice companion for grandparents who live alone.

The spirit lives inside two dead pieces of kitchen technology that grandparents already trust:

- **The 1990s cassette answering machine.** It was the device that stayed home when nobody else was there. It spoke in voices. Its blinking red light meant "someone has something for you".
- **The kitchen radio.** You turned one big dial to find your station. Here each station is a language, and each language has its own spirit from that culture's folklore.

We rebuild both as one web app that runs on an old tablet or phone left on the kitchen counter.

## Who it is for

- **The elder** (user of the device). Often over 75, may have poor eyesight, shaky hands, or limited English. Will never open a settings menu. Must be able to use the device with one tap of one huge button, or by speaking.
- **The family** (users of the dashboard). Adult children and grandchildren who live elsewhere. They want quiet reassurance that the house is alive and medicine was taken, and a nudge when something looks wrong. They do not want a surveillance feed.

## The spirits

Each language station has its own spirit. The persona details live in `lib/spirits.ts` and in `.kiro/steering/lang-*.md`.

| Station | Spirit | Folklore |
| --- | --- | --- |
| English | Hob | English hob and Scottish brownie: household helpers paid in a bowl of cream or porridge, mischievous when slighted |
| Polish | Domowik | Slavic domovoi: lives behind the stove, offered bread and salt or a saucer of milk |
| Spanish | Duende | Duende de casa, from "dueño de casa" (master of the house): hides small things and gives them back |
| Hindi | Rakhwala (रखवाला) | A humble house guardian inspired by the griha devata tradition. It does not claim to be a deity, out of respect. |

The mischief is light: hiding spectacles, asking for a saucer of milk, teasing about the kettle. The spirit is never frightening.

## The two sides

### Grandparent device: `/home/[code]`

An answering machine and a kitchen radio side by side:

- **Tuning dial**: one big dial with four stations. Turning it changes the language and the spirit.
- **Cassette window**: two reels in a smoked window that spin while the spirit speaks.
- **LCD**: 7-segment clock in the household timezone.
- **Message light**: a red light that blinks when the family has left a message. Tapping the light plays it.
- **One huge button**: tap to talk to the spirit. When a dose is due, the same button becomes I TOOK IT.

Behaviour:

- The spirit greets the elder and chats. Replies come from Azure gpt-5-mini as JSON `{reply, action}`; `action` may be `"dose_taken"`.
- Speech in: gpt-4o-transcribe-diarize, with browser SpeechRecognition as fallback.
- Speech out: gpt-4o-mini-tts at about 0.9 speed, with browser speechSynthesis as fallback. Every spoken line is also shown as text.
- When a dose slot becomes due, the spirit says so and listens briefly. The elder confirms by voice ("I took it" in any of the 4 languages) or by tapping the huge button.
- Ambient voice activity detection runs on the device. It counts seconds of voice per minute and posts only the count.
- A heartbeat is posted every 2 minutes.
- Demo controls let judges simulate voice without a microphone.

### Family dashboard: `/family/[code]`

- House status: calm, watch, or alert.
- Today's dose slots: taken, due, or missed (not confirmed `grace_min` minutes after the slot, default 60).
- Last voice heard, and voice activity per hour for today as bars.
- Device online (heartbeat within the last 10 minutes).
- The alert rules written as plain sentences the family can edit, for example "Alert me if no voice is heard for 4 hours between 8:00 and 21:00" and "Alert me if a dose is not confirmed 60 minutes after its time".
- Leave a message: record a voice message up to 30 seconds, or type text for the spirit to read aloud. See when it was played.
- Turn on Web Push notifications.
- Edit medicines.
- Share and pairing info, with a QR code for the device link.

## Alerts

- Web Push with VAPID keys through the `web-push` npm package. No paid account.
- Alert evaluation runs when the device posts events or heartbeats, when the dashboard loads state, and on a daily Vercel cron (the Hobby plan only allows daily crons).
- Alerts are deduplicated per household by key, for example `missed:<medId>:<slot>:<date>`.
- Known limitation: if the device is off and nobody opens the dashboard, the alert waits for the daily cron. Say this plainly in the README and on the dashboard.

## Pairing and demo

- `/setup` creates a household with an 8-character code shown as `XXXX-XXXX` from an unambiguous alphabet. It returns the device link, the family link, and a QR code.
- `/pair` lets someone type the code on the device using big keys.
- `/demo` creates a fresh demo household for each visitor, seeded with backdated events relative to now: morning dose taken, voice through the day, an afternoon dose missed, one family message waiting. It shows both sides. The cron deletes demo households older than 2 days.

## Privacy promises

- The elder's audio is never stored. Push-to-talk clips are sent for transcription and discarded.
- No conversation text is stored.
- Only events are stored: `dose_taken`, voice counts, chat turn counts, `heartbeat`, `alert`, `message_played`.
- Family voice messages are the one stored audio: recorded by the family on purpose, max 400 KB, deleted 7 days after they are played.

## What it is not

The House Spirit is not a medical device. Reminders do not replace a carer, a nurse, or a pharmacist. The product says this on the landing page, the setup page, and the dashboard.

## Product principles

1. The elder never has to learn anything new. If it does not work like an answering machine or a kitchen radio, question it.
2. The family sees signals, not recordings.
3. Every alert rule can be read as one plain sentence.
4. Every AI feature has an offline fallback that still lets the elder confirm a dose and hear messages.
5. The demo must work for a judge in under 30 seconds with no microphone and no account.
