---
inclusion: always
---

# Familiar

A ghost guide compiled from your Kiro specs, for any web app.

This is the landing and docs page for the Familiar kit. It is also the third host the kit runs on: the ghost on this page, Wisp, is compiled from this folder's own `.kiro`.

## Glossary

- **Manifest**: the JSON file `familiar build` writes from your `.kiro` folder. The ghost reads it at runtime.
- **EARS**: the "WHEN ... THE SYSTEM SHALL ..." sentence pattern Kiro uses for acceptance criteria.
- **Steering**: Markdown files in `.kiro/steering/` that tell Kiro (and Familiar) how the project works.
- **Agent hook**: a Kiro automation that runs a command or a prompt when something happens, such as saving a spec.
- **Kiro power**: a package of skills, steering and an MCP server that Kiro loads when a conversation needs it.
