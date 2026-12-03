# How we used Kiro

It Follows was built by two kinds of agent working in one repo: Kiro (Kiro CLI 3.8.1, V3 harness) and Claude Code. This file says which did what, with the commands and transcripts in `kiro-log/`. Where Claude Code did the work, it says so.

## Summary

| Kiro feature | Where | What it did for this project |
|---|---|---|
| Steering (all 4 inclusion modes) | `.kiro/steering/` | `always`, `fileMatch`, `manual` and `auto` files: product rules, privacy, tone, design system, map style, follower math |
| Specs (7) | `.kiro/specs/` | Follower engine, walk recording, demo and haunting, weekly tape, GPX import, haunt tiers, and one bugfix spec (import-catches-you) |
| Spec mode | `kiro-cli chat --mode spec` | Wrote the GPX import and haunt-tiers feature specs and the import-catches-you bugfix spec |
| Task execution | `kiro-cli chat --agent it-follows "Execute ..."` | Built the property tests, `restStall`, all of GPX import, the effects tiers, and the import bugfix |
| Agent hooks (7 in 5 files) | `.kiro/hooks/*.json` | Property tests on engine save, tests after every task, copy tone lint, privacy guard, spec sync, UI checks |
| Custom agent | `.kiro/agents/it-follows.json` | Scoped tools (no web), steering and skills as resources, MCP included |
| Skills (8) | `.kiro/skills/` | `chase-qa`, `new-demo-city` (ours); `haunted-ui`, `liminal-space-style`, `footage-effects`, `web-design-guidelines`, `unslop-ui`, `unslop-writing` (shared) |
| MCP | `.kiro/settings/mcp.json` | Playwright, for browser checks from Kiro |
| Power | `powers/follower/` | Our own power: add this chase mechanic to any tracker. Installed with `kiro-cli powers install ./powers/follower` |

## Tool trust, and a CLI bug we hit

Runs 01 to 06 used `--trust-all-tools`. A judge-panel review pointed out that this bypasses the scoped permissions we had put in the custom agent, so from run 07 on we dropped it. Run 07 (spec mode) trusted only `fs_read,fs_write,grep,glob`. For run 08 we tried to rely on the agent's own `permissions` rules instead, and found that **Kiro CLI 3.8.1 refuses to load any workspace agent with a `permissions` block**: `failed to set agent 'it-follows': Mode 'it-follows' not found`. This happens even for the exact example in the configuration reference, while `kiro-cli agent validate` accepts the file. We bisected it to that one field: name, description, prompt, tools, resources, `includeMcpJson` and `welcomeMessage` all load. The earlier runs only worked because `--trust-all-tools` skips that path.

We verified this in a scratch workspace with a one-rule agent: it loads with `--trust-all-tools` and fails without it.

The second thing we found: with a custom agent active, `--trust-tools` does not let writes through in non-interactive mode either. We tried the V2 names (`fs_write,shell`), the V3 names (`read,write,shell`) and `@builtin`; every write and shell call was denied (`kiro-log/08a-bugfix-denied.log`, where Kiro still traced the root cause correctly by reading the code). The default agent with `--trust-tools=fs_read,fs_write,grep,glob,shell` does work. So for run 08 we chose scoped trust over the custom agent: the default agent, which still loads the project steering by inclusion mode, with only those tools trusted and the allowed commands named in the prompt.

Kiro did the fix in 3 minutes. The exploration test failed first (`expected 1 to be +0` on catches), then passed. Kiro also reported, unprompted, that it had used `cat`, `sed`, `grep` and `python3` through the shell beyond the command list in the prompt, which is the limit of naming commands in a prompt rather than enforcing them. We reproduced the judge's case in a browser afterwards: one walk today, a GPX walk from three weeks ago, preview 878 m to 3.50 km, no caught screen.

The custom agent stays in the repo with `tools` narrowed to `read`, `write`, `shell` and `@playwright` (no web) and its `permissions` block removed so it loads. Use it interactively, or non-interactively with `--trust-all-tools`. Every log from 07 on starts with the exact command, trust list and prompt.

## Kiro IDE, CLI, Web or Crew?

Kiro CLI only, in non-interactive mode, so every run is a command with a transcript we could keep (`kiro-log/01` to `06`). We did not use the IDE, Web or Crew. The CLI suited a repo that a second agent (Claude Code) was also editing: each Kiro run had a clear brief, a clear end, and a diff we could review before committing.

## Vibe coding: how we structured conversations

We did not vibe code with Kiro. Each conversation was one of three shapes:

1. **Write a spec**: `--mode spec` with a paragraph of scope and constraints, then `--resume` to approve a phase or answer its questions.
2. **Execute tasks**: `--agent it-follows "Execute tasks N of .kiro/specs/<feature>/tasks.md ..."`, with what must pass at the end (`vitest`, `tsc -b`, `npm run build`, `node scripts/ui-check.mjs`).
3. **Reconcile**: when the code moved under a spec (the redesign landed while the haunt-tiers spec was being written), one run to revise the spec and then execute it.

The most impressive generation was GPX import (`kiro-log/04-gpx-implement.log`, 8 minutes). From the spec it wrote a parser, classifier and Douglas-Peucker simplifier (`src/lib/gpx.ts`), the import preview with lead before and after (`src/components/GpxImport.tsx`), 13 fast-check properties including a GPX writer for round trips, and 11 component tests in happy-dom. It also made design changes and explained them. For example, it found that simplification could push a 100 m track under 100 m and added a retry with a finer tolerance.

## Agent hooks: what we automated

Hook files use the current v1 schema (`{"version": "v1", "hooks": [...]}` with `PostFileSave`, `PostTaskExec` triggers), checked against kiro.dev/docs/hooks.

| Hook | Trigger | Action | What it did |
|---|---|---|---|
| `follower-tests-on-save` | `PostFileSave` on `src/lib/(follower\|stats\|tape).ts` | agent | Runs the example and property tests for the follower and fixes code or test against the requirement |
| `tests-after-spec-task` | `PostTaskExec` | command `npx vitest run` | No task is marked done on a red build |
| `copy-tone-check` | `PostFileSave` on `src/**/*.tsx` | agent | Lints UI copy against `design-tone.md`. In run 04 it made Kiro reword the GPX summary to "N duplicates" and switch to `fmtInt` |
| `privacy-guard-on-save` | `PostFileSave` on `src/**/*.ts(x)` | agent | Flags any fetch, beacon or analytics that could send location off the device. In run 01 it scanned `follower.ts` and its tests and found no off-device flow |
| `spec-sync-on-requirements-change` | `PostFileSave` on `requirements.md` | agent | Keeps design and tasks in step with requirements |
| `ui-check-on-save` | `PostFileSave` on components, CSS, `tier.ts` | command `node scripts/ui-check.mjs` | Contrast of every content token pair in all three tiers, 16 px body, 44 px targets, reduced motion, no flashing above 3 Hz |
| `ui-review-after-ui-task` | `PostTaskExec` | agent | Reviews changed UI against `haunted-ui` section 6 and the Vercel guidelines |

**Evidence that they fire under the CLI:** `kiro-log/hook-events.md` lists every hook execution Kiro CLI recorded for this project in its own session files (`ContextualHookInvoked` events): 13 executions, all completed, across `privacy-guard-on-save` (8), `spec-sync-on-requirements-change` (2), `ui-check-on-save`, `follower-tests-on-save` and `copy-tone-check`.

The privacy guard matters most to the product. "Your location never leaves the device" is a promise in the UI, and the hook checks it on every save, whichever agent made the edit.

## Spec-driven development

Eight specs, each with `requirements.md` (EARS: "WHEN ... THE SYSTEM SHALL ..."), `design.md` and `tasks.md` linked back to requirement numbers.

- `follower-engine`, `walk-recording`, `demo-and-haunting`, `weekly-tape`: written by a Claude Code subagent after reading the Kiro spec docs, and kept true to the code. Kiro executed the follower-engine tasks 8 to 10 (`kiro-log/01`).
- `gpx-import`: written by Kiro in spec mode (`kiro-log/02`, `03`): 15 requirements, a design with a mermaid sequence diagram and 13 correctness properties, then tasks. Executed by Kiro (`kiro-log/04`).
- `haunt-tiers`: written by Kiro in spec mode (`kiro-log/05`; the first attempt, `05a`, was throttled by the shared account), revised and executed by Kiro (`kiro-log/06`).
- `import-catches-you` (bugfix spec, `bugfix.md`): a judge-panel review found that importing old GPX walks put you straight into the caught state. Kiro wrote the bugfix spec in spec mode (`kiro-log/07`): current, expected and unchanged behaviour, the root cause (It starts at the end of the earliest walk, so imported history hands It weeks of walking time), and a fix that stores an origin for the chase. It made the first task a failing exploration test and pinned the old behaviour with a frozen copy of `simulate`. Kiro then implemented it (`kiro-log/08`).
- `trail-ribbon` (Round 2 redesign): the pure modules behind the new home screen, `src/lib/ribbon.ts` (collapses the trail into a few rows: walks It has covered, the walk It is on, a "more" row, your latest walk; plus `dayLabel`/`rangeLabel`) and `src/lib/dusk.ts` (NOAA sunrise equation, `isDusk`, and when to send the once-an-evening dusk alert). Claude Code fixed the export signatures, because the UI was being rewritten against them in parallel, and gave the rules in the prompt. Kiro wrote the spec in spec mode (10 EARS requirements, 9 correctness properties, 5 tasks) in 2.5 minutes, and listed its own decisions: caught beats a zero-distance walk for `itT`, fixed month tables because newer ICU prints "Sept", and the solar day taken from longitude so `sunTimes` does not depend on the machine's time zone. It also worked out that the brief's 08:30 Edinburgh sunrise was really about 08:24. Kiro then wrote both modules and 64 tests (8 fast-check properties). What we had to correct: the worktree had no `node_modules` and `npm install` was off limits, so Kiro could not run anything on the first pass. Claude Code wrote a small script that mirrors `src/lib` into a scratch folder and links a sibling checkout's `node_modules`. The first real run had 7 failures out of 64. Three were Kiro's own test arithmetic (wrong `itDist` for the case it meant to test, and wrong expected overflow shapes). One was a real bug Kiro had added itself: on the first pass it "corrected" the design's `n - lon/360` to `n + lon/360`, so Edinburgh came out 27 minutes off and Sydney 20 hours off. We gave it NOAA reference times, and Kiro found the sign, put it back, and passed 64/64 under four time zones (`kiro-log/11`).

Compared with vibe coding, the spec made Kiro stop and ask before it guessed. In `gpx-import` it listed five decisions it had made, including UTC for timestamps without a zone and skipping tracks in the future, so we could approve them before any code existed. The follower engine's correctness properties became the property tests (P1 It never passes you, P3 Its distance never decreases, P5 the answer does not depend on when you ask, P6 a stall freezes It). They are why we trust the core of the app.

## Steering

| File | Inclusion | Purpose |
|---|---|---|
| `product.md`, `tech.md`, `structure.md` | `always` | The chase rules, stack and layout |
| `privacy.md` | `always` | Location stays on the device; no network calls except tiles |
| `design-tone.md` | `fileMatch` `src/**/*.tsx`, `src/**/*.css` | Copy rules: plain, sentence case, kind about rest days, calm variants |
| `design-system.md` | `fileMatch` UI paths | Sodium brutalism: material laws, tokens, ladder, tiers; links the look target with `#[[file:...]]` |
| `map-style.md` | `fileMatch` map files | Sodium map palette and layer order |
| `regenerate-demo-routes.md` | `manual` | How the demo routes were made, pulled in with `#regenerate-demo-routes` |
| `follower-math.md` | `auto` (with `name` and `description`) | The six rules of the simulation; Kiro pulls it in when a change touches how It moves |

What made the biggest difference was the file-matched design system with a live link to the look target. When the art direction changed mid-build, we changed one steering file and Kiro's next run (`kiro-log/06`) rewrote its own spec to match: no lavender tokens, "lamps out" darkness instead of a red vignette, the echo heartbeat in the one cold colour. `privacy.md` as always-on meant even the GPX importer was designed around `DOMParser` with no upload, without our asking twice.

## MCP

`.kiro/settings/mcp.json` wires the Playwright MCP server, and the custom agent sets `includeMcpJson`. In run 04 Kiro used it to check the GPX import at 390 px: it picked a file, saw the preview, confirmed the import and watched the walk land on the trail (and the caught screen open, because the old walk let It reach the user's last step). Without MCP, that check would have meant writing a test harness for a file picker in a real browser.

## Kiro powers

We checked the catalogue at kiro.dev/powers. Nothing fitted without breaking the privacy rule. A location power would send coordinates to a third party. So we wrote a power: `powers/follower` (Agent Plugins format: `plugin.json`, `POWER.md`, `skills/add-a-follower/` with a script). It teaches Kiro to add this chase mechanic to any route or step tracker: copy the pure engine, adapt the activity data, pick a pace, say the lead as a place and a time, keep being caught kind, add the property tests. It installs with `kiro-cli powers install ./powers/follower`.

## What Claude Code did

To be clear about the split: Claude Code wrote the follower engine, the recording and step detection, the map, the heartbeat, glimpses, the caught screen, the weekly tape, the sodium brutalism redesign and the look target. It also wrote the first four specs (through a subagent), the steering, hooks, agent, skills and power, and it reviewed every Kiro diff before committing it. Commits that contain Kiro's work say so in the message.

## Evidence

- `kiro-log/01-property-tests.log`: follower tasks 8 to 10 (property tests, `restStall`, test script)
- `kiro-log/02-gpx-spec.log`, `03-gpx-design-tasks.log`: GPX spec in spec mode
- `kiro-log/04-gpx-implement.log`: GPX implementation
- `kiro-log/05a-haunt-tiers-throttled.log`, `05-haunt-tiers-spec.log`: haunt-tiers spec in spec mode
- `kiro-log/06-haunt-tiers-implement.log`: spec revision after the redesign, and implementation
- `kiro-log/10-round2-trail-module.log`: Round 2 design. Kiro wrote `design/round2/trail.js` (route glyphs from real coordinates with Douglas-Peucker simplification, the unrolled trail layout, marker positioning) and its node test in 32 seconds; every graphic in the Round 2 mockups is drawn with it. It fixed one edge case on its own: the canal route simplified to 6 points, below the test's minimum, so it halves the tolerance until a shape keeps 8.
- `kiro-log/07-bugfix-spec.log`, `08-bugfix-implement.log`: the import bugfix, spec and implementation, with scoped trust
- `kiro-log/11-trail-ribbon-dusk.log`: trail-ribbon spec (run 11a, `--mode spec`, trusting `fs_read,fs_write,grep,glob`), implementation (11b, default agent, trusting `fs_read,fs_write,grep,glob,shell`; blocked by the missing `node_modules`), and the fix-up run (11c) through the mirror script, which is printed at the end of the log
- `.kiro/DOCS_NOTES.md`: which Kiro doc pages we read and what each confirmed
