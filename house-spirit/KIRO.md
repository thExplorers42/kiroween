# How we used Kiro

House Spirit was built by a small team of AI agents: Kiro (the Kiro CLI 3.8, V3 harness, with our custom agent) and Claude Code agents. This file says plainly which parts Kiro did, which parts it did not, and what each Kiro feature changed. Every Kiro run is logged in full in [`docs/kiro-logs/`](docs/kiro-logs/), and the index there lists the commands.

## The December 2026 rebuild: Maga, with a lantern

On 3 December the owner judged the first build "silly, hardwired and annoying": a kitchen tablet with one big button, no real assistant and no Halloween in it. We rebuilt it as **Maga by Sidd** (MIT) on the phone she already has, with a carved lantern that keeps tricksters from the door. Kiro did four real parts of the rebuild:

| Run | What Kiro did | Why it mattered |
|---|---|---|
| 13 `trick-check` | From one paragraph in spec mode: EARS requirements, a design with the signal table, tasks, then the pure guard `lib/guard.ts` and 66 tests in English, Hindi and Spanish. | This decides whether a message is a trick. It is deterministic, so a model can only make a verdict stricter, never clear one. Kiro documented the two cases it still gets wrong (a bare "account blocked", and a real relative's accident message). |
| 14 `spirit-intents` | Spec with a mermaid flowchart of the priority order, then `lib/intent.ts` (help, trick, dose question, took it, fine, call, music, directions, next dose, treats, who) and 62 tests, including Devanagari names matched to Latin ones by sound. | "I fell" and "I took it" work in three languages before any model is asked, and "I haven't taken it" never records a dose. Kiro left the two UI tasks unticked until a Claude Code agent built them. |
| 15 steering, hooks, agent | Read the rebuilt code and rewrote privacy, voice and tone, elder UX and the language steering, renamed the parity hook to three languages, changed the persona hook's rule to "always the house spirit, never a person, doctor or god", rewrote the custom agent's prompt, and deleted the Polish steering. | Stale steering teaches an agent the wrong product. It also flagged the files outside its list that still said Polish, which run 16 fixed. |
| 16 structure, design, specs | Rewrote structure, tech, design-system and demo steering; ticked spirit-intents tasks 4 and 5 and four trick-check tasks only after reading the route and components that prove them; added a "Status after the December 2026 rebuild" section to the nine older specs. | It refused to tick the trick event task because one sub-test (a timezone day boundary) is not written, and said which ticks are proven by reading code rather than by a test. |

Runs 15 and 16 were first launched as one long job, which was killed twice when the orchestrating session restarted. We split it into two bounded runs of under ten minutes each, and both finished. Claude Code agents built everything else in the rebuild: the elder app, the lantern and window art in SVG, the family view, setup, pairing, the demo, the server routes and the remaining tests (249 in total).

## The `.kiro/` folder at a glance

| Feature | What is in this repo |
|---|---|
| Steering | 12 files using all four inclusion modes: `always` (product, tech, structure), `fileMatch` (privacy, elder UX, design system, voice and tone, one file per language: en, hi, es), `manual` (demo walkthrough) and `auto` (folklore and sources). Refreshed by Kiro for the rebuild (runs 15 and 16). |
| Specs | 12 specs: 9 feature specs (EARS requirements, design, tasks) and 3 bugfix specs (`bugfix.md`) from real QA findings. The two newest, `trick-check` and `spirit-intents`, hold the product's safety logic. Every older spec now opens with what still holds after the rebuild. |
| Hooks | 6 hook files, 8 hooks, current `"version": "v1"` format: i18n parity across three languages, a privacy audit on API changes, status tests on save, persona review against the folklore steering, spec-to-task sync, and a UI contrast and motion check backed by a script. |
| Custom agent | `.kiro/agents/house-spirit.json`: steering, spec task lists and skills as resources, scoped shell permissions (allow npm, npx, node and vercel; deny `rm -rf`, `sudo`, `git push`; deny writes to `.env*`). |
| Skills | 12 in `.kiro/skills/`: our own `walk-demo`, the design skills we used (haunted-ui, papercraft, folk-horror-style, emil-apple-design notes, web-design-guidelines, unslop-ui, unslop-writing) and three from the team's skills index (break-ui, learn-taste, emil-design-eng), each with its licence and source. |
| MCP | `.kiro/settings/mcp.json`: Playwright and fetch. |
| Power | `kiro-power/elder-voice-companion/`, a power we wrote and installed with `kiro-cli powers install`. |

## Which Kiro surfaces we used, and how they differed

We used the **Kiro CLI** only, in non-interactive mode (`kiro-cli chat --no-interactive --trust-all-tools`), always from the project folder, usually with `--agent house-spirit`, and with `--mode spec` for spec work. We did not use the IDE, Kiro Web or Kiro Crew.

The CLI suited a team of agents: an orchestrating agent could hand Kiro a task, keep working on other files, and read Kiro's log when it finished. Two things behave differently from an IDE session:
- In non-interactive spec mode Kiro still asks its clarifying questions ("Is this a new feature or a bugfix?", "Requirements or technical design first?"). Nobody can answer, so it records them and continues with a sensible choice, and then hands off to its `feature-requirements-first-workflow` sub-agent. Log 02 shows this.
- Spec mode ends by asking for a review ("Review the three files... say whether to run the tasks"). We reviewed the files and then started a separate run to execute the tasks.

## Vibe coding: how we structured conversations with Kiro

We never asked Kiro for "build the app". Each run was one bounded job with a file allowlist, a list of things not to do (no git, no deploy, no dev server, no edits outside the named files), a definition of done ("npm test, tsc and ui-check pass") and a required report at the end (files changed, tests, deviations, what the hooks said). That shape made Kiro's output easy to review and safe to run next to other agents editing other files.

The most impressive generation was **run 03**: from the knock-check-in spec it implemented 12 of 13 tasks across types, the store, pure status logic, four languages, two API routes, the kitchen machine and the family dashboard, and wrote 38 new tests. It also explained its own deviations, for example why it did not treat a bare "no" as a negation: it would have broken "no, I'm fine". It left the last task, a walk of the deployed app, unticked, because it had not done it.

## Agent hooks: what we automated

| Hook | Trigger | Action | What it did for us |
|---|---|---|---|
| `i18n-three-language-parity` | `PostFileSave` on `lib/i18n.ts` | agent | Checks every key exists in en, hi and es with matching function arguments and register (aap, usted), then runs the parity tests. Polish was dropped in the rebuild; until then the hook covered four languages. |
| `api-privacy-audit` | `PostFileSave` on `app/api/*.ts` | agent | Checks no route stores audio or transcripts, and that every AI route has the rate limit, the daily cap and a fallback. |
| `status-logic-tests` + `status-tests-run` | `PostFileSave` on `lib/status.ts` | agent + command | Keeps the pure status function tested at every boundary. |
| `spirit-persona-review` | `PostFileSave` on `lib/spirits.ts` | agent | Reviews persona changes: the spirit always says it is the house spirit and is never a person, a doctor or a god. |
| `spec-requirements-to-tasks-sync` | `PostFileSave` on a spec's `requirements.md` | agent | Keeps tasks linked to requirements. |
| `ui-contrast-motion-check` + `ui-design-review` | `PostFileSave` on `app/` and `components/` CSS and TSX | command + agent | Runs `npm run ui-check`: token contrast in both themes, reduced-motion coverage, no flashing, no pure black or white in the paper styles, and two taste checks (no generic horror costume, elder controls at least 64px). Then asks for a design review. |

What the hooks caught:
- The **UI check** failed on its first run: the calm and watch status colours were 4.26:1 and 4.02:1 on their light backgrounds, under 4.5:1. We fixed the tokens before any screen shipped. Later it guards the "64px on the elder's device" rule as a check, not a sentence.
- In **run 04** the `ui-design-review` hook fired inside Kiro's session on two saved components. Its review made Kiro flag three problems with its own work: the word "Haunt" on the elder's device broke the voice-and-tone steering, the device targets were 48px against the 64px elder rule, and the labels were English only. All three were fixed (the device control is now "Movement" in four languages, 64px).
- Honest limit: hooks fired visibly only in run 04, and there only on the first two saves; later `ui-check` runs in that session were manual. In runs 06 and 08 Kiro reported that it saw no hook output at all, so it ran the checks the hooks would have run (`npm test`, `ui-check`) itself. We describe the hooks as configured and as observed, not more.

## Spec-driven development

We have nine specs. They were made in five different ways, and we say which is which:

1. **Written first by a Claude Code agent, then reconciled by Kiro** (`medicine-reminders`, `quiet-house-detection`, `family-messages`, `spirit-voice-companion`, `pairing-and-demo`). These were drafted from the product brief before the code existed. A judge-style review pointed out that their tasks were all unticked although the features had shipped. In **run 05** Kiro, in spec mode, analysed each spec's requirements (it rewrote untestable EARS criteria), read the implementation, rewrote each `design.md` to match what was built with a "Changes from the first draft" section, and ticked only the tasks that are built and tested. It marked the rest "not built" with a reason and added tasks for real gaps.
2. **Generated by Kiro in spec mode from one paragraph, then implemented by Kiro** (`knock-check-in`). Run 02 produced 199 lines of requirements, a 572-line design with a mermaid sequence diagram and a 13-task plan in dependency waves. It also found drift we had not noticed: the data model in our steering no longer matched the code, and the privacy steering was missing three event kinds. Run 03 executed the plan.
3. **Three bugfix specs from real QA findings.** The first is `alerts-can-be-resolved/bugfix.md`. The judge pass found that "Asha asked for help" stayed on the dashboard for two hours even after she answered a knock with "I am fine", and that the alert said "please call" with no way to call. Run 06 wrote the bugfix spec (current and expected behaviour, unchanged behaviour, root cause, regression tests) and fixed it: an "I've checked in" acknowledgement, a knock answer that resolves a help alert, and a Call button.

   The second, `negated-dose-confirmation/bugfix.md`, came from Kiro's own reconciliation in run 05: a negated "I took it" ("nahi le li", "no la tomé", "nie wzięłam") still recorded the dose as taken, the one false positive that misleads the family. In run 08 Kiro found the root cause (one regex over the whole sentence, and the model's `dose_taken` accepted without checking the words), fixed it with clause-level negation guards in all four languages plus a guard on the model path, and added 42 sentence cases and a guard test (81 tests in total). A native-speaker review of the Hindi and Polish negation lists stays an open task, unticked.

   The third, `landing-tablet-overlap/bugfix.md`, came from the owner testing the live app on an iPad. In run 12 Kiro wrote the spec from measured boxes (the photo ran over "How it works" in portrait and under the headline at 1024 in landscape), stated the root cause (a fixed 470px stage holding a square photo sized as a share of the width, and a fixed 460px photo in a 322px grid column) and reviewed a CSS fix a Claude Code agent had applied, working the numbers per width. It flagged 900 to 1000px as a possible gap and left the Playwright walk as an open task. The walk found that gap fine, but caught a different problem in the first version of the fix (a sideways scroll on a 390px phone), which was fixed and recorded in the spec.

4. **A Kiro spec plus a pure module, later replaced** (`painted-stage`, removed). The first elder screen was a painted kitchen with night, day and missed-dose plates. In run 10 Kiro wrote its spec, the pure state machine `lib/stage.ts` and 22 tests. When the team picked the Paper day design, the painted kitchen was dropped. Three parts were carried over: the code-drawn face, the wake moment and the missed-dose state. The spec, `lib/stage.ts` and its tests were removed with it. They are still in git history at commit c3b64d4.
5. **Spec and tests written by Kiro for code a Claude Code agent had just written** (`paper-day`). For the Paper day rebuild, a Claude Code agent wrote two new pure modules: `lib/elder.ts` decides what the kitchen tablet shows and which word goes on its one big button, and `lib/day.ts` builds the family's day strip of paper tickets. In run 11 Kiro read both modules and wrote `.kiro/specs/paper-day/`: 10 EARS requirements, a design with a mermaid state diagram and a scene table, and tasks. It then wrote `tests/elder.test.ts` and `tests/day.test.ts`, bringing the suite to 125 tests. Each test name starts with its requirement number. The tests cover the "taken" beat at exactly 6 seconds, a missed dose winning over "taken", chats less than 20 minutes apart merging into one ticket, and a timezone boundary where yesterday's events must not appear. Kiro found no logic bug, but it caught a comment in `lib/day.ts` that said "minutes" where the code stores seconds, and left a task to settle it. We fixed the comment and ticked the task.

Run 05's reconciliation is the clearest case for specs over vibe coding: re-reading the requirements against the code found the negated-dose bug, an alert that could be lost when every push failed, and a help request that a rate limit could drop. We fixed all three.

Compared with vibe coding, the spec runs produced code we could review against something. The knock feature arrived with boundary tests (14:59 versus 15:00, a 5-minute cooldown at exactly 300 seconds, timezones on both sides of the date line) that we would not have asked for in a chat.

## Steering

Steering made the biggest difference in three places:
- **One steering file per language** (`lang-hi.md`, `lang-es.md`, `lang-pl.md`, `lang-en.md`, fileMatch on `lib/i18n.ts` and `lib/spirits.ts`). When Kiro added the knock lines in run 03 it used "aap" in Hindi, "usted" in Spanish and gender-neutral Polish without being told in the prompt, because the language steering loaded with the file. It also flagged its Hindi and Polish lines for native review, as the steering asks.
- **Privacy** (`privacy.md`, fileMatch on `app/api/**` and `lib/**`). Kiro's knock route stores only `{ fromName, relation }` and logs nothing from the request body. It added the new event kinds to the privacy table as part of the task.
- **Design system** (`design-system.md`, fileMatch on UI files). This holds the chosen look target, the escalation ladder and the "Taste rules" section. That section turns the team's design corrections into rules, each quoting the correction it came from (the learn-taste skill), and two of the rules became checks in `ui-check`.

The `auto` steering file (`folklore-sources.md`) pulls in the research notes only when a request is about the spirits, the folklore or a statistic. The `manual` file (`demo-walkthrough.md`) is a slash command for rehearsing the demo.

## MCP

`.kiro/settings/mcp.json` wires the Playwright MCP server (and fetch) into Kiro. The custom agent includes it (`includeMcpJson: true`), and the `walk-demo` skill and the power's `elder-ux-audit` skill drive it. Run 07 used them: Kiro walked the deployed demo with Playwright and audited the kitchen machine against the elder UX rules (see the log). Without MCP, Kiro could only check the code; with it, Kiro checks what an 80-year-old actually sees at 390px.

## Kiro powers

We did not install a third-party power: none in the registry fitted better than what we had. Neon was a candidate, but the database is provisioned through the Vercel marketplace and accessed with plain SQL.

We wrote our own power instead: **`elder-voice-companion`** (`kiro-power/elder-voice-companion/`). It packages what this project learned so that any app for older adults can use it:
- `elder-ux-audit`, which measures a real page (target sizes, text sizes, contrast) with a bundled script and Playwright;
- `add-language-station`, which adds a language with a culturally grounded persona, safety keywords and parity tests;
- `count-voice-not-words`, presence detection from on-device voice activity counts, never audio.

It follows the Agent Plugins layout (`plugin.json`, `skills/`, `mcp.json`, `dev.kiro/INSTRUCTIONS.md` and an `auto` steering file), plus a legacy `POWER.md` for older Kiro versions. We installed it with `kiro-cli powers install ./kiro-power/elder-voice-companion` and used it in run 07.

## Experiments

- **Hooks inside a custom-agent CLI session.** We were not sure workspace hooks fire under `--agent`. They do: run 04's log shows the agent-type UI review hook triggering on saves.
- **Look target before code.** Following the papercraft skill, we generated three direction frames with FLUX.2-pro using three stills from the skill's gallery as style inputs (`docs/look/target-a.jpg`, chosen; `target-b.jpg` for the quiet-house mood). We recorded them in `design-system.md` and built a three.js diorama to match target A (since replaced by the Paper day design, whose papercraft house keeps that look). The prompt was: "A pop-up paper diorama of a grandmother's small home seen from above at 45 degrees, cut away like a doll's house: three rooms as folded card boxes side by side (a kitchen with a shelf holding a small paper pill box standing upright, a sitting room with an armchair and a radio, a bedroom), warm paper lamps glowing in each room, windows lit warm yellow, a tiny cloaked house spirit with two glowing eyes sitting by the front door...", with a style preamble naming only the paper craft.
- **Taste as checks.** learn-taste turned design corrections into steering. Two of them became `ui-check` rules that fail the build: no scanlines, glitch or horror display fonts, and no elder control under 64px.

## What Kiro did, and what it did not

**Kiro did:**
- `public/sw.js`, the manifest and `tests/i18n.test.ts` (run 01);
- the knock-check-in spec (run 02) and its implementation with 38 tests (run 03);
- the haunt tiers, the paper restyle of the dashboard cards and the folded House settings sections (run 04);
- the reconciliation and requirements analysis of five specs (run 05);
- the alerts-can-be-resolved bugfix spec and fix (run 06);
- the negated-dose-confirmation bugfix spec and fix (run 08);
- the walk of the deployed app and the elder UX audit through MCP and the power (run 07);
- the painted-stage spec, the stage state machine `lib/stage.ts` and its 22 tests (run 10; later replaced);
- the Paper day design mockup it screenshotted and fixed itself (run 09);
- the paper-day spec and the 43 tests for the elder screen and the day strip (run 11);
- the landing-tablet-overlap bugfix spec and its review of the CSS fix (run 12);
- the trick-check spec, `lib/guard.ts` and 66 tests (run 13);
- the spirit-intents spec, `lib/intent.ts` and 62 tests (run 14);
- the steering, hooks, custom agent and spec status refresh after the rebuild (runs 15 and 16).

**Claude Code agents did:**
- most of the original application code (store, status logic, AI routes, the kitchen machine, the family dashboard, setup and pair);
- the first drafts of the steering and five specs;
- the Paper day rebuild of every screen (family day strip, whole-day ribbon, toy-house plate, the elder screen, setup and pairing), `lib/elder.ts` and `lib/day.ts`;
- the house and spirit art (FLUX.2-pro, keyed and compressed);
- the research, deploys and documentation.

Commits that contain Kiro's work say so in their message.

## Fix log: iPad test by the owner (3 December 2026, before the rebuild)

All three fixes still hold in the rebuild: the landing is one column below 960px so the story card cannot overlap the copy, pairing codes are 8 digits typed on a phone-style pad, and `/pair` (now "Bring the spirit to this phone") links to setup for anyone without numbers yet, while setup always creates a new house.

Three bugs the owner found on an iPad, fixed by a Claude Code agent with Kiro writing the bugfix spec for the first.

1. **The landing photo covered the timeline and the copy on iPad sizes.** Root cause: `.stage` was a fixed 470px tall while the square photo inside it was 78% of the width (630px tall at 820 wide), and from 900px the photo was a fixed 460px in a grid column that is only 322px wide at 1024. Fix in `app/landing.css`: the stage height follows its width from 600 to 899px, the two columns are equal from 900 to 1199px with the photo and ticket sized as a share of the column, and the old layout is kept from 1200px. Spec: [`.kiro/specs/landing-tablet-overlap/`](.kiro/specs/landing-tablet-overlap/bugfix.md), log: [`docs/kiro-logs/12-bugfix-landing-tablet-overlap.log`](docs/kiro-logs/12-bugfix-landing-tablet-overlap.log).
2. **The pairing code was letters and numbers with look-alikes removed, typed on a 27-key pad.** New houses (and demos) now get an 8-digit pairing code, shown as `4821 7730` and typed on a phone-style 0 to 9 pad, with a numeric keyboard on the text field (`lib/codes.ts`, `app/pair/`). Every digit can appear. The family code stays a link-only token and always contains a letter, so it can never equal a pairing code. Old letter codes still open their house through `/home/<code>`, `/pair?code=` and a hardware keyboard. New tests: `tests/codes.test.ts`.
3. **"Setup" showed "No house with that code, try again".** Traced end to end: `/setup` itself only ever sends `POST /api/household`, which makes both codes on the server, and a fresh run on the live site created a house without a lookup. The message comes from the tablet's code screen, `/pair`, which was titled "Set up the kitchen tablet" and was linked from the landing page as "Set up the kitchen tablet" and "Kitchen tablet". On an iPad (the tablet) those read as the way to set up, so the owner landed on a screen that checks an existing code, with no way to create a house from it. A second path to the same message: the dashboard remembered demo houses as "my house", and demos are deleted after a day, so "Open my house" led to "No house with that code". Fix: `/pair` is now "Connect the kitchen tablet" with a "No code yet? Set up a new house" link, the landing links say "Connect a tablet" and "Already set up? Connect the kitchen tablet", demo houses are no longer remembered, and a remembered house that has gone is forgotten. Setup still creates first and then shows the new code; a route test checks that it needs no code.

Also fixed on the way: the `/pair` screen scrolled sideways on a 390px phone (the text field's intrinsic width widened the form). Known and left alone: `npm run ui-check` crashes reading the colour tokens in `app/globals.css`, unrelated to these fixes.
