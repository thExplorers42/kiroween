# Kiro docs notes

Pages read on 2 December 2026 to match the formats in this folder.

| Page | What it confirmed | Used in |
|---|---|---|
| https://kiro.dev/docs/steering/ | Front matter `inclusion: always`, `fileMatch` with `fileMatchPattern` (string or array), `manual` (`#name` or `/name` in chat), `auto` (needs `name` and `description`). Foundation files `product.md`, `tech.md`, `structure.md`. Custom agents do not load steering unless listed in `resources`. | `steering/*.md` |
| https://kiro.dev/docs/specs/ and https://kiro.dev/docs/specs/feature-specs/ | Each spec has `requirements.md` (EARS: WHEN ... THE SYSTEM SHALL ...), `design.md`, `tasks.md`. Tasks run in dependency waves. | `specs/*/` |
| https://kiro.dev/docs/specs/correctness/ | Property-based tests are derived from EARS requirements in the design phase and linked back to requirements and tasks. IDE only. | `specs/follower-engine/design.md` (Correctness properties table) |
| https://kiro.dev/docs/hooks/ | Current hook files are `.kiro/hooks/*.json` with `{"version": "v1", "hooks": [{ name, description?, trigger, matcher?, action: { type: "command" or "agent", command or prompt }, timeout?, enabled? }]}`. Matcher for file events is a regex on the file path. | `hooks/*.json` |
| https://kiro.dev/docs/hooks/types/ | Trigger list and surface support: Prompt Submit, Agent Stop, Subagent Stop, Session Start, Session End, Pre and Post Compaction, Pre Tool Use, Permission Request, Post Tool Use, File Create, File Save, File Delete, Pre and Post Task Execution, Manual (CLI V3 lists it; IDE has legacy manual hooks only). | `hooks/*.json` |
| https://kiro.dev/docs/ide/whats-new-v1/hooks/ | PascalCase trigger names (`PostFileSave`, `PostFileCreate`, `PostFileDelete`, `PreTaskExec`, `PostTaskExec`, `PreToolUse`, `PostToolUse`, `UserPromptSubmit`, `SessionStart`, `Stop`). The older `.kiro.hook` format with `when`/`then` is legacy: `fileEdited` maps to `PostFileSave`. `userTriggered` has no v1 equivalent; use a manual steering file instead. | `hooks/*.json`, `steering/regenerate-demo-routes.md` |
| https://kiro.dev/docs/mcp/configuration/ | Workspace config at `.kiro/settings/mcp.json` with `mcpServers.<name>.{command, args, env, disabled, autoApprove, disabledTools}`. Workspace overrides user config; agent config overrides both. | `settings/mcp.json` |
| https://kiro.dev/docs/powers/ | Powers are installable plugin bundles (`plugin.json`, `skills/`, optional `mcp.json`) that activate by keyword. Not used here: the project needs only one MCP server. | none |
| https://kiro.dev/docs/custom-agents/configuration-reference/ and https://kiro.dev/docs/custom-agents/creating/ | Agents live in `.kiro/agents/` (workspace) or `~/.kiro/agents/` as JSON or Markdown. Fields: `name`, `description`, `prompt`, `tools` (`read`, `write`, `shell`, `web`, `@server`, `@builtin`, `*`), `permissions.rules` (`capability`, `match`, `effect`), `resources` (`file://` globs, at most 32 files and 100,000 characters), `includeMcpJson`, `model`, `welcomeMessage`, `hooks`. | `agents/it-follows.json` |

## Decisions that follow from the docs

- Hooks use the v1 JSON schema in `.kiro/hooks/*.json`, not the legacy `.kiro.hook` files.
- The "regenerate demo routes" workflow is a manual steering file (`#regenerate-demo-routes`), because new `userTriggered` hooks cannot be created in the v1 schema.
- The custom agent loads `.kiro/steering/**/*.md` and `.kiro/specs/**/*.md` as resources. Together they are about 19 files and about 85,000 characters, inside the 32 file and 100,000 character limits. Keep an eye on this as specs grow.
- Property tests for the follower live in `src/lib/__tests__/follower.property.test.ts` and are run by the `follower-tests-on-save` hook.
