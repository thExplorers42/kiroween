# Devpost submission draft: The House Spirit

## Name
The House Spirit

## Tagline
In old stories, every home had a spirit that kept watch. We brought one back, inside the machine your grandmother already knows how to use.

## Category
Resurrection: the 1990s answering machine and the kitchen radio, brought back as a voice companion for elders who live alone.

## Links
- Live app: https://kiroween-house-spirit.vercel.app
- Both sides at once (demo house): https://kiroween-house-spirit.vercel.app/demo
- Code: https://github.com/thExplorers42/house-spirit
- Video: (to add)

## Inspiration
In the US, 28% of people 65 and over live alone, and 42% of women over 75. In England and Wales it is 30.1% of over-65s. Their children and grandchildren live in other cities and countries, and they carry two questions they cannot check: "did she take her tablets?" and "is she alright?".

The tools on offer did not fit the people we had in mind. Cameras feel like being watched. Smart speakers want English, an account and an app. Pill reminder apps assume a smartphone habit.

Many folk traditions already had an answer to "who watches the house when nobody is there": the Slavic domovoi behind the stove, the Scottish brownie and English hob by the hearth, the Spanish duende, the household guardians of Indian homes. We wanted to bring one back. It needed a body an 80-year-old already trusts, and the answering machine was exactly that. It was home when nobody else was, it spoke in the voices of people you love, and its blinking red light meant "someone has something for you".

## What it does
**On the kitchen counter** an old tablet becomes an answering machine and kitchen radio with a spirit inside.
- A tuning dial picks the language. Each station has its own spirit from that culture's folklore: Hob (English), रखवाला Rakhwala (Hindi), Duende (Spanish), Domowik (Polish).
- One big button. When a dose is due it turns green and says "I took it". She can also just say it, in her language.
- The red light blinks when the family has left a message. One press: the spirit says "Your granddaughter Priya left you a message" and plays it.
- She can talk to the spirit. It is warm, a little mischievous (it admits to hiding her spectacles), and never gives medical advice.
- If she says "help" or "I fell" in any of the four languages, the family is told at once.
- The machine listens for life, not words. It counts seconds of voice in the room each minute on the device. Only the count leaves. Nothing is recorded.

**On the family's phone** a calm dashboard.
- One sentence of status, illustrated by a folk paper-cut of the house: windows lit when all is well, the spirit at the door with a lantern when something needs a check.
- Today's doses (taken, due, missed), the last voice heard, an hour-by-hour activity strip.
- **Knock:** the spirit asks her if she is alright, and one press answers "I am fine".
- Record a voice message for the machine and see when it was played.
- Alert rules written as sentences you can edit: "Tell me if no voice is heard for 4 hours between 8:00 and 21:00." Web Push notifications when a rule fires.

A demo house is seeded for every visitor, with a "skip ahead" button so judges can watch a quiet afternoon turn into an alert.

## How we built it
- Next.js 15 and TypeScript on Vercel, plain CSS with tokens, Neon Postgres from the Vercel marketplace, Web Push with VAPID keys, and a daily Vercel cron as a safety net.
- Azure AI Foundry models called only from the server: gpt-5-mini for the spirit (JSON replies with an action field), gpt-4o-transcribe-diarize for push-to-talk speech, and gpt-4o-mini-tts with a voice and speaking instructions per spirit. Every call has a per-IP rate limit, a daily cap and a deterministic fallback: canned replies in four languages, keyword detection for "I took it" and "help", and the browser's own speech.
- The status logic is one pure function, `computeStatus(house, meds, events, now)`, with unit tests for every boundary: 59 versus 60 minutes late, quiet measured from wake time and not overnight, timezones with daylight saving.
- On-device voice activity detection: a band-pass filter around speech frequencies, an RMS meter ten times a second, and an adaptive noise floor so the fridge becomes the baseline.
- The design has two looks in one world. The machine is warm, physical bakelite with Apple-style press physics. The spirit is a layered folk paper-cut, each station with its own palette (wycinanki crimson and emerald for Polish, sanjhi marigold and indigo for Hindi).

## How we used Kiro (summary; full account in KIRO.md)
- **Steering:** foundation files, plus a steering file per language (register, folklore, taboos), elder UX rules, privacy rules and a design system, using always, fileMatch and auto inclusion.
- **Specs:** six feature specs with EARS requirements. Kiro generated the knock check-in spec in spec mode from one paragraph, then implemented 12 of its 13 tasks through our custom agent, adding 38 tests. The 13th task, the walk of the live app, was ours.
- **Hooks:** i18n parity across four languages, a privacy audit on API changes, status tests on save, persona review against the folklore steering, and a UI contrast and reduced-motion check.
- **Custom agent** `house-spirit`, with steering, spec task lists and skills as resources and scoped shell permissions.
- **Skills and a power:** a `walk-demo` skill, design skills (haunted-ui, papercraft), and our own Kiro power, `elder-voice-companion`, which packages the elder UX audit, the add-a-language workflow and the voice-counting detector for any app for older adults.
- **MCP:** Playwright MCP to walk the deployed app.

## Challenges we ran into
- **Making "quiet" fair.** A naive rule alerts every morning because nobody talks at night. Measuring from the later of the last voice and the wake hour fixed it, and the tests pin it down.
- **The microphone permission prompt.** The greeting waited for it, so on a fresh device the spirit stayed silent until someone answered a dialog. We found this walking the live app and now greet first and listen in parallel.
- **Respect.** The Hindi spirit could not be a deity in active worship. It is a humble house guardian, a rakhwala, and the persona says plainly that it is not a god.
- **Demos that need time to pass.** A "house too quiet" alert needs hours of silence. Demo houses run on their own clock, which the dashboard can push ahead.

## Accomplishments that we're proud of
- An 80-year-old can use it with one button. A judge can see both sides in ten seconds at /demo.
- The spooky part is the product: the spirit watching the house is the alert system.
- No recordings of anyone at home, by design and in code.
- Four languages, with keyword safety words that work even when every AI service is down.

## What we learned
- The quiet-house rule is only trustworthy if the family can read it. Writing it as a sentence changed what we built.
- Kiro's spec mode found problems in our own steering: the data model in the docs had drifted from the code, and our privacy rules were missing three event kinds.

## What's next
- Native-speaker review of the Hindi and Polish lines (flagged in code), then Tamil and Bengali stations using the power's add-language workflow.
- SMS or a phone call as a second alert channel for families without smartphones.
- A one-tap "call me" from the dashboard alert, and a weekly summary for the family.
- Pilots with a day-care centre for elders and with families in two countries.

## Built with
Kiro (spec mode, CLI, custom agent, hooks, steering, skills, a power, MCP), Next.js, React, TypeScript, Vercel, Neon Postgres, Web Push, Azure AI Foundry (gpt-5-mini, gpt-4o-mini-tts, gpt-4o-transcribe-diarize), Web Audio API, Web Speech API, Playwright.

## Bonus prizes checklist
- [ ] **Best Startup Project:** the team has a startup. Website and LinkedIn to be added by the team: ______
- [ ] **Best Student Project:** only if every team member is a student. Team to confirm.
- [ ] **Bonus Blog:** draft in `BLOG_DRAFT.md`; the team edits and publishes it on a third-party platform, then adds the link here: ______
- [ ] **Social Blitz:** post starting with #KiroweenHackathon26 (two entries only), link: ______
- [x] **Best Demo:** automatic.
- Not eligible: Ghost of Kiroween Past, Kiro Crew.
