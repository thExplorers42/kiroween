# How Feed It used Kiro

This is the account of what Kiro did on Feed It and what it did not do. Feed It was built by two agents. Claude Code wrote most of the app and the first drafts of the `.kiro/` folder. Kiro CLI 3.8.1 ran eleven logged sessions. They wrote tests, a screen, a bugfix spec and its fix, a skill, a power, two spec-drift fixes, and a full reconciliation of the steering and specs against the code. The last three wrote a whole feature spec (`care-net-gaps`) in spec mode, executed it test-first, and fixed a flaw Kiro found in its own spec. The eleventh wrote and built the `camera-line` spec: the camera, offline and service-worker layer under the new first screen.

Every Kiro session was started with [docs/kiro-logs/run.sh](docs/kiro-logs/run.sh), which runs `kiro-cli chat --no-interactive --trust-all-tools` and saves the prompt, the tool calls, Kiro's final summary and the exit code to a numbered log. All eleven runs exited 0. Runs 01-07 ran on 2 December 2026 between 06:33 and 07:05 UTC, runs 08-10 between 07:53 and 08:01 UTC, after an adversarial judge review, and run 11 ended at 21:36 UTC the same day.

## Who did what

### Built or executed by Kiro CLI

| Log | What Kiro did | Files it produced or changed |
|---|---|---|
| [01-property-tests.log](docs/kiro-logs/01-property-tests.log) | Ran as the `morsel-keeper` custom agent. Wrote fast-check property tests for hunger, balance, care and corrections from the spec design docs. Reported six places where the code broke a steering rule instead of changing the code. | `src/lib/hunger.test.ts`, `balance.test.ts`, `care.test.ts`, `corrections.test.ts` |
| [02-history-screen.log](docs/kiro-logs/02-history-screen.log) | Built the History screen from task 8 of the meal-capture spec. Ran in parallel with run 01. | `src/screens/History.tsx`, `src/screens/History.css` |
| [03-bugfix-spec.log](docs/kiro-logs/03-bugfix-spec.log) | Spec mode. Wrote the bugfix spec for the three bugs its own tests found. Used Kiro's `bugfix-workflow` sub-agent three times. Changed no code. | `.kiro/specs/corrections-honesty-guard/` |
| [04-bugfix-execute.log](docs/kiro-logs/04-bugfix-execute.log) | Executed every task in that bugfix spec: exploration tests first, preservation tests second, then the fix. Ticked the checkboxes. | `src/lib/corrections.ts`, `balance.ts`, `types.ts`, `src/copy.ts`, `src/components/ItemEditor.tsx`, tests |
| [05-skill-and-power.log](docs/kiro-logs/05-skill-and-power.log) | Read the Kiro skills and powers docs, then wrote a project skill and a reusable power. | `.kiro/skills/add-sample-plate/`, `powers/honest-pet/` |
| [06-care-links-and-peckish.log](docs/kiro-logs/06-care-links-and-peckish.log) | Fixed two drifts between spec and code: moved the helpline links into one `CARE_LINKS` constant, and wrote the "peckish is cosmetic" rule into the spec, the steering and four new tests. Fixed a flaky float test it found on the way. | `src/lib/care.ts`, `hunger.ts`, `copy.ts`, tests, `morsel-honesty-hunger` spec, `creature-rules.md` |
| [07-reconcile-steering-specs-hooks.log](docs/kiro-logs/07-reconcile-steering-specs-hooks.log) | Rewrote the steering and all six specs to match the code, audited every task checkbox, and fixed five hook files, the agent config and a hook script. Touched nothing in `src/` or `api/`. | `.kiro/**`, `scripts/hook-honesty-tests.mjs` |
| [08-care-net-spec.log](docs/kiro-logs/08-care-net-spec.log) | Spec mode (`--mode spec`). Wrote a new feature spec for two safety gaps a judge review found: the care note missed people who stop logging, and a brand-new user saw Morsel "peckish". Six EARS requirements, ten correctness properties, test-first tasks. Changed no code, and listed the steering lines the change would make false. | `.kiro/specs/care-net-gaps/` |
| [09-care-net-execute.log](docs/kiro-logs/09-care-net-execute.log) | Ran as `morsel-keeper`. Executed tasks 1-5: wrote the property tests, recorded the 23 that failed on the old code, then fixed `care.ts` and `hunger.ts`. 112 tests green. Reported a conflict in its own spec: one meal after a long break could switch the care note on. | `src/lib/care.ts`, `hunger.ts`, `care.test.ts`, `hunger.test.ts`, `logic.test.ts`, `tasks.md` |
| [11-camera-line-spec-and-build.log](docs/kiro-logs/11-camera-line-spec-and-build.log) | Wrote the [camera-line](.kiro/specs/camera-line/requirements.md) spec (7 EARS requirements, design, tasks), then built it test-first: the `useCamera` hook (permission denied, no camera, tab in the background, StrictMode and unmount races, capture), the offline helpers and the service worker. 77 new tests, including one that loads `public/sw.js` in a `node:vm` sandbox and proves its caching rules match the TypeScript ones. Left the four in-browser checks unticked because it couldn't run a browser. | `src/lib/camera.ts`, `offline.ts`, their tests, `public/sw.js`, `.kiro/specs/camera-line/` |
| [10-care-net-reconcile.log](docs/kiro-logs/10-care-net-reconcile.log) | Fixed that conflict test-first (3 tests failed before the fix), then did task 6: brought `safety.md`, `creature-rules.md`, the `care-and-safety` spec and the `morsel-keeper` prompt in line with the shipped rule. 114 tests green. | `src/lib/care.ts`, `care.test.ts`, `.kiro/specs/**`, `.kiro/steering/safety.md`, `creature-rules.md`, `.kiro/agents/morsel-keeper.json` |

### Written by Claude Code, then checked or reconciled by Kiro

- The app itself: `src/` (except the files in the table above), `api/analyze.ts`, the Camera line screens that sit on Kiro's camera hook, the clay Morsel art (FLUX.2-pro character sheet and poses, cut out and art-directed; scripts in `scripts/art/`), the eat animation and the bite masks.
- The first drafts of all eight steering files and the five feature specs (`meal-capture-analysis`, `morsel-honesty-hunger`, `care-and-safety`, `corrections-memory`, `demo-mode`). They were committed in the first commit. No Kiro log shows them being generated. Kiro rewrote them in run 07 to match the code, and run 06 edited the hunger spec and `creature-rules.md`.
- All seven hook files and the two hook scripts. Kiro fixed five of the hook files and `hook-honesty-tests.mjs` in run 07.
- The `morsel-keeper` agent config and `.kiro/settings/mcp.json`. Kiro fixed the agent config in run 07.
- Six reference skills copied into `.kiro/skills/` for the visual redesign: `animate`, `haunted-ui`, `mascot-puppet-horror`, `mobile-native`, `stop-motion-craft-style`, `web-design-guidelines`. Each has a `SOURCE.txt` with its origin. Kiro did not write or run these.
- One edit to Kiro's bugfix spec. The note at the bottom of [bugfix.md](.kiro/specs/corrections-honesty-guard/bugfix.md) says Claude Code amended criterion 2.1 after Kiro's own run 04 summary pointed out that the name-only path still copied the remembered portion text.
- The `seenKcal` honesty model in commit `d8dc112` (portion chips and removed items count as honest). Claude Code changed the code. Kiro then rewrote the steering and specs to describe it in run 07.

The commit messages say which parts came from Kiro. Commit `006b393` says "Kiro CLI wrote the property tests (morsel-keeper agent), the History screen, and the corrections-honesty-guard bugfix spec and fix".

## Which Kiro did we use: IDE, CLI, Web or Crew?

Only Kiro CLI 3.8.1, in non-interactive mode. We did not use the Kiro IDE, Kiro Web or Kiro Crew, so we cannot compare them.

The CLI fit the way the project was built. Claude Code was already driving the build from a terminal. Kiro CLI could take one task at a time from a shell script and leave a plain-text log for each one. Runs 01 and 02 ran at the same time on different files.

## Vibe coding: how did we structure conversations with Kiro?

Each conversation was one long prompt and one answer. There was no back-and-forth chat. Every prompt had the same parts:

1. The task, pointing at a spec task where one existed ("task 8 (the History half)" in run 02).
2. The files to read first, including the steering.
3. Limits on what to touch ("Do not edit any other file", "Only edit files under .kiro/ and scripts/hook-*.mjs; do not change app code").
4. A check to run before finishing (`npx vitest run`, `npx tsc --noEmit -p .`).
5. A request for a summary, and to report rule conflicts instead of fixing them silently.

Run 02 was a plain vibe-mode task. Kiro's session record lists its agent mode as `vibe`. It built the History screen in 31 seconds (06:34:21 to 06:34:52) and said what it had not checked:

> I haven't run it in a browser, so the layout at 390px is unchecked. I also didn't read the steering files in full, so the tone, design and safety wording is unchecked beyond the rules in your request.

The most impressive generation was the bugfix work in runs 03 and 04. Kiro wrote the bug conditions as checkable properties, then wrote tests that failed on the unfixed code before it changed anything. It recorded the counterexamples in [tasks.md](.kiro/specs/corrections-honesty-guard/tasks.md):

> **Result (run before any fix):** 8 new tests failed as intended. C1: applied kcal 220 with `remembered: true` for model 380 (hunger link: 220 < 228).

## Agent hooks: what did we automate, and what did they catch?

There are seven hook files with eight hooks in [.kiro/hooks/](.kiro/hooks). Claude Code wrote them. Kiro fixed several in run 07.

| Hook | Trigger | Action | What it does |
|---|---|---|---|
| `morsel-status` in [session-context.json](.kiro/hooks/session-context.json) | `SessionStart` | command | Runs the test suite and tells the agent whether it starts on a green baseline. |
| `honesty-tests-run` in [honesty-tests.json](.kiro/hooks/honesty-tests.json) | `PostFileSave`, matcher `src/lib/(hunger\|balance\|care\|corrections)\.ts$` | command | Runs the suite when honesty logic is saved. Exit 1 hands the failure back to the agent. |
| `honesty-tests-after-write` in [honesty-tests.json](.kiro/hooks/honesty-tests.json) | `PostToolUse`, matcher `write` | command | The same test run, attached to the CLI's write tool. The script skips files outside the honesty logic. |
| `lib-tests` in [honesty-tests.json](.kiro/hooks/honesty-tests.json) | `PostFileSave` on `day.ts` or `image.ts` | agent | Asks the agent to add boundary tests. |
| [copy-guard](.kiro/hooks/copy-guard.json) | `PreToolUse`, matcher `write` | command | [scripts/hook-copy-guard.mjs](scripts/hook-copy-guard.mjs) scans text bound for `src/copy.ts`, screens or components for banned framing such as "streak", "burn it off" or praise for eating under target, and blocks the write with exit 2. |
| [copy-tone-lint](.kiro/hooks/copy-tone-lint.json) | `PostFileSave` on `src/copy.ts` | agent | Reviews changed strings against `tone.md`, `safety.md` and `creature-rules.md`. |
| [api-guard-check](.kiro/hooks/api-guard-check.json) | `PostFileSave` on `api/*.ts` | agent | Checks the serverless function for logged secrets, the origin check, rate limits and the offline fallback. |
| [spec-tasks-sync](.kiro/hooks/spec-tasks-sync.json) | `PostFileSave` on `.kiro/specs/*/requirements.md` | agent | Makes `tasks.md` cover every acceptance criterion. |
| [task-done-check](.kiro/hooks/task-done-check.json) | `PostTaskExec` | command | Typechecks and runs the tests after a spec task. |

### What actually fired

The deterministic hooks write a line to [docs/kiro-logs/hook-events.log](docs/kiro-logs/hook-events.log). It has four lines:

```
2026-12-02T06:48:18.386Z SessionStart  -> PASS Tests  84 passed (84)
2026-12-02T06:52:38.875Z SessionStart  -> PASS Tests  89 passed (89)
2026-12-02T07:57:19.559Z SessionStart  -> PASS Tests  93 passed (93)
2026-12-02T07:59:23.492Z SessionStart  -> PASS Tests  112 passed (112)
```

These are the starts of runs 06, 07, 09 and 10. The count climbing from 93 to 112 between runs 09 and 10 is Kiro's own new care-net tests. Run 08 (spec mode) left no line, and we have not worked out why. Kiro reported the first one in [06-care-links-and-peckish.log](docs/kiro-logs/06-care-links-and-peckish.log):

> The only hook output I saw was the session-start message: "Honesty suite green (Tests 84 passed (84))". It matched my own run before any edits, which also gave 84 passing.

Kiro's local session record for run 07 (in `~/.kiro/sessions/`, not committed) shows more:

- `copy-guard` ran before each of the 9 file writes. All 9 went to `.kiro/` files, so it allowed them.
- `honesty-tests-after-write` ran after the same 9 writes and skipped them for the same reason. That is why they left no line in `hook-events.log`.
- `spec-tasks-sync` fired at 07:00:00 UTC, right after Kiro rewrote `.kiro/specs/morsel-honesty-hunger/requirements.md`. The run 07 log shows Kiro acting on it: "I'll add the requirement references that task 1 and task 2 don't cover yet, which is what the hook asked for." Kiro then rewrote that spec's `tasks.md`.

### What the hooks did not catch, and why

- In runs 04 and 06, Kiro changed `src/lib/` files with shell commands, not with its write tool. Write-triggered hooks do not see shell edits, so `honesty-tests-after-write` never ran on those changes. Kiro ran the tests itself each time.
- `copy-guard` never blocked a Kiro write during a logged run. An earlier commit (`ac49963`) had a third line in `hook-events.log`: `06:50:29Z PreToolUse copy-guard src/copy.ts -> BLOCKED (streak pressure, praise for eating under target)`. That time falls between runs 06 and 07, no Kiro session covers it, and the line is no longer in the file. We cannot show that Kiro caused it, so we do not count it.
- `copy-tone-lint`, `api-guard-check`, `lib-tests` and `task-done-check` have no recorded firing. Run 04 executed spec tasks, but its log shows no `task-done-check` output, so we have not confirmed that `PostTaskExec` is the right trigger name for the CLI.

The hooks improved the process in two concrete ways. The session-start hook gave every run a known baseline (84 tests at run 06, 89 at run 07). The `spec-tasks-sync` hook made Kiro keep `tasks.md` in step with a requirements file it had just rewritten, without that being in the prompt.

## Spec-driven development: how were the specs structured, and did it help?

There are six specs in [.kiro/specs/](.kiro/specs):

| Spec | Kind | Tasks ticked / open after Kiro's run 07 audit |
|---|---|---|
| [meal-capture-analysis](.kiro/specs/meal-capture-analysis/requirements.md) | feature | 5 / 33 |
| [morsel-honesty-hunger](.kiro/specs/morsel-honesty-hunger/requirements.md) | feature | 14 / 17 |
| [care-and-safety](.kiro/specs/care-and-safety/requirements.md) | feature | 4 / 17 |
| [corrections-memory](.kiro/specs/corrections-memory/requirements.md) | feature | 9 / 8 |
| [demo-mode](.kiro/specs/demo-mode/requirements.md) | feature | 4 / 11 |
| [corrections-honesty-guard](.kiro/specs/corrections-honesty-guard/bugfix.md) | bugfix | 7 / 0 |

The tallies are leaf sub-tasks, from Kiro's table at the end of run 07. Many tasks stay open because the repo has no component, browser or API tests, and Kiro's audit rule was strict: "`[x]` means implemented in the code and covered by an automated test".

Each feature spec has `requirements.md` with user stories and EARS criteria, `design.md` with the data model, algorithm, a mermaid sequence, error handling, testing strategy and numbered correctness properties, and `tasks.md` with checkbox tasks that end in a `_Requirements:` line. An example from [morsel-honesty-hunger/requirements.md](.kiro/specs/morsel-honesty-hunger/requirements.md):

> 9. THE SYSTEM SHALL NOT use the day's total kcal, the number of meals, the daily target, or time since last meal as inputs to the hunger level or to bites.

### The bugfix spec

[corrections-honesty-guard](.kiro/specs/corrections-honesty-guard/) is the one spec Kiro generated in spec mode (its `.config.kiro` says `"specType": "bugfix"`). The chain went like this:

1. In run 01, Kiro's property tests found that `applyCorrections` copied a remembered kcal with no honesty check. Kiro reported it and encoded it as a test expected to fail: "I encoded this as `it.fails('R1…')`."
2. In run 03, Kiro wrote [bugfix.md](.kiro/specs/corrections-honesty-guard/bugfix.md) (current, expected and unchanged behaviour), [design.md](.kiro/specs/corrections-honesty-guard/design.md) and [tasks.md](.kiro/specs/corrections-honesty-guard/tasks.md). Its format check passed: "The format validator reports no errors on the three files."
3. In run 04, Kiro ran every task. The exploration tests failed first, the preservation tests passed on the old code, then the fix made everything pass at 84 tests.

The bug mattered for safety. A remembered low number could push a fresh meal under the 60% honesty line, so Morsel would get hungry without the user editing anything, and the app would quietly teach people to shave portions.

### Compared with vibe coding

The vibe-mode History screen (run 02) was fast and correct for what it was asked, but Kiro said itself that it had not read the steering in full. The spec-driven bugfix took longer (runs 03 and 04, about 6 minutes in total) and produced a stronger result: the bug conditions became tests, the tests failed for the right reason before the fix, and the spec records the counterexamples. Specs also made drift visible. Run 07 found that the demo-mode spec described a `?demo=1` flag, a separate store and a Capture screen that never existed, and rewrote it.

### A full feature, spec to shipped code (runs 08-10)

After a fresh judge panel reviewed the live app, two of its findings were safety gaps in pure logic, which is exactly what Kiro had been good at. We gave them to Kiro as a feature, not a patch:

- **The gaps:** the care note counted only days with logs, so someone who stopped logging (a classic warning sign) never saw it, and its 1000 kcal line ignored the person's Daily fuel. Separately, `moodFor` treated "never logged" as "a long time since the last meal", so a brand-new user met a peckish Morsel.
- **Run 08 (spec mode)** wrote [care-net-gaps](.kiro/specs/care-net-gaps/requirements.md). Two of its properties: "for any meals and settings, eating more on a day never makes that day count as low" and "with zero meals and zero photos, `moodFor` is content at any hour outside sleep hours".
- **Run 09** executed it as `morsel-keeper`, test-first. On the old code, P9 failed with `moodFor(0, [], [], 2026-10-31 14:30)` returning `peckish`.
- **Then Kiro caught its own mistake.** Run 09 reported that two of its requirements conflicted: "Take a user whose only log is 8 days ago. A new meal yesterday switches the net on and gives up to 4 low days." So someone coming back after a break would be greeted with a care note about the break. We agreed, and run 10 changed the rule so empty days count only from the earliest log in the last 7 days. It wrote a failing example first ("only log 8 days ago plus one meal yesterday => no low days"), which returned three break days on the old code.

That loop of spec, failing properties, fix, self-review, and a second spec revision is the clearest evidence in this repo that spec-driven work caught something a one-shot vibe prompt would have shipped.

### The camera under the new first screen (run 11)

The owner picked a new direction: screen one is the camera, and today's photos hang on a clothesline. The risky part of that is not the layout, it's the browser plumbing: camera permission, a laptop with no webcam, plain http, the tab going to the background with the camera light still on, React mounting twice in development, and a demo that must still open with no network. We handed exactly that layer to Kiro as a spec and kept the screens ourselves.

- Requirement 4.6, written by Kiro: "IF a Stream arrives after unmount, or after `stop()` was called during the request, THEN THE Camera_Module SHALL stop its tracks and SHALL NOT set state." That is the bug that leaves a phone's camera light on after you leave a screen, and it has a test.
- Requirement 6.9 asks that the service worker's caching rules and the TypeScript `cacheStrategy` agree "for every URL", and Kiro's test runs `sw.js` in a `node:vm` sandbox with a fast-check property over random paths to prove it.
- Kiro also added the hashed `/assets/` files of the first visit to the precache, because they load before the worker controls the page; without that the app wouldn't open offline after one visit. We verified that in a real browser on the production build (load once, go offline, reload, feed a plate).
- When we later replaced the app icon, the precache list still named the deleted `icon.svg`. Kiro's "precache list points at files that exist" test is what made that safe to change.

We did not try "Analyze Requirements".

## Steering: how did it change Kiro's output?

There are eight files in [.kiro/steering/](.kiro/steering), using three inclusion modes:

| File | Inclusion | What it holds |
|---|---|---|
| [product.md](.kiro/steering/product.md) | always | The core loop and audience. |
| [tech.md](.kiro/steering/tech.md) | always | Stack, env var names, API limits. |
| [structure.md](.kiro/steering/structure.md) | always | The real file tree. |
| [creature-rules.md](.kiro/steering/creature-rules.md) | always | What may and may not make Morsel hungry, and what drives its looks. |
| [safety.md](.kiro/steering/safety.md) | always | Eleven disordered-eating safeguards and a review checklist. |
| [design.md](.kiro/steering/design.md) | fileMatch on `src/**/*.css`, components and screens | Design rules. It includes the live tokens with `#[[file:src/styles/tokens.css]]`. |
| [tone.md](.kiro/steering/tone.md) | fileMatch on `src/copy.ts` | Morsel's voice and the banned-words list. |
| [verify-production.md](.kiro/steering/verify-production.md) | manual | A production walk-through using the Playwright MCP server. Never run by Kiro. |

We did not use `inclusion: auto`. Kiro's session records show the five `always` files loaded at the start of every one of runs 01-07, and the fileMatch and manual files not loaded at start.

### A rule that changed output

The biggest difference came from `creature-rules.md` and `safety.md`, which run 01 also loaded as `morsel-keeper` agent resources. Safety rule 10 says editing down is always allowed, and only kcal typed below 60% of what the model saw makes Morsel curious. Because of that rule, Kiro did not treat the remembered-correction behaviour as a feature. It flagged it in run 01:

> **Corrections can shave a meal (safety rule 10 and spec R1).** `applyCorrections` copies the stored kcal with no 60% honest-band guard.

It reported five more rule conflicts in the same run, including missing helpline links (safety rule 6) and peckish moods driven by time since the last meal (creature rule 2). Two of these became runs 03, 04 and 06. In run 03 the bugfix spec cites safety hard rules 1, 8 and 10 by number and copies the checklist question "Can any code path raise hunger because the user ate little?".

`tone.md` shaped the new copy in run 04. Kiro added a test that the new hint has no digits, no units and no banned words.

The strategy that made the biggest difference was writing the rules as numbered, testable statements, such as "below 60% of `seenKcal`" and "3 of the last 4 logged days under 1000 kcal", not as general advice. Kiro could cite a rule by number and turn it into a property test.

## MCP: how did extending Kiro help?

[.kiro/settings/mcp.json](.kiro/settings/mcp.json) configures two servers: Playwright MCP (`@playwright/mcp`) and a fetch server (`mcp-server-fetch` through `uvx`). `verify-production.md` is written to use the Playwright server.

No logged Kiro run called an MCP tool. Kiro's session records mark every tool call as a built-in tool. The "Fetch URL" calls in runs 05 and 07, which read the Kiro docs on skills, powers and agent configuration, were Kiro's built-in `web_fetch`, not the fetch MCP server. The `morsel-keeper` agent sets `"includeMcpJson": false`. MCP did not enable anything in this build. Production checks were done outside Kiro.

## Kiro powers: which did we use?

We did not install any third-party power for this project.

Kiro authored one power for other builders in run 05: [powers/honest-pet/](powers/honest-pet/plugin.json). It packages Feed It's safety rules for any habit or tracking app that wants an "honesty pet": hunger only from honesty signals, recoverable bites, no streak shame, a care check-in and hide-numbers mode. It has a reference [hunger.ts](powers/honest-pet/skills/add-honesty-pet/references/hunger.ts) and the [property tests](powers/honest-pet/skills/add-honesty-pet/references/property-tests.md) every implementation should have. Kiro read the docs first and used the current format:

> powers now follow the Agent Plugins spec. The manifest is `plugin.json`, with `keywords` for activation. ... This replaces the older `POWER.md` format.

We have not installed or tested the power in another project.

## Custom agent

[.kiro/agents/morsel-keeper.json](.kiro/agents/morsel-keeper.json) is scoped to the honesty, balance and care logic. It can write only to `src/lib/**` and `src/copy.ts`, is denied writes to `api/**`, `.env*` and `.kiro/steering/**`, may run only test and typecheck commands, and is denied `git push`, `vercel` and `rm -rf`. Its resources are the safety steering, the three logic design docs and the project skills. Runs 01 and 09 used it with `--agent morsel-keeper`. In run 09 the agent's prompt still stated the old care rule, and the prompt told it to refuse conflicting requests. We had to tell it the product owner had approved the new spec before it would implement it. Run 10 then updated the prompt so the agent and the spec agree again. In run 07 Kiro checked the agent configuration reference and added `skill://.kiro/skills/**/SKILL.md` to its resources.

## Skills

Kiro wrote [.kiro/skills/add-sample-plate/SKILL.md](.kiro/skills/add-sample-plate/SKILL.md) in run 05. It documents the real workflow for adding a demo plate, based on what `scripts/cache-samples.mts` does. Kiro caught one trap while reading the script: "With no arguments the script re-runs every sample and overwrites the saved analyses." No logged run has invoked the skill yet, because adding a plate needs Azure credentials that Kiro did not have.

The other six skills in `.kiro/skills/` are reference skills Claude Code copied in for the visual redesign. See "Who did what" above.

## Sub-agents

Run 03 used Kiro's built-in `bugfix-workflow` sub-agent three times to write the three bugfix spec files. We did not define our own sub-agents.

## What is missing or not yet proven

- No Kiro IDE, Web or Crew use.
- No `inclusion: auto` steering.
- No MCP tool calls.
- No "Analyze Requirements" run.
- Only two of the eight hooks are proven to have fired from the committed logs, and two more from Kiro's local session record.
- The five original feature specs were first written by Claude Code, not generated by Kiro's spec mode. Kiro rewrote them to match the code. The two specs Kiro generated in spec mode are `corrections-honesty-guard` (bugfix) and `care-net-gaps` (feature).
- The UI fixes from the same judge review (the scarier ravenous Morsel, the desktop layout, the hide-numbers leaks, the sample-plate trap) were written by Claude Code, not Kiro.
