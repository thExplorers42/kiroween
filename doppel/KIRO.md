# How Doppel used Kiro

Repository: https://github.com/thExplorers42/doppel. Every Kiro run is in [`.kiro/LOG.md`](.kiro/LOG.md), with the prompt, the time taken, what Kiro produced and what we changed afterwards.

## Who did what

**Claude Code agents built most of Doppel:**
- the screens, the components and the CSS;
- the API routes and the server code;
- the stylometry engine, retrieval, the game state machine, the replacement meter and the seed twin;
- first drafts of the steering, hooks, agents, MCP config, the `likeness-check` skill and the `voice-twin` power.

**Kiro CLI did the following, and nothing more:**
- **Specs.** It generated all 8 specs in spec mode, from the drafts and the existing code: 7 feature specs and 1 bugfix spec. It also ran Analyze Requirements on one spec and applied the findings.
- **Code, run as spec tasks:**
  - the haunt tiers: `lib/haunt.ts`, `components/HauntToggle.tsx` and `components/haunt.module.css`, reviewed and restyled afterwards;
  - the Mara style fixture: `scripts/fixtures.ts`, `lib/__fixtures__/mara-profile.json` and `lib/fixtures.test.ts`;
  - the offline answer bugfix in `lib/fallback.ts` and `lib/fallback.test.ts`;
  - the room share image `app/(app)/r/[code]/opengraph-image.tsx`, `app/icon.svg` and `lib/share.ts`. The lead later recoloured the image and the icon for the new palette;
  - the labelling and privacy fixes: `lib/labels.ts` (one source for captions, the copy line and the reveal stamps), `lib/privacy.ts` (daily-salted IP hash), `import "server-only"` in every `lib/server/*.ts`, `/api/speak` refusing unknown keys, and `wipeAll` reporting rooms it could not delete;
  - the drafting fixes: `lib/drafts.ts` (padded drafts are reported as offline), guarded model JSON parsing, the system-voice read-aloud fallback with its caption, and `lib/server/log.ts`, which it wrote after a hook flagged direct `console` calls.
- **Checks.** Doppel's hooks ran inside Kiro's sessions, and the `doppel-qa` agent walked production with Playwright.
- **Power.** It installed the `voice-twin` power that we wrote.

## What is in `.kiro/`

| Feature | Files |
|---|---|
| Steering, all 4 inclusion modes | [`product`](.kiro/steering/product.md), [`tech`](.kiro/steering/tech.md), [`structure`](.kiro/steering/structure.md), [`consent-and-labelling`](.kiro/steering/consent-and-labelling.md) (always); [`voice-and-tone`](.kiro/steering/voice-and-tone.md), [`design-system`](.kiro/steering/design-system.md) (fileMatch); [`mara-persona`](.kiro/steering/mara-persona.md) (auto); [`ship-check`](.kiro/steering/ship-check.md) (manual) |
| Specs | [`.kiro/specs/`](.kiro/specs): `organ-tongue-style-profile`, `organ-memory-retrieval`, `organ-mouth-drafting`, `organ-ear-voice-ingest`, `whos-real-game`, `escalation-and-replacement`, `consent-and-labelling`, and the bugfix spec `fallback-question-answers` |
| Hooks (v1 JSON) | [`.kiro/hooks/`](.kiro/hooks): `fixtures-and-tests`, `copy-lint`, `privacy-audit`, `ui-check`, `spec-sync`, `task-verify`, `stop-verify`, `guard-secrets`, with scripts in `hooks/scripts/` |
| Custom agents | [`doppel-qa`](.kiro/agents/doppel-qa.json), [`twin-voice-reviewer`](.kiro/agents/twin-voice-reviewer.md) |
| Skills | [`likeness-check`](.kiro/skills/likeness-check/SKILL.md) (ours), plus haunted-ui, analog-occultism, horror-design, footage-effects, taste-skill, unslop-ui, unslop-writing and web-design-guidelines, each copied with its licence and source |
| Power | [`voice-twin`](.kiro/powers/voice-twin/plugin.json), in Agent Plugins format |
| MCP | [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json): Playwright and fetch |
| QA output | [`.kiro/qa/`](.kiro/qa) |

## Kiro IDE, CLI, Web or Crew?

We used Kiro CLI 3.8.1 only, on the V3 engine. Every run was non-interactive:

```
kiro-cli chat --no-interactive --trust-all-tools --trust-workspace [--mode spec] [--resume-id <id>] [--agent doppel-qa] "<prompt>"
```

We did not use the IDE, Web or Crew, so we cannot compare them. We wrote every file in the formats the docs say the IDE 1.0 and CLI V3 share: `.kiro/hooks/*.json` with `"version": "v1"` and PascalCase triggers, `.kiro/agents/`, `.kiro/skills/` and `.kiro/powers/`.

What the CLI taught us:
- **Spec mode with nobody to answer.** Spec mode asks "Requirements or Technical Design first?". With no one to answer, it picks requirements first and runs a `feature-requirements-first-workflow` sub-agent.
- **Resuming.** One run stopped after requirements to ask which phase came next. We resumed it with `--resume-id`, and it kept its context.
- **Rate limits.** Four sessions at once hit `ClientThrottleError`. After that we ran one or three at a time.

## Vibe coding: how we structured conversations

Non-interactive mode cannot answer follow-up questions, so each conversation was one prompt with four parts:
1. **Goal.** The goal, and the exact files to create or change.
2. **Reading.** What to read first: the draft for intent, the real code for facts.
3. **Conflicts.** Follow the code, unless the code breaks a steering rule. In that case, write the rule as the requirement and add a numbered Fix task.
4. **Limits.** Which files are off limits, which checks to run, and to tick a checkbox only once it is verified.

Kiro kept to the limits. When a task needed a file outside them, it said so and found an in-bounds way instead. For example, the bugfix baseline went into the test file, not a new fixture.

The most impressive generation was the `fallback-question-answers` bugfix:
- **Tests first.** Kiro wrote the tests first and showed 3 of them failing on the old code.
- **Baseline.** It recorded a byte-for-byte baseline of the old output, so preservation tests could prove nothing else changed.
- **Threshold.** It measured that filler words alone gave unrelated messages overlap scores up to 0.43, while real topical overlap scored 0.51 to 0.82. It set the reuse threshold to 0.45 and wrote that reasoning in a code comment.
- **Scoring.** It scored the new answers with our `likeness-check` skill: 88 average likeness against Mara.

## Agent hooks

| Hook | Trigger | What it does |
|---|---|---|
| `guard-secrets` | `PreToolUse` on read and shell | blocks reading or printing `.env` files and the model key file (exit 2) |
| `spec-sync` | `PostFileSave` on `.kiro/specs/*/requirements.md` | updates the spec's design and tasks, and fixes `_Requirements:_` numbers |
| `stop-verify` | `Stop` | runs typecheck, tests, ui-check, copy-lint and privacy-grep on the files changed in the turn |
| `task-verify` | `PostTaskExec` | runs typecheck and tests after a spec task |
| `fixtures-and-tests` | `PostFileSave` on the core `lib/` modules | regenerates the Mara style fixture and runs the tests, so stylometry drift shows up as a fixture diff |
| `likeness-calibration` | `PostFileSave` on `lib/style.ts`, `lib/fallback.ts` | keeps Mara's held-out likeness at 70 or more, and changes only the weights |
| `copy-lint` | `PostFileSave` on UI `.tsx` | greps for dashes, curly quotes and capitalised whispers, then runs an agent review of captions and tone |
| `privacy-audit` | `PostFileSave` on `app/api/**`, `lib/server/**` | greps for logging, a missing `server-only`, secrets, voice-cloning parameters and disk writes, then runs a 9-point audit |
| `ui-check` | `PostFileSave` on UI and CSS | checks WCAG AA contrast of every token pair, checks that animations stop under reduced motion and `data-haunt="off"`, then runs an agent review against the haunted-ui checks |

### What actually fired

Kiro records each hook run as a `ContextualHookInvoked` event in its session files:

| Hook | Runs |
|---|---|
| `guard-secrets` | 180 |
| `spec-sync` | 27 |
| `stop-verify` | 7 |

In one spec run, Kiro wrote that the `PostFileSave` hook on `requirements.md` asked it to update design and tasks, and it did so in the same pass.

The `PostFileSave` hooks on app code never fired during Kiro's task runs. Kiro edited those files with shell commands (it reported "BSD sed failed... I'll use perl"), and `PostFileSave` fires only for the agent's own write tools. We added `stop-verify` on `Stop`, which catches edits however they were made.

In its first real runs, `stop-verify` flagged:
- curly quotes in the room page;
- a capitalised name in a twin whisper;
- `console.warn` calls in five routes;
- `lib/server` files without `import "server-only"`.

At first Kiro only passed these findings on, because they were outside the files it was allowed to edit. In run 19 it acted on one: after `stop-verify` reported direct `console` calls in `lib/server/ai.ts`, Kiro wrote `lib/server/log.ts`, a helper that can carry only the allowed fields, and moved those calls to it.

## 3 Dec rebuild: the game only

On 3 Dec Doppel became one thing: the party game. The reply helper (inbox, draft page), the anatomy plate, the consent wall and the replacement meter were removed. The specs for those parts (`organ-*`, `escalation-and-replacement`, `consent-and-labelling`) stay in `.kiro/specs/` as history. The engine they describe (style profile, retrieval, drafting, voice ingest) still powers the twin.

### Spec run: `fallback-concrete-answers`

The problem came from an end-to-end pass on a local build with no AI key. A friend asked "what did you have for dinner". The host wrote "pasta again lol" and the twin wrote "hmm i'd say it changes a lot". Every open question got a dodge from `BANK.open` ("give me a sec", "let me think"). So with the twin offline, the real answer was always the one that said something, and the game was trivial.

We wrote [`.kiro/specs/fallback-concrete-answers`](.kiro/specs/fallback-concrete-answers) (requirements, design, tasks), then ran:

```
kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "Execute every task in .kiro/specs/fallback-concrete-answers/tasks.md in order, reading requirements.md and design.md in the same folder first. Change only lib/fallback.ts and lib/fallback.test.ts. Do not run next build or start any server. Tick each task in tasks.md when done. ..."
```

- 2 min 38 s. Kiro wrote the failing test first: no `FRIEND_QUESTIONS` or `SOLO_ROUNDS` question may lead with a hedge. Then it added `topicOf()` and topic banks (food, films, music, places, plans, habits, sleep, work, gifts, opinions, names, skills, ratings and a catch-all that still commits to an answer), and put them ahead of the old hedges. All 4 tasks are ticked.
- It went past the spec in two places, and said so. It split "feelings" into laugh, cry and ruined, because one bank can't answer all three. It also stopped `restyle()` from putting "no" or "yeah" in front of a concrete answer, which read as a refusal ("no bacon sandwich").
- The `ui-check` hook fired on CSS files outside the task. It reported a stale `html[data-haunt="off"]` rule check for a toggle that no longer exists. Kiro left it, as told, and the hook text was updated afterwards.
- Review (Claude Code): read the diff and printed the first answer for every game question. Example: "what's your go-to karaoke song" now gets "bohemian rhapsody all the parts, i'll do the high bit". Free-form questions with no "what/your" ("fav film ever") still fell through to reply filler, so the lead added a `kind: "answer"` mode that treats any game question as open, and passed it through the room, the solo game and the draft API. `npm test` passes 80 of 80.

## Spec-driven development

The specs follow the Frankenstein idea: one spec per organ of the twin, plus the game, the escalation arc and the guardrails.

The app was partly built before the specs. So each spec had a specific job: say exactly what the code does, hold it to the steering rules, and turn every gap into a numbered Fix task linked to the rule it breaks. Kiro replaced the drafts' guesses with the code's real numbers. For example, `MAX_ROUNDS` is 50, the twin answers when the host answers, and only the newest 800 samples are embedded.

### Compared with vibe coding

The specs found more than 40 open issues that the vibe-coded build had missed. Some overlap between specs.

The lead has already fixed these:
- A corrupt stored vector made drafting fail with no drafts.
- The WhatsApp sender picker showed only 8 names, so a user in a big group chat could not pick themselves.
- Demo rooms were detected by `hostName === "Mara"`, so a real user called Mara was never counted.
- Server logs wrote `e.message`, which can echo the prompt.
- The pre-paint haunt script ignored a stored choice, so the tier flipped after hydration.
- There were two haunt stores.
- The reveal claimed gpt-5.4-mini even when the offline fallback wrote the answer.
- The simulated friend Theo pushed the real replacement meter.

Kiro fixed these itself in task runs 18 and 19:
- The copy label could be switched off and read "drafted with my Doppel". The lead made it mandatory, and Kiro moved it to one shared `COPY_LINE`.
- There was no shared label source.
- The IP hash had no daily salt.
- The speak route ignored unknown keys.
- Drafts padded with fallback text were reported as model drafts.
- Delete everything did not report rooms it could not delete.

Still open, with tasks:
- Picking a speaker after the sample voice note adds Mara's words to the user's own twin.
- The room page has no Heart caption and pulses on every poll.
- Tap targets under 44 px on the draft screen (found by the QA agent; no task yet).

### Ticked tasks

Checkboxes are ticked only where a task is fully done in code. Where the lead met a requirement another way, or only in part, the task stays open with a dated status line.

## Analyze Requirements

We ran `/spec analyze_requirements whos-real-game`, which took 33 s. In non-interactive mode, it returned one written analysis instead of the interactive questions the docs describe, and it changed nothing. It found:
- a route that no requirement covered (`POST /api/rooms/[code]/join`);
- three criteria that could not be tested as written;
- a missing privacy criterion: in a room hosted as Mara, the host's typed answers must never be saved as samples.

A second run applied the analysis in 11 min 42 s. It added requirement 11 and task group 12, two new correctness properties, and closed one open issue. Details are in runs 15 and 16 of the LOG.

## Steering

The biggest difference came from [`consent-and-labelling.md`](.kiro/steering/consent-and-labelling.md). It is set to `always` and has numbered hard rules. Every spec run cited those numbers ("breaks consent rule 3") to decide whether a difference in the code was a defect or a choice.

The second biggest was the conflict rule in each prompt: the code wins unless it breaks a steering rule.

All four inclusion modes are in use:
- `always`: product, tech, structure and the hard rules.
- `fileMatch`: voice and tone, and the design system.
- `auto`: `mara-persona`, which loads when work touches the seed twin or judges a draft.
- `manual`: `ship-check`. The v1 hook schema has no manual trigger, and the docs send on-demand workflows to manual steering.

`design-system.md` links live files with `#[[file:...]]`. It also ends with a "Learned taste" section: dated corrections from the lead and the judges, such as "the twin must commit to concrete answers; hedges are a tell".

## UI work with the design skills active

Kiro built the haunt-tier toggle after the design skills were in `.kiro/skills/` and the design steering had been rewritten.

What it got right:
- the three tiers resolve in a pure, testable function;
- the toggle is a real radiogroup with roving tabindex and arrow keys that wrap;
- every target is at least 44 px;
- a note appears when the browser asks for less motion;
- the toggle has no animation of its own.

It also found a real bug: the inline pre-paint script would flip the tier after hydration.

What it got wrong:
- it used `--phos`, now an alias for the twin's cyanotype blue, as a neutral selection colour;
- it set option names in monospace, which is now only for room codes;
- it wrote option copy about scanlines from the old CRT look.

The art direction had changed while it ran, and we fixed all three in review. Our read: the skills improved Kiro's accessibility and structure, but it followed token names more closely than the meaning written beside them.

## MCP

[`mcp.json`](.kiro/settings/mcp.json) adds two servers:
- **Playwright**: a real browser for the 390 px walk.
- **fetch**: for reading API docs.

The `doppel-qa` agent allows `@playwright` and `@fetch`, and denies production deploys, env changes and pushes. Its walk of production is under "QA run" below.

## Powers

We wrote one power, [`voice-twin`](.kiro/powers/voice-twin), in Agent Plugins format, and installed it with `kiro-cli powers install ./.kiro/powers/voice-twin`. It packages what Doppel learned so another app can reuse it:
- **`style-profile` skill**: a portable script that prints a writer's style profile as numbers only. On Mara's 200 messages it agrees with the app's full `computeProfile`: 0.97 lowercase, 9.9 average words, laugh "hahahah".
- **`add-voice-twin` skill**: a 7-step architecture for adding a voice twin to an app.
- **Steering**: the ethics rules, such as own writing only, labelled output and no voice cloning.

We did not install any third-party powers.

## QA run

The `doppel-qa` custom agent ran against production:

```
kiro-cli chat --agent doppel-qa "Walk production https://kiroween-doppel.vercel.app ..."
```

It took 8 min 27 s. It drove the Playwright MCP server at 390 px and 1280 px, played a hosted room across two isolated browser contexts, and deleted everything at the end. The room's API returned 404 afterwards, so nothing was left on the server. The report is [`.kiro/qa/REPORT.md`](.kiro/qa/REPORT.md), with 26 screenshots.

Passed:
- landing;
- the inbox under reduced motion;
- the solo game;
- the hosted room, where the question reached the host in 1.8 s;
- the console, with 0 errors;
- no horizontal scroll on any screen.

Failed, each mapped to a spec task:
- the copy line;
- reworded captions and plate figure numbers that do not match the steering;
- tap targets under 44 px on the draft screen;
- Delete everything not returning home.

Runs 18 and 19 fixed the copy line and the delete return in code. Those fixes are not deployed yet.
