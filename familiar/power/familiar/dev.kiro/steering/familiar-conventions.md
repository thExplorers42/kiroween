---
inclusion: auto
name: familiar-conventions
description: Familiar spec conventions for ghost tours and error rewrites. Use when writing or editing requirements.md or bugfix.md in a project that uses the Familiar ghost guide, or when adding validation error messages to UI code.
---

# Familiar spec conventions

- Under each `### Requirement N: Title`: `<!-- familiar: anchor="#element-id" title="Friendly title" -->`.
  - `when="you chose X"`: the element only appears after an earlier choice. The ghost explains the condition instead of skipping it.
  - `tour="off"`: a contextual hint source, not a tour stop. Keep at most 4 to 7 tour stops per app.
  - `say="..."`: overrides the sentence the ghost derives from the user story.
- Error criterion: `IF <condition>, THEN THE <System> SHALL show the error "<CODE>: <message>"`. Quote the exact string the UI raises.
  - `- Fix: <imperative, literal, with an example>` (required in practice; `familiar_check` warns without it)
  - `- Field: #input-id` lets the ghost warn about the rule before the user hits it.
  - `- Hint: <tip>` on any criterion becomes a tour tip.
- Messages may contain `{placeholders}`: `"Only {n} left in stock"` matches any value.
- Bugfix specs: an Expected Behavior bullet that quotes an error string replaces the feature spec's entry for that message.
- UI code: error elements need an id and the input needs `aria-describedby` pointing at it. Use class `field-error`, `role="alert"` or `data-familiar-error`.
