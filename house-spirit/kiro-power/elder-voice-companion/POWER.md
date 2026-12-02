---
name: "elder-voice-companion"
displayName: "Elder voice companion"
description: "Build voice-first, multilingual companions for older adults: elder UX audits, adding a language with a culturally grounded persona, and counting voice activity without recording anyone."
keywords: ["elder", "older adults", "grandparent", "accessibility", "large buttons", "voice companion", "multilingual", "voice activity", "privacy", "caregiver", "medication reminder"]
author: "The House Spirit team"
---

# Elder voice companion

This file is the legacy `POWER.md` entry point for older Kiro versions. The current Agent Plugins layout of the same power is `plugin.json` + `skills/` + `mcp.json` + `dev.kiro/` in this folder; both describe the same content.

## Onboarding
No API keys. The bundled MCP server is Playwright (`mcp.json`), used by the `elder-ux-audit` skill to measure a real page.

## Skills
- `skills/elder-ux-audit`: walk a screen at phone and tablet width and check it against the elder UX rules (64px targets, 22px text, one primary action, taps only, spoken lines shown as text, contrast, reduced motion). It measures with `references/measure.js` rather than guessing.
- `skills/add-language-station`: add a language end to end, with a persona from that culture's folklore (with sources and religious sensitivities), every string, safety keywords, voice fallback tag, steering and parity tests.
- `skills/count-voice-not-words`: presence detection from on-device voice activity counts, never audio.

## Steering
`dev.kiro/steering/elder-ux.md` (auto inclusion) is the rule set the audit checks.
