---
inclusion: manual
---

# Kiro file formats Familiar reads (reference)

Checked against kiro.dev/docs on 2 Dec 2026.

## Hooks (`.kiro/hooks/<name>.json`)

```json
{ "version": "v1", "hooks": [{ "name": "...", "description": "...", "trigger": "PostFileSave", "matcher": "regex on path", "action": { "type": "command", "command": "..." }, "timeout": 60, "enabled": true }] }
```

Triggers: `SessionStart`, `Stop`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostFileCreate`, `PostFileSave`, `PostFileDelete`, `PreTaskExec`, `PostTaskExec`, `PreCompact`, `PostCompact`, `PermissionRequest`, `SubagentStop` and `SessionEnd` (CLI V3). Agent actions use `{ "type": "agent", "prompt": "..." }`. Legacy `.kiro.hook` files use `when.type` / `then.type` (`askAgent`, `runCommand`).

## Steering front matter

`inclusion: always` · `inclusion: fileMatch` + `fileMatchPattern: "glob"` or `["a", "b"]` · `inclusion: manual` (use `#name` or `/name`) · `inclusion: auto` + `name` + `description`. `#[[file:path]]` embeds a file.

## Specs

Feature: `requirements.md` (Introduction, Glossary, `### Requirement N: Title`, `**User Story:**`, `#### Acceptance Criteria` numbered EARS), `design.md`, `tasks.md` (`- [x] 1.`, nested `- [ ] 2.1`, optional `- [ ]* 2.2`, `_Requirements: 1.1, 2.3_`). Bugfix: `bugfix.md` with Current, Expected and Unchanged Behavior bullets.

## Powers (Agent Plugins format)

`plugin.json` ($schema, name, version, description, author, keywords), optional `mcp.json`, `skills/<name>/SKILL.md` (front matter name, description), `dev.kiro/INSTRUCTIONS.md`, `dev.kiro/steering/`.
