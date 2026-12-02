# How Kiro was used to build Familiar

Familiar was built by a small team using two kinds of AI tooling: **Kiro** (Kiro CLI 3.8.1, the V3 agent harness) and Claude Code agents. This file says which parts each did. Raw Kiro CLI transcripts are in [`kiro-log/`](kiro-log/). Familiar is also a tool *for* Kiro: it compiles a project's `.kiro/` folder into a ghost guide, so the `.kiro/` folders here are the product's input as well as our process.

## Where the `.kiro` folders are

| Folder | What it drives |
|---|---|
| [`.kiro/`](.kiro/) | Building the kit itself: steering, hooks, the `ghost-writer` agent, skills, MCP config |
| [`apps/benefits/.kiro/`](apps/benefits/.kiro/) | Edith, the ghost of the benefits form, is compiled from these specs and steering |
| [`apps/shop/.kiro/`](apps/shop/.kiro/) | Wick, the ghost of the shop; Kiro wrote these specs and built the shop from them |
| [`site/.kiro/`](site/.kiro/) | Wisp, the ghost on the landing page |
| [`power/familiar/`](power/familiar/) | A Kiro power that teaches Kiro to add Familiar to any project |

## Which Kiro surfaces we used

**Kiro CLI** for everything. We drove it headless (`kiro-cli chat --no-interactive --trust-all-tools`), in spec mode (`--mode spec`), resumed sessions (`--resume`), validated our custom agent (`kiro-cli agent validate`), and installed the power (`kiro-cli powers install`). We did not use the IDE, Kiro Web or Kiro Crew. The CLI fitted how we worked: long specs and task runs went to the background while we reviewed the previous result.

## Spec-driven development

**How we structured specs.** One spec per thing a user sees. The benefits form has five specs, one per form section (`about-you`, `household`, `home-and-rent`, `money`, `declaration`). The shop has three, one per checkout step (`cart`, `delivery`, `payment`), plus a bugfix spec. Every requirement carries a `<!-- familiar: anchor="#id" -->` comment, and every error criterion quotes the exact error string with `- Fix:` and `- Field:` sub-bullets. Those conventions live in the `error-copy.md` steering file, so Kiro follows them without being told each time.

**Kiro wrote the shop's specs in spec mode.**

| Run | Command | Result |
|---|---|---|
| [`01-spec-payment.txt`](kiro-log/01-spec-payment.txt) | `kiro-cli chat --no-interactive --trust-all-tools --mode spec "Create a feature spec named 'payment' …"` | 17 requirements in EARS, a Glossary, anchor comments, 12 coded errors with Fix and Field lines. Kiro ran our `familiar check`, saw "0 tour steps", and traced it to a bug in our parser (below). |
| [`02-spec-payment-design-tasks.txt`](kiro-log/02-spec-payment-design-tasks.txt) | `--resume --mode spec "…keep at most 4 tour stops… then write design.md and tasks.md"` | design.md with a mermaid sequence diagram of the 3-D Secure dialog and correctness properties; tasks.md with optional property-test tasks (`[ ]*`) and checkpoints. Kiro flagged a contradiction in its own design (card 0119) and asked us to decide. |
| [`03-spec-cart-delivery.txt`](kiro-log/03-spec-cart-delivery.txt) | `--mode spec "Create two feature specs … cart … delivery"` | Full requirements, design and tasks for both, modelled on the payment spec. |

**Kiro found a real bug in our kit while writing a spec.** Kiro writes `## Glossary` before `## Requirements`. Our compiler's glossary branch swallowed every heading after it, so the payment spec compiled to zero tour steps. Kiro reported it, proposed two fixes, and left the kit alone because it was outside the app folder. We fixed the parser and added the regression test `a Kiro-style Glossary before the requirements does not hide them (regression found by Kiro)` in `kit/test/compile.test.mjs`. Writing the conventions down as steering is what let Kiro spot the mismatch.

**Kiro executed the shop's tasks.** [`04-execute-shop-tasks.txt`](kiro-log/04-execute-shop-tasks.txt) (cart, delivery) and [`04b-execute-payment-tasks.txt`](kiro-log/04b-execute-payment-tasks.txt) (payment): `kiro-cli chat --no-interactive --trust-all-tools "Execute all tasks in .kiro/specs/cart/tasks.md …"`, one session per spec. The first payment session stopped after a minute with no output; a rerun completed it. After payment, the shop had 102 passing tests. Kiro wrote `public/index.html`, `public/shop.js`, `public/styles.css` and the property tests in `tests/` (fast-check), ticked the checkboxes, and ran `npm test`, `familiar audit` and our UI check. Its own summaries list what it could not verify.

**Bugfix spec from QA.** Our browser QA found that Kiro had built its own error rewriting into the shop: each `.field-error` showed the spec's Fix text and an in-app "original" button. That duplicated the product. Wick could not match the coded string, guessed a rewrite, and users saw two "original" buttons. We asked Kiro for a bugfix spec ([`07-bugfix-raw-error-text.txt`](kiro-log/07-bugfix-raw-error-text.txt)). It wrote [`apps/shop/.kiro/specs/raw-error-text/bugfix.md`](apps/shop/.kiro/specs/raw-error-text/bugfix.md) with 7 current-behaviour, 8 expected-behaviour and the unchanged-behaviour clauses, then a design and tasks. It wrote a bug-condition test, watched it fail on the old code, fixed `shop.js` and `pay.js`, and added a preservation test that passed before and after. Result: 108 tests pass, `familiar audit` reports 30 strings matched and 0 unknown, and the UI check is clean. Kiro also told us its sub-agent runner rejected the task dispatches, so it ran the tasks itself.

**Kiro found bugs in our kit three times.** The Glossary parser bug (spec mode, run 01). The audit flagging a string shared by two criteria as unused (delivery run). The audit missing strings with an apostrophe, like `"invalid_cvc: Your card's security code…"` (payment run). Each is fixed, with a test in `kit/test/`.

**A spec for the kit, written after the code.** The kit was built by direct prompting, so it had no spec. We asked Kiro in spec mode to write one from the existing code ([`10-spec-manifest-compiler.txt`](kiro-log/10-spec-manifest-compiler.txt)): [`.kiro/specs/manifest-compiler/`](.kiro/specs/manifest-compiler/) has requirements, a design with a "Gaps and Disagreements" section, and tasks. It ticked only the tasks an existing test already proved (14) and left 50 open, mostly missing tests. It also found five places where `kit/README.md` disagreed with the code, which we fixed. Then Kiro executed the open tasks ([`11-execute-manifest-compiler-tasks.txt`](kiro-log/11-execute-manifest-compiler-tasks.txt)). It added 33 test files, including a parity test that checks the browser runtime's copy of the error matcher gives the same answers as the Node one over 221 seeded messages. It fixed two small bugs it had recorded: duplicate LLM calls for identical messages in one rewrite run, and a stale cached fix after a Fix line is removed. The kit went from 3 test files to 36, with 155 tests passing. Kiro left four questions for a human (CLI help wording, whether to keep an unused field, whether to honour steering `inclusion`); we answered them in the design and ticked the last task.

**How it compared to vibe coding.** We built the kit and the benefits form by direct prompting (Claude Code), and the shop spec-first in Kiro. With spec mode, the shop's error strings, fixes and tour anchors existed before any code, so the code had a checklist to match (`familiar audit` reported 0 unknown strings after each Kiro task run). Spec mode was slower to first pixel. It also surfaced decisions we would otherwise have made by accident, like what card 0119 should do. Prompting directly was faster for the kit, where we were inventing the format as we went.

**A bugfix spec from the final end-to-end pass (3 Dec).** Walking the shop as a customer, we found that a declined card's explanation vanished as soon as the customer tapped anywhere else: the blur check saw a well-formed card number and removed the error, rewrite and all. We fixed `pay.js`, then gave Kiro the bug in spec mode ([`12-bugfix-decline-survives-blur.txt`](kiro-log/12-bugfix-decline-survives-blur.txt)). It wrote [`apps/shop/.kiro/specs/decline-survives-blur/`](apps/shop/.kiro/specs/decline-survives-blur/) (current, expected and unchanged behaviour, in the same format as `raw-error-text`), then ran the tasks. It added `tests/pay-decline-blur.test.mjs`, checked that it fails against the old `pay.js` from git history and passes now, and extended it to the insufficient-funds and expired-card declines. The shop suite went from 108 to 113 tests.

## Agent hooks

All hooks use the current v1 format (`.kiro/hooks/<name>.json`, `"version": "v1"`, PascalCase triggers), checked against kiro.dev/docs on 2 Dec 2026.

| Hook | Trigger | Action | What it does for us |
|---|---|---|---|
| Recompile the ghost (`apps/*/.kiro/hooks/familiar.json`, `site/.kiro/hooks/familiar.json`) | `PostFileSave` on `.kiro/(specs\|steering)/*.md` | command: `npm run -s familiar` | The ghost never says something the spec no longer says. |
| Audit error strings | `PostFileSave` on `public/*.js\|html` | command: `familiar audit` | Lists coded error strings in the code that no spec describes, so no error ships without an author-written fix. |
| Make a new spec ghost-ready | `PostFileCreate` on `requirements.md\|bugfix.md` | agent prompt | Adds anchor comments and Fix/Field lines following `#error-copy` and `#ghost-voice`, then runs `familiar:check`. |
| Check after each task | `PostTaskExec` | command: build + check | A task that adds a validator must also add its Fix line. |
| UI check | `PostFileSave` on `public/*.css\|html` | command: `kit/bin/ui-check.mjs` | Contrast pairs, reduced-motion coverage, banned motion (`transition: all`, `scale(0)`, `ease-in`, ungated hover), labels. |
| Kit tests and demo rebuild (`.kiro/hooks/kit.json`) | `PostFileSave` on `kit/src` | command | Runs `node --test`, rebuilds both demo ghosts. |
| Block hand edits to generated files | `PreToolUse` on `write` | command (`kit/bin/guard-generated.mjs`, exit 2 blocks) | `familiar.js`, the manifest and `api/_familiar/` are build output. |
| Review ghost copy | `Stop` | agent prompt | Uses the `review-ghost-copy` skill when a turn changed specs or cached rewrites. |

**Evidence that the recompile hook works.** [`06-edit-spec-hook-recompiles.txt`](kiro-log/06-edit-spec-hook-recompiles.txt): we asked Kiro to rewrite one Fix line in `apps/benefits/.kiro/specs/home-and-rent/requirements.md` and told it **not** to run any build. Kiro edited the line and even reminded us to run `npm run familiar`. It didn't need to: `public/familiar.manifest.json` changed from 12:52:00 to 12:53:59 and contained the new fix. The `PostFileSave` hook had run `familiar build`. The same hook rebuilt the shop's manifest while Kiro was writing the payment spec in run 01 (the shop's `public/familiar.manifest.json` appeared at 12:10, during that run).

**What the hooks changed.** The hook-fired rebuild exposed a design flaw: build-time rewrites were cached by message and fix, so editing a fix threw the cached joke away. We re-keyed the cache on the message and the ghost's voice. The audit hook's output, read by Kiro during the delivery run, exposed an audit limitation (two criteria sharing one error string); Kiro reported it and we fixed the audit.

## Steering

| File | Mode | Why |
|---|---|---|
| `product.md`, `tech.md`, `structure.md` (every folder) | `always` | Foundation. `product.md` also holds the user-facing glossary, which the ghost uses as its jargon decoder. |
| `apps/*/steering/ghost-voice.md` | `fileMatch` on `**/requirements.md`, `public/*.js`, `familiar.rewrites.json` | The ghost's persona. Read by Kiro when it edits error copy and by `familiar build` for the ghost's name, voice and never-list. |
| `apps/*/steering/error-copy.md` | `fileMatch` on specs and app code | The Familiar spec conventions. This made the biggest difference: Kiro's specs came out ghost-ready (anchors, quoted strings, Fix and Field lines) without being asked in each prompt. |
| `apps/shop/steering/test-cards.md` | `auto` (name + description) | Test card numbers and the processor's raw messages, pulled in only when the payment step is discussed. |
| `design-system.md` (root and each app) | `fileMatch` on UI paths | The origami medium, material laws, motion budget, tokens and look target; `#[[file:.kiro/skills/haunted-ui/SKILL.md]]` in the root one. |
| `.kiro/steering/runtime-a11y.md` | `fileMatch` on the runtime | Focus, live region and reduced-motion rules for the ghost. |
| `.kiro/steering/kiro-formats.md` | `manual` | Reference for the Kiro file formats the compiler parses; pulled in with `#kiro-formats`. |
| `.kiro/steering/writing.md` | `auto` | Plain-writing rules for docs. |

## Custom agent

[`.kiro/agents/ghost-writer.json`](.kiro/agents/ghost-writer.json): writes and reviews ghost copy. Scoped write permission to specs, cached rewrites and ghost-voice steering only (`kit/**` and `apps/*/public/**` denied), shell allowed only for `familiar` commands, steering and the `review-ghost-copy` skill as resources (custom agents don't load steering automatically). `kiro-cli agent validate` passes and `kiro-cli agent list` shows it as a v3 workspace agent.

## Skills

- [`.kiro/skills/review-ghost-copy/`](.kiro/skills/review-ghost-copy/SKILL.md): our own workflow for scoring every error's quip and fix (specific, fix-first, kind, short).
- Design skills we applied, copied with their licences and SOURCE files: `papercraft` (material and motion laws for the paper ghost), `haunted-ui`, `animate` and `choreograph` (Emil Kowalski's motion skills), `web-design-guidelines`, `unslop`. The shop and benefits folders carry `haunted-ui`, `animate` and `web-design-guidelines`.
- Kiro's log taught us something here: it skips a skill whose folder name differs from the `name:` in its SKILL.md (`skill.validation.failed … skill.name.mismatch` for `emil-animate`, whose name is `animate`). So during the shop's first build only `haunted-ui` and `web-design-guidelines` were active. We renamed the folders to match.

## MCP

- **Familiar MCP server** (`kit/bin/familiar-mcp.mjs`, stdio, zero dependencies): `familiar_explain`, `familiar_check`, `familiar_audit`, `familiar_preview_error`, `familiar_build`, `familiar_init`. Wired in each `.kiro/settings/mcp.json`. It lets Kiro answer "what will the ghost say now?" while you write a spec, which would otherwise mean building and opening the app.
- **Playwright MCP** (`@playwright/mcp`, headless, 390x844): during the delivery run Kiro reported loading the page in a browser at 390 px and 1280 px to check for horizontal scroll and the two-column layout.

## Kiro powers

We authored a power: [`power/familiar/`](power/familiar/) in the Agent Plugins format, with `plugin.json`, `mcp.json` (the Familiar MCP server via `npx -p github:thExplorers42/familiar familiar-mcp`), two skills (`add-familiar`, `write-ghost-specs`), and `dev.kiro/INSTRUCTIONS.md` plus an `auto` steering file with the spec conventions. [`05-power-install.txt`](kiro-log/05-power-install.txt): `kiro-cli powers install ./power/familiar` → `Installed power "familiar"`. Then in a fresh folder with one spec, Kiro loaded the power, started the MCP server from GitHub (`npx -p github:thExplorers42/familiar familiar-mcp`) and called `familiar_explain` and `familiar_preview_error` ([`08-power-mcp-in-a-fresh-project.txt`](kiro-log/08-power-mcp-in-a-fresh-project.txt)). That run found a bug: Kiro starts a power's server from the power's install folder, so the default `.kiro` path was wrong. We added MCP roots support, which Kiro does not send yet ([`09-power-mcp-roots.txt`](kiro-log/09-power-mcp-roots.txt)), so the tool descriptions and the power's instructions now tell the agent to pass the absolute path. We uninstalled the power after each test because the machine is shared with other projects. We did not install third-party powers.

## What Kiro did, and what it didn't

| Kiro did | Claude Code agents did |
|---|---|
| The shop's three feature specs (requirements, design, tasks), in spec mode | The kit: compiler, runtime, MCP server, serverless handler, CLI, tests |
| The shop's code and property tests, by executing its tasks | The benefits form and its specs; the landing page |
| The shop bugfix spec and its fix | The origami art and look target |
| A Fix-line edit that the hook turned into a rebuilt ghost | Steering, hooks, agent, power and skills authoring |
| Found the Glossary parser bug and the audit limitation | Reviews, deployment and verification |
| A spec for the existing kit, then its missing tests and two bug fixes | The four decisions Kiro left open in that spec |
