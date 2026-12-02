---
inclusion: always
---

# Project structure

```
app/
  page.tsx                      landing page: what it is, links to /demo and /setup
  layout.tsx, globals.css       root layout and CSS tokens
  setup/page.tsx                create a household, show links and QR
  pair/page.tsx                 big-key code entry on the device
  demo/page.tsx                 create a seeded demo household, show both sides
  home/[code]/page.tsx          grandparent device (answering machine)
  family/[code]/page.tsx        family dashboard
  api/
    household/route.ts                    POST create household
    household/[code]/route.ts             GET state (runs alert evaluation)
    household/[code]/events/route.ts      POST device events and heartbeats
    household/[code]/messages/route.ts    GET pending, POST new (text or voice), PATCH played
    household/[code]/messages/[id]/audio/route.ts   GET family voice clip
    household/[code]/meds/route.ts        GET, PUT medicines
    household/[code]/push/route.ts        POST, DELETE push subscription
    chat/route.ts                         spirit chat (gpt-5-mini)
    tts/route.ts                          text to speech (gpt-4o-mini-tts)
    stt/route.ts                          speech to text (gpt-4o-transcribe-diarize)
    cron/check/route.ts                   daily alert sweep and demo cleanup
components/
  AnsweringMachine.tsx   device shell: radio dial, cassette window, LCD, message light, huge button
  Reels.tsx              two cassette reels, spin while speaking
  Lcd.tsx                7-segment clock
  TuningDial.tsx         radio tuning dial; each station is a language and its spirit
  BigButton.tsx          the one huge button: TALK or I TOOK IT
  MessageLight.tsx       blinking red light, tap to play
  DoseTimeline.tsx       today's dose slots on the dashboard
  ActivityBars.tsx       voice seconds per hour, today
  StatusBadge.tsx        calm / watch / alert
  MessageComposer.tsx    family message: record up to 30 s or type text
  RuleSentences.tsx      alert rules as editable plain sentences
  MedEditor.tsx          edit medicines and times
  PushToggle.tsx         subscribe to Web Push
  ShareCard.tsx          links and QR code
  DemoControls.tsx       simulate voice and dose for judges
lib/
  db.ts         Neon client, SQL schema, migrations on first use
  store.ts      data access interface; Neon implementation and in-memory fallback
  status.ts     pure status logic: dose slot states, quiet check, online check, house status
  alerts.ts     evaluate alerts, dedupe via alerts_sent, send Web Push
  ai.ts         Azure Foundry calls with timeouts and fallbacks
  ratelimit.ts  per-IP token bucket (in-memory) and daily cap check
  codes.ts      generate, normalise, format household codes
  i18n.ts       all spirit lines and UI strings for en, hi, es, pl
  spirits.ts    the four spirits: name, folklore, persona prompt, offering, mischief lines, voice
  vad.ts        WebAudio analyser energy threshold, per-minute counting (client)
  speech.ts     client speech in/out with browser fallbacks
  demo.ts       demo household seeder (backdated events relative to now)
public/
  sw.js         push service worker
  icons/        PWA icons
tests/
  status.test.ts
  codes.test.ts
  i18n.test.ts
  spirits.test.ts
  demo.test.ts
vercel.json     daily cron definition
.kiro/          steering, specs, hooks, MCP settings, custom agent
```

## Rules

- Pure logic goes in `lib/` and is imported by both routes and components. Anything touching `window`, `navigator`, or WebAudio lives in files that are only imported from client components (`vad.ts`, `speech.ts`).
- Routes do not query SQL directly. They call `lib/store.ts`, which picks Neon or memory.
- Every user-facing string lives in `lib/i18n.ts`, and every spirit persona detail lives in `lib/spirits.ts`. Components do not hard-code English spirit lines.
- Component files are PascalCase, lib files are lower case. One default export per component file.
- Styles live in `app/globals.css` plus colocated `*.module.css` only when a component needs many rules (the answering machine does).
- New features get a folder under `.kiro/specs/` before code is written.
