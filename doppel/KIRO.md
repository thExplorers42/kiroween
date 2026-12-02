# How Doppel used Kiro

Doppel was built by two kinds of agent. Claude Code agents wrote most of the app: the Next.js screens, the API routes, the style engine, the game, the seed twin. Kiro wrote the specs, executed a set of implementation tasks, ran hooks, and reviewed the existing code against the project's own rules. Every Kiro run is logged with its prompt, time, output and what was changed afterwards in [`.kiro/LOG.md`](.kiro/LOG.md). Nothing below claims more than that log shows.

What is in `.kiro/`:

| Feature | Files |
|---|---|
| Steering, 4 inclusion modes | `product`, `tech`, `structure`, `consent-and-labelling` (always); `voice-and-tone`, `design-system` (fileMatch on UI files); `mara-persona` (auto); `ship-check` (manual, `/ship-check`) |
| Specs | 7 feature specs, one per organ plus the game, the escalation arc and the guardrails; 1 bugfix spec |
| Hooks (v1 JSON) | `fixtures-and-tests`, `copy-lint`, `privacy-audit`, `ui-check`, `spec-sync`, `task-verify`, `stop-verify`, `guard-secrets`, with scripts in `.kiro/hooks/scripts/` |
| Custom agents | `doppel-qa` (JSON, Playwright walk at 390 px), `twin-voice-reviewer` (Markdown, read-only) |
| Skills | `likeness-check` (ours, runs the real `likeness()`), plus 8 shared design and writing skills with their licences |
| Power | `voice-twin`, Agent Plugins format, installed with `kiro-cli powers install` |
| MCP | `.kiro/settings/mcp.json`: Playwright and fetch |

## Kiro IDE, CLI, Web, Crew?

Kiro CLI 3.8.1 only, on the V3 engine, in non-interactive mode (`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace`), with `--mode spec` for spec work and `--resume-id` to continue a spec session. We did not use the IDE, Web or Crew, so we cannot compare them. We wrote everything in the formats the docs say are shared across the IDE 1.0 and CLI V3: hooks as `.kiro/hooks/*.json` with `"version": "v1"`, agents in `.kiro/agents/`, skills in `.kiro/skills/`.

Things the CLI taught us:
- Spec mode asks "Requirements or Technical Design first?" and, with no one to answer, picks requirements first and runs a `feature-requirements-first-workflow` sub-agent. Once it stopped after requirements to ask which phase was next, so we resumed that session with `--resume-id` and it kept its context.
- Four sessions at once got `ClientThrottleError`. Three at a time worked. After that we queued runs one at a time.
- `/spec analyze_requirements` is interactive: its clarifying questions stream into chat and the answers edit `requirements.md`. See the Analyze Requirements section below for what happened when we tried it.

## Vibe coding: how we structured conversations

Every Kiro conversation was one prompt with four parts, because nobody could answer follow-up questions in non-interactive mode:
1. The goal and the exact files to create or change.
2. The files to read first, including the hand-written draft, so Kiro had the intent and the real code.
3. The rule for conflicts: follow the code unless it breaks a steering rule, and then list it as an open issue with a Fix task.
4. Hard limits: which files it may not touch, which checks to run, and "tick a checkbox only when verified".

Kiro kept to the limits. When a task needed a file outside them (a comment in `app/layout.tsx`, a baseline fixture in `lib/__fixtures__/`), it said so and chose an in-bounds alternative instead of editing the file.

Most impressive generation: the bugfix for `lib/fallback.ts`. Kiro wrote the tests first and showed three of them failing on the old code, recorded a byte-for-byte baseline of the old output so preservation tests could prove nothing else changed, then measured that function words alone gave unrelated messages a lexical score up to 0.43 while real topical overlap scored 0.51 to 0.82, and set the reuse threshold to 0.45 with that reasoning in a code comment. It then scored the new answers with our `likeness-check` skill: 88 average likeness against Mara.

## Agent hooks

| Hook | Trigger | What it does |
|---|---|---|
| `fixtures-and-tests` | `PostFileSave` on `lib/style.ts`, `game.ts`, `seed.ts`, `fallback.ts`, `replacement.ts`, `parse.ts`, `retrieve.ts` | regenerates the Mara style fixture and runs the tests, so a change to the stylometry shows up as a readable fixture diff |
| `likeness-calibration` | `PostFileSave` on `lib/style.ts`, `lib/fallback.ts` | asks the agent to check Mara's held-out likeness stays at 70 or more and a formal sentence stays low, adjusting only the weights |
| `copy-lint` | `PostFileSave` on UI `.tsx` | a grep for dashes, curly quotes, salesy words and capitalised whispers, then an agent review of organ captions and tone |
| `privacy-audit` | `PostFileSave` on `app/api/**`, `lib/server/**` | a grep for console logging, missing `server-only`, exposed secrets, voice-cloning parameters and disk writes, then a 9-point agent audit |
| `ui-check` | `PostFileSave` on UI and CSS | WCAG AA contrast of every token pair in `globals.css`, that every animation stops under reduced motion and `data-haunt="off"`, and no dashes in the saved file; then an agent review against the haunted-ui checks |
| `spec-sync` | `PostFileSave` on `.kiro/specs/*/requirements.md` | updates design and tasks when requirements change and fixes `_Requirements:_` references |
| `task-verify` | `PostTaskExec` | typecheck and tests after a spec task |
| `stop-verify` | `Stop` | typecheck, tests, ui-check, copy-lint and privacy-grep on files changed in the turn |
| `guard-secrets` | `PreToolUse` on read and shell | blocks reading or printing `.env` files and the model key file (exit 2) |

What fired, from Kiro's own session records (`ContextualHookInvoked` events): `guard-secrets` 154 times, `spec-sync` 11 times. In one spec run Kiro wrote that the `PostFileSave` hook on `requirements.md` asked it for a changed-criteria list and updates to design and tasks, and it folded that into its pass.

What did not fire, and why: the file-save hooks on app code never ran during Kiro's task runs. Kiro edited those files through shell commands (it reported "BSD sed failed on the first command... I'll use perl"), and `PostFileSave` fires only for the agent's own write tools. We added the `stop-verify` hook on `Stop` so the same checks run at the end of every turn no matter how files were edited. Run by hand, the hook scripts found real issues in the Claude Code-written server code: `console.warn` calls that log `e.message`, and no `import "server-only"` in `lib/server/`. Kiro's spec runs found the same issues independently.

## Spec-driven development

One spec per organ of the twin, so the Frankenstein idea is also the spec structure: `organ-tongue-style-profile`, `organ-memory-retrieval`, `organ-mouth-drafting`, `organ-ear-voice-ingest`, then `whos-real-game`, `escalation-and-replacement` and the cross-cutting `consent-and-labelling`. Plus the bugfix spec `fallback-question-answers`.

How they were made: a Claude Code agent wrote short first drafts from the product brief. Kiro spec mode then rebuilt each spec from the draft plus the code that already existed. That order mattered. The app was partly built before the specs, so the useful job for a spec was to say exactly what the code does, hold it to the steering rules, and turn every gap into a numbered Fix task. Kiro's specs replaced the draft's guesses with the code's real numbers (`MAX_ROUNDS` is 50, the twin answers when the host answers, the newest 800 samples are embedded, not 2,000).

How it compared to vibe coding: the specs found about 40 open issues that the vibe-coded build had missed. Some examples:
- The game reveal says the twin's answer came from gpt-5.4-mini even when the offline fallback wrote it.
- The copy-to-clipboard label could be switched off and read "drafted with my Doppel".
- The sender picker showed only 8 names, so a user in a big group chat could not pick themselves.
- Picking a speaker after the sample voice note added Mara's words to the user's own twin.
- The simulated friend in solo mode pushed the real replacement meter.
- A corrupt stored vector made drafting fail with no drafts.

Each one has a Fix task linked to the rule it breaks.

## Steering

What made the biggest difference was `consent-and-labelling.md` on `always`, with numbered hard rules. Every spec run cited those numbers ("breaks consent rule 3") and used them to decide whether a code difference was an open issue or just a different choice. The second was telling Kiro in each prompt that the code wins unless it breaks a steering rule.

Inclusion modes used:
- `always` for product, tech, structure and the hard rules.
- `fileMatch` for voice-and-tone (UI files) and design-system (UI and CSS).
- `auto` for `mara-persona`, which loads when work touches the seed twin or judges a draft.
- `manual` for `ship-check`. The v1 hook schema has no manual trigger, and the docs point on-demand workflows to manual steering, so the release checklist is a `/ship-check` command.

`design-system.md` links live files with `#[[file:...]]` (the tokens in `app/globals.css`, the haunted-ui skill).

## UI work with the design skills active

The design skills (haunted-ui, analog-occultism, horror-design, footage-effects, taste-skill, unslop-ui, unslop-writing, web-design-guidelines) were copied into `.kiro/skills/` and the design-system steering was rewritten around them before Kiro built `lib/haunt.ts` and `components/HauntToggle.tsx`.

With them active, Kiro got the structure right:
- three tiers resolved by a pure, testable function;
- a real radiogroup with roving tabindex and arrow keys that wrap;
- 44 px targets;
- a note when the browser asks for less motion;
- no animation in the toggle itself.

It also found a real bug: the inline pre-paint script would flip the tier after hydration.

Where it fell short: the art direction had changed from CRT to Victorian spirit photography between our rewrite of the steering and its run. It still styled the selection with `--phos` (now an alias for the twin's cyanotype blue, which must mean only the twin), set labels in monospace (now only for room codes), and wrote option copy about scanlines and glow. Reviewing with the same skills and steering, we fixed all three. Our honest read: the skills made Kiro's accessibility and structure better, but it followed token names more closely than the meaning written next to them.

## MCP

`.kiro/settings/mcp.json` adds the Playwright MCP server (a real browser for the 390 px walk in `/ship-check` and the `doppel-qa` agent) and the fetch server (to read API docs). The `doppel-qa` agent allows `@playwright` and `@fetch` and denies production deploys, env changes and pushes.

## Powers

We authored a small power, `voice-twin`, in the Agent Plugins format (`plugin.json`, `skills/`, `dev.kiro/INSTRUCTIONS.md`, `dev.kiro/steering/`). It packages what Doppel learned as something another app can reuse: a `style-profile` skill with a portable script that prints a writer's stylometric profile as numbers only; an `add-voice-twin` skill with the 7-step architecture; and steering with the ethics rules (own writing only, consent, labels, no voice cloning, on-device twin, one-tap delete). It was installed with `kiro-cli powers install ./.kiro/powers/voice-twin`. On Mara's 200 messages, its portable script agrees with the app's full `computeProfile` (lowercase 0.97, average 9.9 words, laugh "hahahah"). We did not install third-party powers.

## Analyze Requirements

<!-- filled in after the run -->
