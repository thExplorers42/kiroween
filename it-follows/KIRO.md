# How we used Kiro

It Follows was built by two kinds of agent working in one repo: Kiro (Kiro CLI 3.8.1, V3 harness) and Claude Code. This file says which did what, with the commands and transcripts in `kiro-log/`. Where Claude Code did the work, it says so.

## Summary

| Kiro feature | Where | What it did for this project |
|---|---|---|
| Steering (4 inclusion modes) | `.kiro/steering/` | Product rules, privacy, tone, design system and map style loaded into every relevant edit |
| Specs (6) | `.kiro/specs/` | Follower engine, walk recording, demo and haunting, weekly tape, GPX import, haunt tiers |
| Spec mode | `kiro-cli chat --mode spec` | Wrote the GPX import and haunt-tiers specs from a one-paragraph brief |
| Task execution | `kiro-cli chat --agent it-follows "Execute ..."` | Built the property tests, `restStall`, all of GPX import, and the effects tiers |
| Agent hooks (7 in 5 files) | `.kiro/hooks/*.json` | Property tests on engine save, tests after every task, copy tone lint, privacy guard, spec sync, UI checks |
| Custom agent | `.kiro/agents/it-follows.json` | Scoped tools and write paths, steering, specs and skills as resources |
| Skills (8) | `.kiro/skills/` | `chase-qa`, `new-demo-city` (ours); `haunted-ui`, `liminal-space-style`, `footage-effects`, `web-design-guidelines`, `unslop-ui`, `unslop-writing` (shared) |
| MCP | `.kiro/settings/mcp.json` | Playwright, for browser checks from Kiro |
| Power | `powers/follower/` | Our own power: add this chase mechanic to any tracker. Installed with `kiro-cli powers install ./powers/follower` |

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

The privacy guard matters most to the product. "Your location never leaves the device" is a promise in the UI, and the hook checks it on every save, whichever agent made the edit.

## Spec-driven development

Six specs, each with `requirements.md` (EARS: "WHEN ... THE SYSTEM SHALL ..."), `design.md` and `tasks.md` linked back to requirement numbers.

- `follower-engine`, `walk-recording`, `demo-and-haunting`, `weekly-tape`: written by a Claude Code subagent after reading the Kiro spec docs, and kept true to the code. Kiro executed the follower-engine tasks 8 to 10 (`kiro-log/01`).
- `gpx-import`: written by Kiro in spec mode (`kiro-log/02`, `03`): 15 requirements, a design with a mermaid sequence diagram and 13 correctness properties, then tasks. Executed by Kiro (`kiro-log/04`).
- `haunt-tiers`: written by Kiro in spec mode (`kiro-log/05`; the first attempt, `05a`, was throttled by the shared account), revised and executed by Kiro (`kiro-log/06`).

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
- `.kiro/DOCS_NOTES.md`: which Kiro doc pages we read and what each confirmed
