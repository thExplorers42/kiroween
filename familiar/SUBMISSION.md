# Devpost submission draft: Familiar

## Name

Familiar

## Tagline

Your Kiro specs already describe how your app should be used. Familiar folds them into a ghost that teaches it.

## Category

Skeleton Crew. The skeleton is `kit/` (compiler, CLI, MCP server, paper runtime, serverless handler, Kiro power). Two separate apps are built from it: `apps/benefits/` (Rentwise, a rent and council tax help form) and `apps/shop/` (Wick & Co., a candle shop checkout). Each app has its own `.kiro/` that its ghost, Wisp, is compiled from.

## Links

- Repository: https://github.com/thExplorers42/familiar
- Kit and docs: https://kiroween-familiar.vercel.app
- Demo 1: https://kiroween-familiar-form.vercel.app
- Demo 2: https://kiroween-familiar-shop.vercel.app
- Video: (to add)

## Inspiration

Floor Mesters, one of the judges, wrote that she wants "a ghost that guides me or an error message that makes me laugh. If I smile and still know what to tap next." We kept hitting the other side of that sentence on real public-service forms: `HB-VAL-0113: NINO fails checksum mask`, at 11pm, on a phone.

Teams building with Kiro already write down, precisely, how every screen should behave. Their acceptance criteria say what a valid postcode is and what the form shows when it isn't. That knowledge stays in `.kiro/specs` and never reaches the person filling in the form. Product tours cost money and drift from the product. Error copy is written by whoever wrote the validator. We wanted the spec itself to become the help.

## What it does

`familiar build` reads a web app's `.kiro/` folder and compiles it into a manifest:

- `### Requirement` headings with a `<!-- familiar: anchor="#id" -->` comment become tour stops. The user story's "so that" becomes the "why it matters" line.
- `WHEN … SHALL reveal …` criteria become "this part only appears if you…".
- `IF … SHALL show the error "…"` criteria, with a `- Fix:` line, become errors the ghost recognises, with the author's exact fix.
- `tasks.md` decides what is shipped: only requirements with a ticked task are toured.
- `bugfix.md` Expected Behavior replaces the old entry, so a bug fixed in the spec is fixed in the ghost.
- `steering/ghost-voice.md` gives the ghost its name, voice, banned jokes and fallback lines. Glossaries become a jargon decoder.

A drop-in web component, `<familiar-ghost>`, reads the manifest. The ghost is an origami paper sheet that guides by folding itself into what you need:

- On a first visit it offers a short tour. It folds down and a paper arrow with its eyes folds up beside each section. Each balloon cites its spec.
- When you sit on an empty field or hit the same error twice, it unfolds with that field's rule and any jargon in the label. It never steals focus.
- When an error appears it crumples into a ball, smooths itself out, and rewrites the message into a quip plus the literal fix. The original is one tap away.

Known errors are rewritten at build time by an LLM and cached in git, so the demo is instant and deterministic. Unknown runtime errors go to a small serverless endpoint with per-IP rate limiting, a hard cap and an offline fallback. A Kiro hook recompiles the ghost whenever a spec or steering file is saved.

Every spec'd error in both demos is scored before and after. Rentwise's 26 errors go from 0 % to 100 % "says what to do next" (Wick & Co.'s 31 from 32 % to 100 %), and Rentwise's reading ease rises from 39 to 88.

## How we built it

- The kit is plain Node and browser JavaScript with zero runtime dependencies: a compiler made of pure parsers for each Kiro file format, a Shadow DOM web component, a Node serverless handler, a stdio MCP server and 155 unit tests.
- The ghost's art is generated SVG (flat facets in three or four value steps, a cut edge, fibre, coloured shadows). Every motion is a rotation about a crease, using sampled paper-spring easings from the papercraft skill.
- Build-time rewrites use gpt-5.4-mini on Azure AI Foundry. Runtime rewrites call the same model through Vercel functions, guarded by rate limits and with an offline fallback.
- Three deployments on Vercel: the landing page (with its own ghost, Wisp, compiled from its own `.kiro`) and the two demos.

## How we used Kiro (summary; full account in KIRO.md)

- **Spec-driven development:** Kiro CLI spec mode (`--mode spec`) wrote the shop's payment, cart and delivery specs: requirements in EARS, design with correctness properties, and tasks. During spec generation Kiro found a real bug in our compiler (a Glossary section hid every requirement after it), which we fixed and covered with a regression test.
- **Task execution:** Kiro executed the shop's `tasks.md` files and built the checkout, including fast-check property tests.
- **Bugfix spec:** QA found that Kiro had re-implemented the ghost's rewrite inside the shop. A bugfix spec fixed it.
- **Agent hooks (v1 JSON):** recompile the ghost on spec save (`PostFileSave`), audit error strings on code save, lint after each spec task (`PostTaskExec`), make new specs ghost-ready (`PostFileCreate`, agent action), run UI checks after style changes, block edits to generated files (`PreToolUse`), and review ghost copy at the end of a turn (`Stop`). We verified that the recompile hook fires when Kiro edits a spec.
- **Steering:** `always`, `fileMatch`, `manual` and `auto` modes, with `#[[file:...]]` references. The ghost-voice steering is read by both Kiro and the compiler.
- **Custom agent:** `ghost-writer` (`.kiro/agents/ghost-writer.json`) with scoped write permissions and steering resources.
- **Skills:** `review-ghost-copy`, plus the design skills we used (papercraft, haunted-ui, emil-animate, emil-choreograph, web-design-guidelines).
- **MCP:** a Familiar MCP server (`familiar_explain`, `familiar_check`, `familiar_audit`, `familiar_preview_error`, `familiar_build`, `familiar_init`) and Playwright MCP, wired in `.kiro/settings/mcp.json`.
- **Kiro power:** `power/familiar` in Agent Plugins format (plugin.json, mcp.json, skills, dev.kiro steering), installed with `kiro-cli powers install`.

## Challenges

- Parsing what Kiro actually writes, not what we assumed. Kiro's Glossary-first layout hid every requirement from an early parser, and its `Component_Name` underscores were being stripped as Markdown italics, which mangled error codes like `invalid_number`. Tests now cover both.
- Keeping demos deterministic while using an LLM. We cache build-time rewrites keyed by the message and the ghost's voice, so editing a fix in a spec keeps the quip and needs no model call.
- Making paper motion feel physical without three.js in a drop-in kit: CSS 3D hinges with `linear()` spring easings, and three motion tiers so it degrades to calm or static.
- Accessibility for something whose whole point is to interrupt you: proactive offers never take focus, Escape and Nap always work, and every rewritten error keeps its original text.

## Accomplishments

- A Kiro spec edit changes what the ghost says, with no other step.
- Two very different apps share nothing but the kit, and each has its own ghost personality from steering alone.
- 0 % to 100 % actionable error copy on the benefits form, measured.

## What we learned

The spec is the most underused artefact in an app. Writing the Fix line next to the acceptance criterion made our error copy better before any LLM was involved.

## What's next

- Publish to npm and the Kiro powers registry.
- Framework adapters (React, Vue) that render the tour anchors from components.
- A "ghost coverage" report in CI: every validator string needs a Fix line.
- Localised ghosts from translated steering files.

## Built with

Kiro (CLI, spec mode, agent hooks, steering, custom agents, skills, MCP, powers), JavaScript, Node.js, Web Components, SVG, CSS 3D transforms, Vercel Functions, Azure AI Foundry (gpt-5.4-mini), Playwright.

## Bonus prizes checklist

- [ ] Best Startup Project: only if the team has a startup (the team adds website and LinkedIn).
- [ ] Best Student Project: only if every team member is a student.
- [ ] Bonus Blog: draft in `BLOG_DRAFT.md`; the team edits and publishes it on a third-party platform and adds the link.
- [ ] Social Blitz: a post starting with #KiroweenHackathon26 (two entries only).
- [x] Best Demo: automatic.
- Not eligible: Ghost of Kiroween Past, Kiro Crew.
