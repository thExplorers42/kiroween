---
inclusion: always
---

# Project structure

```
app/
  page.tsx                      landing page
  layout.tsx, globals.css       root layout, fonts, CSS tokens
  landing.css                   landing styles (one column below 960px)
  setup/page.tsx                the family creates the house; shows the 8-digit code and QR
  pair/page.tsx                 8-digit code entry on her phone (PairPad.tsx)
  home/[code]/page.tsx          her phone: the lantern
  family/[code]/page.tsx        the family view
  demo/page.tsx                 seeded demo house, both sides
  share/page.tsx                share target: a message shared to the spirit is checked
  api/
    household/route.ts                    POST create household
    household/[code]/route.ts             GET state (runs alert evaluation), PATCH
    household/[code]/events/route.ts      POST her phone's events
    household/[code]/ack/route.ts         POST "I've checked" on an alert
    household/[code]/ask/route.ts         POST the Ask box, answered from the day's log
    household/[code]/knock/route.ts       POST "Ask if all is well"
    household/[code]/task/route.ts        POST remind her now, ask her to call
    household/[code]/messages/route.ts    GET, POST treats (text or voice)
    household/[code]/messages/[id]/audio/route.ts    GET a voice treat
    household/[code]/messages/[id]/played/route.ts   POST played
    household/[code]/push/route.ts        POST, DELETE push subscription
    household/[code]/demo-skip/route.ts   POST skip ahead (demo only)
    chat/route.ts                         intents first, then the model
    trick/route.ts                        "Is this a trick?"
    stt/route.ts, tts/route.ts            speech in and out
    demo/route.ts                         POST create a demo house
    cron/check/route.ts                   daily alert sweep and demo cleanup
components/
  elder/     ElderApp, Sheets (medicine, treats, language, ConfirmSheet), TrickSheet, PhoneRedirect
  family/    FamilyApp, DayArc, Knows, HouseDetails, MedsEditor, MedRows, LeaveMessage, VoiceRecorder,
             Notifications, DeviceLink, Disclosure, useHouse
  spirit/    Lantern (moods), NightWindow (the scare)
  landing/   DemoSplit, ReturnLink
  setup/     SetupWizard
  ui/        Sheet (bottom sheet)
lib/
  Pure and tested:
    status.ts   dose slots, quiet check, online check, knock, trick alerts, house status
    guard.ts    trick rules in en, hi, es
    intent.ts   what she asked for: call, music, directions, dose, help, trick
    brief.ts    the family's one-line brief and Ask answers
    day.ts      her day as one ordered list for the arc
    memory.ts   people, places and notes the family wrote
  Others: types, i18n, spirits, lines, codes, time, house, doses, meds, demo, preview, http,
    store (Neon or memory), ai (Azure), ratelimit, push; client/ holds browser-only code
public/       sw.js, manifest.webmanifest, icons
tests/        node:test files, one per pure module plus route and store tests
vercel.json   daily cron
.kiro/        steering, specs, hooks, MCP settings
```

## Rules

- Pure logic goes in `lib/` and is imported by both routes and components. Anything touching `window`, `navigator`, or WebAudio lives in files that are only imported from client components (everything under `lib/client/`).
- Routes do not query SQL directly. They call `lib/store.ts`, which picks Neon or memory.
- Every user-facing string lives in `lib/i18n.ts`, and every spirit persona detail lives in `lib/spirits.ts`. Components do not hard-code English spirit lines.
- Component files are PascalCase, lib files are lower case. One default export per component file.
- Styles live in `app/globals.css` plus colocated `*.module.css` only when a component needs many rules (the answering machine does).
- New features get a folder under `.kiro/specs/` before code is written.
