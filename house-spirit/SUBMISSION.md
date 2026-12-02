# Devpost submission draft: The House Spirit

## Name
The House Spirit

## Tagline
Know Mum's day is going well. A small house spirit lives in her old kitchen tablet; your phone shows her day.

## Category
Resurrection: the house spirit of old stories (the hob by the hearth, the domovoi behind the stove), brought back to keep watch over a parent who lives alone.

## Links
- Live app: https://kiroween-house-spirit.vercel.app
- Both screens at once (sample house): https://kiroween-house-spirit.vercel.app/demo
- Code: https://github.com/thExplorers42/house-spirit
- Video: (to add)

## Inspiration
In the US, 28% of people 65 and over live alone, and 42% of women over 75. In England and Wales it is 30.1% of over-65s. Their children live in other cities and countries, and carry two questions they cannot check: "did she take her tablets?" and "is she alright?".

Cameras feel like being watched. Smart speakers want an account, an app and English. Pill apps assume a smartphone habit. Old stories already had an answer to "who watches the house when nobody is there": a small spirit by the hearth. We brought one back, inside the old tablet on the kitchen counter.

## What it does
**On the kitchen tablet** one huge button that always says what it does.
- **Tap to start** wakes the house spirit, a small clay figure whose face is drawn in code. It blinks, talks while it speaks and looks worried when a dose is missed.
- When a dose is due the button turns green and says **I took it**. She can also just say it.
- When the family knocks, the button says **I am fine**. Notes from the family wait under **Messages**.
- She can talk to the spirit in English, Hindi, Spanish or Polish. It never gives medical advice. "Help" or "I fell" tells the family at once.
- It listens for life, not words: it counts seconds of voice per minute on the tablet. Only the count leaves. Nothing is recorded.

**On the family's phone** her day as a strip of paper tickets.
- One sentence on top: "A good day at Mum's", "Lisinopril is due now", "Mum hasn't taken Metformin", or "The house is too quiet".
- The toy house, close up: daylight when all is well, dusk with the spirit at the door when something needs you.
- The day so far as die-cut tickets (woke up, chatted, dose taken), a "Now" flag, and blind prints for the doses still to come.
- **Whole day:** the house on its hill with the waking day as one ribbon of voice per hour, dose dots and now.
- **Call**, **Knock** and **I've checked** on every alert. **Leave a note** by voice or text, and see when it was played.
- Alert rules written as sentences you can edit, and Web Push when one fires.

**Setup in two minutes.** What you call her, your name, her language and her medicines. Then a QR code, a link and an 8-letter code for the tablet. Your page shows "Tablet on" the moment it checks in.

## How we built it
- Next.js 15 and TypeScript on Vercel, plain CSS with tokens, Neon Postgres from the Vercel marketplace, Web Push with VAPID keys, and a daily Vercel cron as a safety net.
- Azure AI Foundry models called only from the server: gpt-5-mini for the spirit (JSON replies with an action field), gpt-4o-transcribe-diarize for push-to-talk speech, and gpt-4o-mini-tts with a voice and speaking instructions per spirit. Every call has a per-IP rate limit, a daily cap and a deterministic fallback: canned replies in four languages, keyword detection for "I took it" and "help", and the browser's own speech.
- The status logic is one pure function, `computeStatus(house, meds, events, now)`, with unit tests for every boundary: 59 versus 60 minutes late, quiet measured from wake time and not overnight, timezones with daylight saving.
- On-device voice activity detection: a band-pass filter around speech frequencies, an RMS meter ten times a second, and an adaptive noise floor so the fridge becomes the baseline.
- The design is Paper day: the day as die-cut paper tickets on a fibre-textured strip, with real cut shadows built from CSS tokens. The papercraft house and the faceless clay spirit were pre-rendered with FLUX.2-pro and keyed; the spirit's face is SVG drawn in code, so it can blink, talk and worry. What the tablet shows is decided by one pure, tested function, `elderView`.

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
- Native-speaker review of the Hindi and Polish lines (flagged in code), then Tamil and Bengali using the power's add-language workflow.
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
