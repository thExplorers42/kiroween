# Familiar power

Familiar adds a ghost guide to a web app and writes its script from the project's own Kiro specs.

- Tour stops come from `### Requirement` headings that carry `<!-- familiar: anchor="#id" -->`.
- "Why it matters" lines come from the user story's "so that" clause.
- Errors come from EARS criteria that quote an error string, with `- Fix:` and `- Field:` sub-bullets.
- Only requirements with a ticked task in `tasks.md` are toured, so the ghost never explains unbuilt features.
- `steering/ghost-voice.md` sets the ghost's name, voice, banned topics and fallback quips. `## Glossary` sections become a jargon decoder.

## Tools (MCP server `familiar`)

Always pass `kiroDir` (and `dir`, `outDir`, `src` as absolute paths): Kiro starts this server from the power's install folder, not from the project.

| Tool | Use it when |
|---|---|
| `familiar_init` | The project has no ghost yet. Adds steering and a recompile hook. |
| `familiar_explain` | After editing a spec, to see the tour and error list the ghost will use. |
| `familiar_check` | Before finishing spec work. Lists requirements without anchors and errors without fixes. |
| `familiar_audit` | After editing UI code. Finds error strings no spec describes. |
| `familiar_preview_error` | To show the user how an error will read, quip and fix. |
| `familiar_build` | To regenerate `familiar.manifest.json` and copy `familiar.js`. |

## Skills

- `add-familiar`: add the ghost to an existing app, end to end.
- `write-ghost-specs`: write or retrofit requirements so the ghost can read them.

Always keep the author's `- Fix:` lines literal. The ghost may joke, the fix may not.
