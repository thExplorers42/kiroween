# How we used Kiro

The House Spirit was built by a small team of AI agents: Kiro (the Kiro CLI 3.8, V3 harness, with our custom agent) and Claude Code agents. This file says plainly which parts Kiro did, which parts it did not, and what each Kiro feature changed. Every Kiro run is logged in full in [`docs/kiro-logs/`](docs/kiro-logs/), and the index there lists the commands.

## The `.kiro/` folder at a glance

| Feature | What is in this repo |
|---|---|
| Steering | 13 files using all four inclusion modes: `always` (product, tech, structure), `fileMatch` (privacy, elder UX, design system, voice and tone, one file per language), `manual` (demo walkthrough) and `auto` (folklore and sources). Live `#[[file:...]]` references to `lib/types.ts`, `.env.example` and the research notes. |
| Specs | 8 specs: 6 feature specs (EARS requirements, design, tasks) and 2 bugfix specs (`bugfix.md`), both from real QA findings. |
| Hooks | 6 hook files, 8 hooks, current `"version": "v1"` format: i18n parity across four languages, a privacy audit on API changes, status tests on save, persona review against the folklore steering, spec-to-task sync, and a UI contrast and motion check backed by a script. |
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
| `i18n-four-language-parity` | `PostFileSave` on `lib/i18n.ts` | agent | Checks every key exists in en, hi, es and pl with matching placeholders and register (aap, usted, formal Polish), then runs the parity tests. |
| `api-privacy-audit` | `PostFileSave` on `app/api/*.ts` | agent | Checks no route stores audio or transcripts, and that every AI route has the rate limit, the daily cap and a fallback. |
| `status-logic-tests` + `status-tests-run` | `PostFileSave` on `lib/status.ts` | agent + command | Keeps the pure status function tested at every boundary. |
| `spirit-persona-review` | `PostFileSave` on `lib/spirits.ts` | agent | Reviews persona changes against the folklore steering. The Rakhwala must never claim to be a deity. |
| `spec-requirements-to-tasks-sync` | `PostFileSave` on a spec's `requirements.md` | agent | Keeps tasks linked to requirements. |
| `ui-contrast-motion-check` + `ui-design-review` | `PostFileSave` on `app/` and `components/` CSS and TSX | command + agent | Runs `npm run ui-check`: token contrast in both themes, reduced-motion coverage, no flashing, no pure black or white in the paper styles, and two taste checks (no generic horror costume, elder controls at least 64px). Then asks for a design review. |

What the hooks caught:
- The **UI check** failed on its first run: the calm and watch status colours were 4.26:1 and 4.02:1 on their light backgrounds, under 4.5:1. We fixed the tokens before any screen shipped. Later it guards the "64px on the elder's device" rule as a check, not a sentence.
- In **run 04** the `ui-design-review` hook fired inside Kiro's session on two saved components. Its review made Kiro flag three problems with its own work: the word "Haunt" on the elder's device broke the voice-and-tone steering, the device targets were 48px against the 64px elder rule, and the labels were English only. All three were fixed (the device control is now "Movement" in four languages, 64px).
- Honest limit: hooks fired visibly only in run 04, and there only on the first two saves; later `ui-check` runs in that session were manual. In runs 06 and 08 Kiro reported that it saw no hook output at all, so it ran the checks the hooks would have run (`npm test`, `ui-check`) itself. We describe the hooks as configured and as observed, not more.

## Spec-driven development

We have nine specs. They were made in four different ways, and we say which is which:

1. **Written first by a Claude Code agent, then reconciled by Kiro** (`medicine-reminders`, `quiet-house-detection`, `family-messages`, `spirit-voice-companion`, `pairing-and-demo`). These were drafted from the product brief before the code existed. A judge-style review pointed out that their tasks were all unticked although the features had shipped. In **run 05** Kiro, in spec mode, analysed each spec's requirements (it rewrote untestable EARS criteria), read the implementation, rewrote each `design.md` to match what was built with a "Changes from the first draft" section, and ticked only the tasks that are built and tested. It marked the rest "not built" with a reason and added tasks for real gaps.
2. **Generated by Kiro in spec mode from one paragraph, then implemented by Kiro** (`knock-check-in`). Run 02 produced 199 lines of requirements, a 572-line design with a mermaid sequence diagram and a 13-task plan in dependency waves. It also found drift we had not noticed: the data model in our steering no longer matched the code, and the privacy steering was missing three event kinds. Run 03 executed the plan.
3. **Two bugfix specs from real QA findings.** The first is `alerts-can-be-resolved/bugfix.md`. The judge pass found that "Asha asked for help" stayed on the dashboard for two hours even after she answered a knock with "I am fine", and that the alert said "please call" with no way to call. Run 06 wrote the bugfix spec (current and expected behaviour, unchanged behaviour, root cause, regression tests) and fixed it: an "I've checked in" acknowledgement, a knock answer that resolves a help alert, and a Call button.

   The second, `negated-dose-confirmation/bugfix.md`, came from Kiro's own reconciliation in run 05: a negated "I took it" ("nahi le li", "no la tomé", "nie wzięłam") still recorded the dose as taken, the one false positive that misleads the family. In run 08 Kiro found the root cause (one regex over the whole sentence, and the model's `dose_taken` accepted without checking the words), fixed it with clause-level negation guards in all four languages plus a guard on the model path, and added 42 sentence cases and a guard test (81 tests in total). A native-speaker review of the Hindi and Polish negation lists stays an open task, unticked.

4. **A Kiro spec plus a pure module, wired up by a Claude Code agent** (`painted-stage`). The kitchen machine got a painted kitchen behind it (night and day plates, a "missed dose" plate, Hob as a paper cut-out with a code-drawn face, a spotlight). Before any drawing code, run 10 asked Kiro for a spec of the state machine that decides what the kitchen shows (night, waking, greeting, reminder, missed, quiet, taken, messages, knock, idle), with the exact function signature and the rules in priority order. Kiro wrote `requirements.md` (EARS), `design.md` (a mermaid state diagram), `tasks.md`, the pure function `lib/stage.ts` (no imports, no clock, time is passed in) and `tests/stage.test.ts` (22 tests; 103 in the suite), then re-read its own spec and fixed three cross-reference errors in it. The React side (`components/stage/KitchenScene.tsx`, tasks 4 and 5) was written by a Claude Code agent against that function, which is why the tasks say so. Because every decision lives in one tested function, the scene can only show "taken" when the server confirmed a dose, and a missed dose always wins over the "taken" beat.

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
- **Look target before code.** Following the papercraft skill, we generated three direction frames with FLUX.2-pro using three stills from the skill's gallery as style inputs (`docs/look/target-a.jpg`, chosen; `target-b.jpg` for the quiet-house mood). We recorded them in `design-system.md` and built the three.js diorama to match target A. The prompt was: "A pop-up paper diorama of a grandmother's small home seen from above at 45 degrees, cut away like a doll's house: three rooms as folded card boxes side by side (a kitchen with a shelf holding a small paper pill box standing upright, a sitting room with an armchair and a radio, a bedroom), warm paper lamps glowing in each room, windows lit warm yellow, a tiny cloaked house spirit with two glowing eyes sitting by the front door...", with a style preamble naming only the paper craft.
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
- the painted-stage spec, the stage state machine `lib/stage.ts` and its 22 tests (run 10).

**Claude Code agents did:**
- most of the original application code (store, status logic, AI routes, the kitchen machine, the family dashboard, setup and pair);
- the first drafts of the steering and five specs;
- the three.js papercraft diorama and the four paper-cut spirits;
- the research, deploys and documentation.

Commits that contain Kiro's work say so in their message.
