---
name: Living project handoff docs
description: >-
  use this when the user wants a living curated docs/ handoff so future agents
  can take over a repo without rereading chat
---
# Living project handoff docs

Use this when a user wants future agents to pick up a repo without rereading chat.

## What to write
Keep a small `docs/` tree plus root `AGENTS.md`. Curate. Do not paste transcripts, tool logs, or secrets.

Typical files:
- `AGENTS.md` — operating rules, architecture, what not to build, how to run
- `docs/README.md` — index
- `docs/status.md` — current branch/PRs/blockers (rewrite when state changes)
- `docs/decisions.md` — numbered ADRs
- Domain briefs only as needed (hackathon, product, organizers)

## Rules
- One fact once. Link instead of repeating.
- Update `docs/status.md` when PRs, URLs, or blockers change.
- Never commit keys, tokens, or `.env` values.
- Voice: direct, specific, for the next agent.
- PR the docs like any other change if the repo uses pull requests.
