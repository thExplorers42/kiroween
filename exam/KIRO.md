# How Kiro was used on Exam

Kiro CLI 3.8.1 ran headless from this folder through `kiro-log/run.sh`. The script runs `kiro-cli chat --no-interactive --trust-all-tools --trust-workspace` and saves the exact command, the full output and the exit code to `kiro-log/NN-name.txt`. The prompts sit next to the logs as `prompt-NN-*.txt`. Nothing below is reconstructed after the fact; every claim points to a file in this folder.

## Who built what

| Part | Built by | Evidence |
|---|---|---|
| Group-room spec: requirements, design and tasks | Kiro, spec run | `.kiro/specs/group-room/`, `kiro-log/01-spec-group-room.txt` |
| Group-room server: `api/_lib/game.js`, `store.js`, `http.js`, `api/room.js`, `dev-server.mjs` | Kiro, task execution | `kiro-log/02-exec-group-room.txt` |
| Room tests: `tests/game.test.js`, `tests/api.test.js` (about 1,300 lines, 55 tests at the end of run 02) | Kiro, task execution | same log |
| Bugfix spec "say before the clock starts", the `not_started` error and its regression tests (58 tests) | Kiro, bugfix run | `.kiro/specs/say-before-clock-starts/`, `kiro-log/03-bugfix-say-before-clock.txt` |
| Custom agent `invigilator`, validated and listed as a workspace agent | Written by hand, validated by Kiro | `.kiro/agents/invigilator.json`, `kiro-log/04-agent-validate.txt` |
| Review walk with the invigilator agent and the Playwright MCP server | Kiro, custom agent | `kiro-log/05-invigilator-walk.txt` |
| Painted stage, browser client, sound, solo script, art direction | Claude Code, outside Kiro | `index.html`, `css/`, `js/`, `assets/` |

## Specs

**`group-room` (feature spec).** Prompt 01 gave Kiro the premise, the three rules, the eight fragments (one misleading) and the hosting constraint: Vercel functions, Neon when `DATABASE_URL` is set, memory otherwise. Kiro wrote EARS-style requirements, a design with a pure state machine and a storage adapter, and an ordered task list. It also renumbered a requirement that had two items numbered 4. Run 02 executed every task in order and ticked them. Kiro left notes on where it went beyond the spec: a `timeout` event per seat, an `end` event when everyone leaves early, and blocking of dot-paths in the dev server.

**`say-before-clock-starts` (bugfix spec).** Walking the group flow in three browsers showed table talk returning a bare `409 wrong_phase` during the rules. That error read like a server fault. Prompt 03 asked for a distinct `not_started` code, with fail-first regression tests. Kiro wrote `bugfix.md` (current and expected behaviour, root cause), `design.md` and `tasks.md`. The tests failed first and then all 58 passed. In its summary Kiro says plainly that the task-execution sub-agent would not start without a task marked in progress, so it wrote the fix itself and ticked the tasks by hand. The client side of the fix is in `js/group.js` and was written outside Kiro: an action blocked by `not_started` is held and sent once the clock starts.

## Steering

`.kiro/steering/` holds six files:

- `product.md`, `tech.md` and `structure.md`: always included.
- `game-rules.md`: always included. Covers the three rules, the cause table for disqualifications, where "Question 1." is printed, and the copy rules (numbers not names, never explain the twist).
- `room-protocol.md`: included through `fileMatch` for `api/**`, `js/group.js`, the tests and the dev server. Covers endpoints, phases, timing formulas, state shape and error codes. Kiro itself added `not_started` here in run 03.
- `painted-stage.md`: included through `fileMatch` for CSS, HTML and the stage code. Covers the 1600×900 stage, the portrait camera and the rule that live text appears only in painted slots.

## Hooks

`.kiro/hooks/` has four v1 hooks:

- `room-engine-tests`: two hooks in one file. A command hook runs `node --test tests/` when the server or tests are saved. An agent hook keeps `game.js` pure: no clock, randomness, I/O or env reads, and copies rather than mutations.
- `copy-and-rules-check`: an agent hook that checks player-facing strings when the script or page is saved.
- `protocol-drift`: an agent hook that makes the server and client agree again when `room-protocol.md` changes.
- `walk-the-room`: a Manual agent hook that walks the preview with the Playwright MCP server.

Honest note: these hooks are written for the Kiro IDE's file-save triggers. The headless CLI runs in this log do not show them firing. In those runs Kiro ran the same test command itself, because the prompts and the steering told it to. Run 05 does the job of the manual walk hook through the custom agent.

## Custom agent and MCP

`.kiro/agents/invigilator.json` (v3) loads the steering and specs as resources. It can read, write and use the shell, with shell allow and deny rules: no `git push`, `vercel` or `rm -rf`. It also has the `@playwright` MCP server from `.kiro/settings/mcp.json` (`@playwright/mcp`, headless Chrome). `kiro-cli agent validate` exited 0, and `agent list` shows it as a workspace agent (log 04). Run 05 used it for a review-only copy audit and a phone and desktop walk of the poster and hall.

**What run 05 found, and what changed.**

- *Em dashes in cut-off dialogue* (finding 1): changed to "...".
- *A late hint that named the question outright* (finding 2): now "He did ask us something. On his way out."
- *A group lens line that named the corner* (finding 3): now "(holds up the lens) Look at the paper under this."
- *The rule-one disqualification line didn't match the steering* (finding 4): `game-rules.md` updated to the recorded voice line.
- *Group announcements in the third person* (finding 5): now documented in steering.
- *Chat rows labelled "C3"* (finding 6): now show the seat number alone.
- *One explains "Numbers, not names"* (finding 7): kept on purpose, as in-fiction.

## What I changed in Kiro's code, and why

- **`api/_lib/game.js`:** `createRoom` takes an optional `timeScale`. `start` uses it to shorten the sitting and the briefing, and `view` derives the 80:00 display from `endsAt - startAt`. This exists only for automated three-browser test runs.
- **`api/room.js`:** passes `Number(process.env.EXAM_TIME_SCALE) || 1`. The environment read stays in `room.js`, so `game.js` is still pure, as the purity hook requires.
- All 58 Kiro tests still pass after this change: `node --test tests/`.

## What worked and what did not

- **Worked well:** the spec-then-execute split. The design doc pinned the timing formulas and the view filtering (no tokens, no other seat's fragment, nothing that says which fragment is misleading) before any code existed, and the tests followed it. The browser client was written against `room-protocol.md` without reading the server code, and the two met cleanly on the first three-browser run apart from the briefing 409.
- **Rough:** headless task execution for the bugfix spec needed Kiro to work around its own sub-agent. Hooks cannot be shown firing from the CLI. The Postgres path is written and lazily imported but was not run against a live Neon database.
