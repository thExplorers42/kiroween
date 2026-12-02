# Familiar

**Your Kiro specs already describe how your app should be used. Familiar folds them into a ghost that teaches it.**

Familiar is an open-source kit that adds a paper ghost guide to any web app. `familiar build` compiles the app's `.kiro/` folder (requirements, tasks, bugfix specs, steering, hooks) into a manifest. One script tag then gives the app:

- **A tour of what shipped.** One stop per requirement that has a ticked task. The ghost folds itself into a paper arrow beside each section, and every balloon cites its spec.
- **Help when you're stuck.** Sit on an empty field, or hit the same error twice, and it unfolds with that field's rule and any jargon in the label.
- **Errors that make you smile and still say what to tap next.** `HB-VAL-0113: NINO fails checksum mask` becomes "That National Insurance number is wearing the wrong coat. **Type it as two letters, six numbers, then A, B, C or D, like QQ 12 34 56 C.**" The original stays one tap away.

**Who it's for:** small teams building with Kiro who ship forms and checkouts without a UX writer or a product-tour budget, and the people stuck on those forms at 11pm.

**Why it matters:** product tours drift from the product, and error copy is written by whoever wrote the validator. The acceptance criteria in your specs already say exactly how every field should behave. Familiar puts that in front of the user, and a Kiro hook recompiles it every time a spec changes.

## Live

| | |
|---|---|
| Kit and docs | https://kiroween-familiar.vercel.app (paste your own error into the "try it" box) |
| Demo 1: council housing benefit form, ghost Edith | https://kiroween-familiar-form.vercel.app |
| Demo 2: candle shop checkout, ghost Wick | https://kiroween-familiar-shop.vercel.app |

Try the form: press **Fill with common mistakes**, then flip **Before / With Edith** in the top bar.

## Measured

`site/build.mjs` scores every spec'd error in both demos, before and after the ghost:

| | Says what to do next | Leads with a validator code | Reading ease (Flesch) |
|---|---|---|---|
| Edith (25 errors) | 0 % → 100 % | 100 % → 0 % | 40 → 87 |
| Wick (31 errors) | 32 % → 100 % | 100 % → 0 % | 62 → 85 |

## Install (three commands, two lines of HTML)

```bash
npm i -D github:thExplorers42/familiar
npx familiar init --name Wisp
npx familiar build --kiro .kiro --out public
```
```html
<familiar-ghost manifest="/familiar.manifest.json"></familiar-ghost>
<script src="/familiar.js" defer></script>
```

Kit reference (spec conventions, element attributes, live-rewrite endpoint, CLI, MCP tools): [kit/README.md](kit/README.md).

## Repository

```
.kiro/            how the kit itself was built with Kiro (steering, specs, hooks, agent, skills, MCP)
kit/              the skeleton: compiler, CLI, MCP server, paper runtime <familiar-ghost>, serverless handler, tests
power/familiar/   a Kiro power (Agent Plugins format) that teaches Kiro to add the ghost to any project
apps/benefits/    demo 1 with its own .kiro (Edith is compiled from it)
apps/shop/        demo 2 with its own .kiro (Wick is compiled from it); built by Kiro from its specs
site/             landing page with its own .kiro (Wisp is compiled from it)
design/           the look target for the origami ghost
kiro-log/         raw Kiro CLI transcripts
```

## Run locally

Node 20+. No dependencies for the kit.

```bash
npm test                                   # kit tests
cd apps/benefits && npm run familiar       # compile Edith from apps/benefits/.kiro
python3 -m http.server 4173 -d public      # open http://localhost:4173
```

Live rewrites of unknown errors need `FAMILIAR_LLM_BASE_URL` and `FAMILIAR_LLM_KEY` (any OpenAI-compatible endpoint) on the serverless host. Without them the ghost uses deterministic offline rewrites. Known errors never need the network: their rewrites are generated once with `npm run familiar:rewrite` and cached in `familiar.rewrites.json`.

## Kiro

Familiar is built for Kiro and with Kiro: Kiro CLI spec mode wrote the shop's specs, Kiro executed the shop's tasks, agent hooks recompile each ghost when a spec is saved, and the kit ships as a Kiro power with an MCP server. The full account, with transcripts, is in [KIRO.md](KIRO.md).

## Licence

MIT. Hollowmere Borough Council and Tallow & Wick are fictional.
