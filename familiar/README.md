# Familiar

**Your Kiro specs already describe how your app should be used. Familiar folds them into a ghost that teaches it.**

## How Kiro built this

```mermaid
flowchart LR
  subgraph ROOT["Root .kiro: building the kit"]
    RS["steering<br/>always: product.md · tech.md · structure.md<br/>fileMatch: design-system.md · runtime-a11y.md<br/>auto: writing.md · manual: kiro-formats.md"]
    RSP["specs/manifest-compiler<br/>requirements.md, design.md, tasks.md"]
    RH["hooks/kit.json<br/>PostFileSave kit/src: node --test, rebuild demo ghosts<br/>PreToolUse write: guard-generated.mjs<br/>Stop: review ghost copy"]
    RA["agents/ghost-writer.json<br/>may write only app specs,<br/>ghost-voice.md and familiar.rewrites.json"]
    RSK["skills<br/>review-ghost-copy · papercraft · haunted-ui<br/>animate · choreograph · web-design-guidelines · unslop"]
    RM["settings/mcp.json<br/>familiar MCP · playwright"]
  end
  subgraph APPS["apps/shop/.kiro · apps/benefits/.kiro · site/.kiro"]
    AS["steering<br/>error-copy.md · ghost-voice.md: fileMatch<br/>test-cards.md: auto, shop only"]
    ASP["specs<br/>shop: cart · delivery · payment<br/>bugfix: raw-error-text · decline-survives-blur<br/>benefits: about-you · household · home-and-rent · money · declaration<br/>site: landing"]
    AH["hooks/familiar.json<br/>PostFileCreate spec: add anchors and Fix lines<br/>PostFileSave spec or steering: npm run familiar<br/>PostTaskExec: build and check<br/>PostFileSave public: familiar audit · ui-check<br/>site: recompile and ui-check only"]
  end
  KIT["kit/<br/>compiler · CLI · MCP server · runtime"]
  APPCODE["apps/shop/public<br/>index.html · shop.js · pay.js<br/>written by Kiro from the specs"]
  MAN["public/familiar.manifest.json<br/>the ghost Wisp"]
  PWR["power/familiar<br/>plugin.json · mcp.json<br/>skills add-familiar · write-ghost-specs"]

  RS --> RSP
  RSP -->|"Kiro executed open tasks"| KIT
  RH -.->|"on save"| KIT
  RSK -->|"review-ghost-copy"| RA
  RA -->|"edits"| ASP
  RM -.->|"familiar_preview_error"| ASP
  AS --> ASP
  ASP -->|"Kiro executed shop tasks"| APPCODE
  ASP -.->|"on save"| AH
  AH -.->|"familiar build"| MAN
  KIT -->|"compiles specs and steering"| MAN
  KIT -->|"packaged as"| PWR
```

- [KIRO.md](KIRO.md): which parts Kiro wrote and which we wrote, run by run, with [`kiro-log/`](kiro-log/) transcripts as proof.
- Specs Kiro wrote in spec mode, then built: [`apps/shop/.kiro/specs/`](apps/shop/.kiro/specs/) (`payment`, `cart`, `delivery`, and the bugfix specs `raw-error-text` and `decline-survives-blur`). The kit's own spec: [`.kiro/specs/manifest-compiler/`](.kiro/specs/manifest-compiler/).
- Hooks: [`apps/shop/.kiro/hooks/familiar.json`](apps/shop/.kiro/hooks/familiar.json) recompiles the ghost whenever a spec is saved; [`.kiro/hooks/kit.json`](.kiro/hooks/kit.json) guards the kit.
- Steering that makes specs ghost-ready: [`error-copy.md`](apps/shop/.kiro/steering/error-copy.md) and [`ghost-voice.md`](apps/shop/.kiro/steering/ghost-voice.md). Agent: [`ghost-writer`](.kiro/agents/ghost-writer.json). Power: [`power/familiar/`](power/familiar/).

## Architecture

```mermaid
flowchart TD
  subgraph BUILD["Build time: npx familiar build"]
    KS[".kiro/specs and .kiro/steering"]
    CMP["kit/src/compile.mjs<br/>requirements, tasks, bugfix, steering"]
    BLD["kit/src/build.mjs"]
    MAN["public/familiar.manifest.json<br/>tour stops, fields, errors, persona"]
    RWC["familiar.rewrites.json<br/>cached rewrites of known errors"]
    RT["public/familiar.js<br/>copied runtime"]
    HC["api/_familiar/<br/>copied rewrite handler"]
    KS --> CMP --> BLD
    BLD --> MAN
    BLD --> RWC
    BLD --> RT
    BLD --> HC
  end
  subgraph BROWSER["Browser"]
    PAGE["App page<br/>role=alert · .field-error · .error-message"]
    GH["familiar-ghost custom element<br/>kit/src/familiar.js · paper-art.js"]
    LST["localStorage<br/>seen, muted, plain errors, haunt tier"]
    PAGE --> GH
    GH --> LST
  end
  subgraph HOST["Vercel: site, apps/benefits Rentwise, apps/shop Wick and Co."]
    STATIC["static public/"]
    FN["api/familiar.js<br/>kit/src/server.mjs: manifest, cache,<br/>rate limit, LLM, offline fallback"]
  end
  LLM["OpenAI-compatible LLM<br/>FAMILIAR_LLM_BASE_URL<br/>default gpt-5.4-mini"]
  subgraph DEV["Developer tools"]
    CLI["kit/bin/familiar.mjs<br/>init · build · check · audit"]
    MCPS["kit/bin/familiar-mcp.mjs<br/>stdio MCP server for Kiro"]
  end

  MAN --> STATIC
  RT --> STATIC
  HC --> FN
  STATIC -->|"script tag and manifest"| GH
  GH -->|"POST unknown error, when endpoint is set"| FN
  FN -->|"chat/completions"| LLM
  BLD -.->|"--rewrite, once per known error"| LLM
  CLI --> BLD
  MCPS --> CMP
  MCPS --> BLD
  CLI --> CMP
```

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
| Demo 1: Rentwise, a rent and council tax help form | https://kiroween-familiar-form.vercel.app |
| Demo 2: Wick & Co., a candle shop checkout | https://kiroween-familiar-shop.vercel.app |

The same ghost, Wisp, lives in both. Press **Fill with common mistakes** (Rentwise) or **Try with mistakes** (Wick & Co.): every field fills with a realistic mistake, Wisp steps in with the first fix, and every error is rewritten in place. Tap **original** on any error to see what the app really said. In the shop, card 4000 0000 0000 0002 is declined.

## Measured

`site/build.mjs` scores every spec'd error in both demos, before and after the ghost:

| | Says what to do next | Leads with a validator code | Reading ease (Flesch) |
|---|---|---|---|
| Rentwise (26 errors) | 0 % → 100 % | 100 % → 0 % | 39 → 88 |
| Wick & Co. (31 errors) | 32 % → 100 % | 100 % → 0 % | 62 → 86 |

## Install

Zero config, any site: paste two lines before `</body>`. The ghost rewrites whatever your page shows in `role="alert"`, `.field-error` or `.error-message`.

```html
<script src="https://kiroween-familiar.vercel.app/familiar.js" defer></script>
<familiar-ghost></familiar-ghost>
```

With Kiro specs (tours, your specs' exact fixes, a hook that recompiles on save):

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
apps/benefits/    demo 1, Rentwise, with its own .kiro (its ghost is compiled from it)
apps/shop/        demo 2, Wick & Co., with its own .kiro; built by Kiro from its specs
site/             landing page with its own .kiro (Wisp is compiled from it)
design/           the picked design (C · Bold with Cut-out) and its system, SYSTEM.md
kiro-log/         raw Kiro CLI transcripts
```

## Run locally

Node 20+. No dependencies for the kit.

```bash
npm test                                   # kit tests
cd apps/benefits && npm run familiar       # compile the Rentwise ghost from its .kiro
python3 -m http.server 4173 -d public      # open http://localhost:4173
```

Live rewrites of unknown errors need `FAMILIAR_LLM_BASE_URL` and `FAMILIAR_LLM_KEY` (any OpenAI-compatible endpoint) on the serverless host. Without them the ghost uses deterministic offline rewrites. Known errors never need the network: their rewrites are generated once with `npm run familiar:rewrite` and cached in `familiar.rewrites.json`.

## Kiro

Familiar is built for Kiro and with Kiro: Kiro CLI spec mode wrote the shop's specs, Kiro executed the shop's tasks, agent hooks recompile each ghost when a spec is saved, and the kit ships as a Kiro power with an MCP server. The full account, with transcripts, is in [KIRO.md](KIRO.md).

## Licence

MIT.
