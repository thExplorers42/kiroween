# Devpost submission draft: House Spirit

## Name
House Spirit

## Tagline
A lantern on Mum's phone that unmasks scam messages, reminds her about her tablets and calls you when she asks. You see her day in one line.

## Links
- Live app: https://kiroween-house-spirit.vercel.app
- Both screens at once (sample house): https://kiroween-house-spirit.vercel.app/demo
- Code: https://github.com/thExplorers42/house-spirit
- Video: (to add)

## Inspiration
Sidd's **Maga** (Builders'26, MIT, https://github.com/SiddarthAA/maga) is "a voice AI that lives on her phone, talks in her language, remembers her meds, blocks scam texts and alerts the family when something's off". We loved the promise and wanted it on any phone a family already has, set up in two minutes from a link, with no app store and no account.

The people it is for: an older parent who owns a smartphone but finds it hostile, and the son or daughter in another city. The scam texts on her phone are written for exactly her: a fake bank KYC warning, "share the OTP", "you won a prize, pay the fee", "your grandson is in trouble". Older people lose the most per case in both India's 1930 helpline data and the US FTC's reports.

Then Halloween gave us the guard. On Halloween night a carved lantern in the window keeps tricksters from the door. So the spirit on her phone is a lantern, and the tricksters are real.

## What it does
**On her phone**, a night window with a lantern in it.
- Tap the lantern and talk, in English, Hindi or Spanish. It glows while it listens and its carved mouth moves when it speaks.
- **Is this a trick?** She pastes, types or reads out a message (or shares it from her messages app on Android). If it is a trick, a masked figure looms at her window, the lantern flares, the mask falls off the message, and she reads "This is a trick." with one plain reason and what to do. The family is told; the message itself is never kept.
- **Medicine:** at each time the phone shows the tablet and says it aloud. **Yes, I took it** or **Later** (asks again in 15 minutes). The spirit never tells her to skip or double a dose: dose questions go to her doctor.
- **Nothing without her yes:** "Call Ravi", "Play Hanuman Chalisa", "The way to the temple". The spirit asks "Shall I call Ravi?" and only then opens her phone's own call, YouTube or Maps.
- **Treats:** notes and voice messages from the family glow on the lantern until she hears them.
- "I fell" or "chest pain" tells the family at once, in every language, even with every AI service down.

**On the family's phone**, her day in one line.
- "Amma is doing fine, with one thing to check." Doses taken, tricks turned away, talks, last heard.
- Alerts with one-tap actions: **Call Amma**, **Remind Amma now** (the medicine card reappears on her phone), **Ask if all is well**, **I've checked**.
- Her day on one arc from wake to sleep (after Maga's family view), with each moment listed in plain words.
- **Ask the spirit:** "Did Amma take the tablets today?" The answer comes from the day's log, dose by dose, with what it looked at. It cannot invent a dose.
- **What the spirit knows:** the people it can call, places it can show the way to, short notes. Written only by the family.
- Web Push for missed doses, tricks, a quiet house, and a check-in nobody answered.

**Setup in two minutes:** her name and language, your name and number, her medicines. Then a QR code, a link and an 8-number code for her phone, and the setup screen waits until it says "Connected. The lantern is lit on Amma's phone."

## How we built it
- Next.js 15 and TypeScript, plain CSS tokens, Neon Postgres, Web Push (VAPID) to both the family and her phone, and a GitHub Actions pinger so reminders arrive even when the app is closed.
- **Deterministic first, model second.** `lib/guard.ts` decides tricks from signals (an OTP or PIN request, a payment for a prize, a KYC threat, urgency plus a link, a "relative in trouble" asking for money). A model may only make a verdict stricter, never clear a trick. `lib/intent.ts` handles help, doses, calls, music, directions and "who are you" before any model is asked, in English, Hindi (Devanagari and Hinglish) and Spanish. Only open conversation goes to gpt-5-mini.
- Azure AI Foundry models only from the server, each behind a per-IP rate limit, a daily cap and a fallback: gpt-5-mini, gpt-4o-transcribe-diarize for push-to-talk, gpt-4o-mini-tts with a voice per language.
- The family brief and the Ask answers are pure functions over the same status the dashboard shows (`lib/brief.ts`), so they can never disagree with the day view.
- The lantern, the window, the trickster and the mask are SVG drawn in code, with moods (listening, thinking, speaking, happy, worried, fierce, asleep) and three haunt levels set before first paint. Reduced motion turns the scare into a still frame.

## How we used Kiro (summary; full account in KIRO.md)
- **Specs, generated and implemented by Kiro:** `trick-check` (run 13: EARS requirements, design, tasks, then `lib/guard.ts` and 66 tests) and `spirit-intents` (run 14: spec, `lib/intent.ts` and about 60 tests across three languages). Kiro left the UI tasks unticked until they were built.
- **Steering refresh** (run 15): Kiro read the rebuilt code and brought steering, hooks and the custom agent in line with it, marked which older specs still hold, and ticked tasks only where the code proves them.
- **Steering** with always, fileMatch, manual and auto inclusion: product, privacy, elder UX, design system, voice and tone, one file per language.
- **Hooks:** i18n parity across three languages, a privacy audit on API changes, status tests on save, persona review, spec-to-task sync, a UI contrast and motion check.
- **Custom agent** `house-spirit`, skills, a Kiro power we wrote (`elder-voice-companion`) and the Playwright MCP.

## Challenges we ran into
- **A scam guard that never cries wolf on family.** "Call me, I am at the hospital" from her son is not a trick; "I am at the hospital, send money to this number" is. Kiro's design for the guard documents where the line is and the two cases it still gets wrong.
- **"No, I took it."** A leading "no" must not cancel a dose, and "I haven't taken it" must never record one. Clause-level negation in three languages, tested sentence by sentence.
- **Permission denied.** If the microphone is blocked, the lantern says so in plain words and a type box takes over. If reminders are blocked, the family view says so and suggests a call at dose time.
- **Scary for one second, then easy.** The trickster looms for 1.5 seconds, never covers a button, and the next tap is always the big OK.

## Accomplishments that we're proud of
- An elder can check a scam message in two taps, in Hindi, and read the answer at arm's length.
- The family's Ask box answers from what happened and shows what it looked at.
- Nothing she says and no message she checks is ever stored.

## What we learned
- Putting deterministic code in front of the model made the product safer and the demo faster, and gave Kiro something it could spec and test properly.
- Kiro's steering is only as good as its freshness: after the rebuild we asked Kiro itself to bring it back in line with the code.

## What's next
- Native-speaker review of the Hindi and Spanish lines, then Tamil and Bengali with the power's add-language workflow.
- A weekly summary for the family, and SMS as a second alert channel.
- Pilots with a day-care centre for elders.

## Built with
Kiro (spec mode, CLI, custom agent, hooks, steering, skills, a power, MCP), Next.js, React, TypeScript, Neon Postgres, Web Push, Azure AI Foundry (gpt-5-mini, gpt-4o-mini-tts, gpt-4o-transcribe-diarize), Web Speech API, Playwright. Inspired by Maga by Sidd (MIT).
