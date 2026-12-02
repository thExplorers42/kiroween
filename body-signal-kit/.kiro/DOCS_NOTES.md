# Kiro docs notes

Pages read on 2 Dec 2026 before writing this `.kiro/` folder, and the format details taken from each. This is evidence for `KIRO.md`.

## Pages read

| Page | Used for |
| --- | --- |
| kiro.dev/docs/steering | inclusion modes and front matter |
| kiro.dev/docs/specs and kiro.dev/docs/specs/feature-specs | spec files and EARS notation |
| kiro.dev/docs/hooks | v1 hook file schema |
| kiro.dev/docs/hooks/types | trigger names and which surfaces run them |
| kiro.dev/docs/hooks/actions | command and agent actions, exit codes |
| kiro.dev/docs/hooks/examples | prompt style for agent hooks |
| kiro.dev/docs/ide/whats-new-v1/hooks | mapping from the 0.x `.kiro.hook` format to v1 |
| kiro.dev/docs/mcp/configuration | `mcp.json` fields and location |
| kiro.dev/docs/custom-agents/configuration-reference (also the `.md` version) | agent JSON fields |
| kiro.dev/docs/cli/custom-agents/creating | where agent files live |
| kiro.dev/docs/reference/cli-commands | `kiro-cli chat --agent <name>` |
| kiro.dev/docs/powers | decided not to use powers (see below) |

## Steering

- Front matter is YAML between `---` lines at the very top of the file.
- `inclusion: always` for `product.md`, `tech.md`, `structure.md`.
- `inclusion: fileMatch` with `fileMatchPattern`. The docs allow a string or an array of globs. `signal-processing.md` and `health-copy.md` use arrays, `found-footage-ui.md` uses one string.
- `inclusion: manual` for `privacy-audit.md`. Manual files are pulled in with `#privacy-audit` or run as the slash command `/privacy-audit`.
- `inclusion: auto` (needs `name` and `description`) is documented. We did not need it.

## Specs

- Each feature folder has `requirements.md`, `design.md` and `tasks.md`.
- Requirements use EARS: `WHEN [condition] THE SYSTEM SHALL [behavior]`, plus `IF ... THEN`, `WHILE` and plain `THE SYSTEM SHALL` for always-true rules. Criteria are numbered per requirement (1.1, 1.2) so tasks can cite them.
- Tasks are Markdown checkboxes with `_Requirements: x.y_` lines. Kiro builds a dependency graph from `tasks.md` and runs independent tasks in waves.

## Hooks

- Current format (IDE 1.0 and CLI V3): standalone JSON files in `.kiro/hooks/*.json` with `"version": "v1"` and a `hooks` array. Each hook has `name`, optional `description`, `trigger` (PascalCase), optional `matcher` (a regex against the file path for file events), `action` and optional `timeout` in seconds (default 60).
- The 0.x format (`*.kiro.hook` with `when.type` and `then.type`) is legacy. The v1 mapping is `fileEdited` to `PostFileSave`, `fileCreated` to `PostFileCreate`, `fileDeleted` to `PostFileDelete`, `agentStop` to `Stop`, `promptSubmit` to `UserPromptSubmit`, `postTaskExecution` to `PostTaskExec`. We wrote v1 files only.
- `action.type` is `"command"` (runs in the project root, gets event JSON on stdin) or `"agent"` (injects a prompt).
- Exit code 0 adds stdout to the agent's context. Any other exit code sends stderr to the agent as a hook error. Our command hooks use this: they print a pass line on success and exit 1 with the failing lines so the agent fixes them.
- `userTriggered` (manual) hooks have no v1 equivalent in the IDE. The docs say to use a manually included steering file instead, which is why the privacy audit is `steering/privacy-audit.md`, plus an automatic `PostFileSave` privacy guard.
- `PostTaskExec` runs after a spec task finishes. `task-verify.json` uses it to typecheck and run tests.

Hook files written: `dsp-tests.json` (command on DSP saves, agent on new engine files), `health-copy.json` (command lint plus agent tone review), `privacy-guard.json` (command), `spec-sync.json` (agent), `task-verify.json` (command). The command hooks were run once by hand from `body-signal-kit/` to check they work.

## MCP

- Workspace config at `.kiro/settings/mcp.json`, object `mcpServers`, each local server with `command`, `args`, `env`, `disabled`, `autoApprove`.
- Playwright MCP flags checked against the `@playwright/mcp` README (version 0.0.86): `--viewport-size 390x844`, `--isolated`, `--caps pdf` (to save the printable summary as PDF and check it fits one page).

## Custom agents

- Agent files are JSON in `.kiro/agents/`. Fields used: `name`, `description`, `prompt`, `tools`, `permissions.rules` (`capability`, `match`, `effect`), `resources` (`file://` paths and globs), `includeMcpJson`, `welcomeMessage`.
- `tools` takes selectors (`read`, `write`, `shell`, `@playwright`). `permissions` takes capability names (`fs_write`, `shell`, `mcp`). A `deny` anywhere wins.
- `file://` resources load at start, at most 32 files and 100,000 characters. Each agent here loads 4 to 9 files.
- `signal-engineer.json` writes only engine, example and test code. `demo-walker.json` is read-only and uses the Playwright server from `mcp.json`.
- Run with `kiro-cli chat --agent signal-engineer`.

## Powers

- Powers package skills and MCP config behind keywords. We have one MCP server and no reusable cross-project skill, so a power would add packaging with no benefit. Not used.
