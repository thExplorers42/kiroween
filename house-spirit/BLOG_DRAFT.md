# We put a house spirit in Mum's kitchen tablet, and Kiro wrote the spec for its knock

*Draft for the Kiroween 2026 Bonus Blog prize. Written as part of the Kiroween 2026 hackathon. The team will rewrite it in their own voice before publishing.*

## The problem we picked

My grandmother lives alone. So do 28% of Americans over 65, and 3.3 million people over 65 in England and Wales. Their families carry two questions they cannot check from another city: did she take her tablets, and is she alright?

The tools on offer did not fit her. A camera feels like being watched. A smart speaker wants English, an account and an app. A pill-reminder app assumes she uses her phone the way we do.

Kiroween's Resurrection category asked us to bring something old back to life. We brought back the house spirit. Many traditions have one that keeps watch, like the Slavic domovoi behind the stove or the English hob by the hearth.

Ours lives in an old tablet on the kitchen counter. It has one huge button that always says what it does: "Tap to start", "I took it" when a dose is due, "I am fine" when the family knocks. On the family's phone, her day appears as a strip of paper tickets: woke up, chatted, dose taken. Above it sits a papercraft toy house. If a dose is missed or the house goes too quiet, the toy house dims to dusk.

Live demo: https://kiroween-house-spirit.vercel.app/demo
Code: https://github.com/thExplorers42/house-spirit

> Screenshot to include: the /demo split view, with the kitchen tablet on the left and the family's day strip on the right.

## How we worked with Kiro

We ran Kiro through the CLI from the project folder, with a custom agent (`.kiro/agents/house-spirit.json`) that loads our steering, the task lists from our specs and our skills as resources. Every run was one bounded job with a file allowlist and a required report at the end. All eight runs are logged in the repo under `docs/kiro-logs/`.

### A spec from one paragraph

The feature we are proudest of came from folklore: the domovoi knocks to get the family's attention. We wanted the reverse. A daughter far away taps "Knock". The spirit says "Priya is knocking. Are you alright? Press the big button if you are fine", and one press sends her a notification.

We gave Kiro that paragraph in spec mode. It read our steering and the existing code and came back with 199 lines of EARS requirements, a 572-line design with a sequence diagram, and 13 tasks in dependency waves. One requirement we would never have written ourselves:

> IF the transcript contains a help phrase recognised by `saysHelp`, THEN THE Device SHALL handle the turn as a help request and SHALL NOT answer the Knock.

(Requirement 5.4 of `.kiro/specs/knock-check-in/requirements.md`, verbatim. "I fell, but I'm fine" is a call for help, not an answer.)

It also found that our own steering had drifted from the code: the data model in `tech.md` described uuid ids we never shipped, and the privacy rules were missing three event kinds.

A second run executed the plan. It touched types, the store, the pure status function, four languages, two routes, the kitchen machine and the dashboard, and added 38 tests with boundaries like 14:59 versus 15:00 and a cooldown of exactly 300 seconds. It left the last task unticked because it had not walked the deployed app.

> Screenshot to include: `.kiro/specs/knock-check-in/tasks.md` with the ticked boxes.

### Steering per language

We wrote one steering file per language (`lang-hi.md`, `lang-es.md`, `lang-pl.md`, `lang-en.md`), loaded by `fileMatch` whenever `lib/i18n.ts` or `lib/spirits.ts` is touched. They hold the register (आप in Hindi, usted in Spanish, gender-neutral Polish), the spirit's folklore and its taboos. The Hindi spirit is a rakhwala, a house guardian, and must never claim to be a deity.

When Kiro added the knock lines, it used आप, usted and neutral Polish without being told in the prompt. It then flagged its own Hindi and Polish lines for review by a native speaker, because the steering asks for that.

### A hook that argued with Kiro

Our UI hook runs a contrast and motion check script after a stylesheet or component is saved, then asks for a design review against the elder-UX steering. Its first run failed our own palette: the "calm" and "watch" status colours were 4.26:1 and 4.02:1 against their backgrounds. We fixed them before any screen shipped.

Later, while Kiro restyled the dashboard, the review hook fired on its own work, and Kiro reported three problems with what it had just built. It had put the word "Haunt" on the elder's kitchen device, which breaks our voice-and-tone rule. Its buttons there were 48px, below our 64px rule. And its labels were English only. All three are fixed. The device control is now called "Movement" in four languages.

### Turning a QA pass into bugfix specs

We ran adversarial "judge panel" reviews against the live app. One found that "Asha asked for help" stayed on the dashboard for two hours even after she pressed "I am fine". Another Kiro run, reconciling our older specs against the code, found something worse. A negated "I took it" ("nahi le li", "no la tomé", "nie wzięłam") still recorded the dose as taken. That is the one action that changes what the family believes.

Both became bugfix specs (`bugfix.md`: current behaviour, expected behaviour, unchanged behaviour, root cause, regression tests), and Kiro fixed both with tests in all four languages.

### A power for anyone building for older adults

We packaged what we learned as a Kiro power, `elder-voice-companion`. It has an elder-UX audit that measures a real page with Playwright (64px targets, 22px text, one primary action), a workflow to add a language with a culturally grounded persona and safety keywords, and the on-device voice activity counter that never records anyone. Kiro used it, through the Playwright MCP server, to audit our own kitchen screen.

## Design: the medium is the costume

Most Halloween apps wear the same costume: dark purple, scanlines and a dripping font. Ours is paper. The family's view is called "Paper day":
- The day is a row of die-cut tickets pinned down a fibre-textured strip.
- The toy house is shown close up.
- A "whole day" card shows the house on its hill, with the waking day drawn as one ribbon.

The spirit is a small faceless clay figure. Its face is drawn in code, so it can blink, talk and look worried. The scare is quiet: the house goes dark.

We made the look target first, three direction frames generated with FLUX.2-pro. We wrote the chosen one into `.kiro/steering/design-system.md`, then built to it and compared screenshots side by side.

> Screenshots to include: the family day strip at dusk, and the tablet asking "I took it".

## What we learned

- Write the alert rule as a sentence the family can edit ("Tell me if no voice is heard for 4 hours between 8:00 and 21:00"). That one choice changed the data model, the tests and the dashboard.
- Bounded Kiro runs with a required report beat long open-ended sessions. The reports told us what Kiro did not do as clearly as what it did.
- Ask Kiro to reconcile specs against the code after you build. It found our worst bug.
- A spooky idea can be gentle. The spirit watching the house is the alert system, and it is kind enough for a grandmother.

#Kiro #KiroweenHackathon26
