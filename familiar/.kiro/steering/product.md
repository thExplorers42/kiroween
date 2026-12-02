---
inclusion: always
---

# Familiar

Your Kiro specs already describe how your app should be used. Familiar turns them into a ghost that teaches it.

Familiar is an open-source kit. `familiar build` compiles a web app's `.kiro/` folder (requirements, tasks, bugfix specs, steering, hooks) into `familiar.manifest.json`. A drop-in web component, `<familiar-ghost>`, reads the manifest and:

- offers a short guided tour built from the requirements that have shipped (ticked tasks);
- notices when a user is stuck (idle on an empty field, the same error twice) and offers the rule for that field;
- rewrites cryptic error messages into a funny line plus a literal fix, with the original one tap away.

## Who it is for

- Small teams building with Kiro who ship forms, checkouts and sign-ups without a UX writer or a product-tour budget.
- Their users: people stuck on a confusing form at 11pm.

## Principles

- The spec is the source of truth. The ghost never says anything a spec does not support. If the ghost is wrong, fix the spec, and a hook recompiles it.
- Funny, then useful, never in the way. The fix is always literal and always visible. The joke is on the app, never on the user.
- Accessible by default: keyboard, screen reader, reduced motion, easy to dismiss and to silence.
- Deterministic demos: known errors are rewritten at build time and cached in git. The LLM only sees errors no spec describes, behind a rate limit, a hard cap and an offline fallback.

## Repository

- `kit/`: the skeleton. Compiler, CLI, MCP server, runtime web component, serverless handler.
- `power/familiar/`: a Kiro power (Agent Plugins format) that teaches Kiro to add the ghost to any project.
- `apps/benefits/`: demo 1, Rentwise, a long rent and council tax help form. Ghost: Wisp.
- `apps/shop/`: demo 2, Wick & Co., a candle shop checkout. Ghost: Wisp, with jokes from that app's own steering.
- `site/`: the landing and docs page.
