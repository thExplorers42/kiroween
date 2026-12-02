# How Unmatch used Kiro

This is an honest account. Unmatch was built by Claude Code agents and Kiro CLI working together. This file says which parts Kiro did, which parts it didn't, and what each Kiro feature changed. Raw Kiro CLI output from the build is in [`kiro-log/`](kiro-log/).

Everything Kiro reads is in [`.kiro/`](.kiro/) at the repo root:

```
.kiro/
  steering/   product, tech, structure (always) · design-tone, privacy, red-flags, design-system (fileMatch) · scam-facts, playwright-walk (manual)
  specs/      onboarding-and-deck · uncanny-match · precognitive-chat · reveal-and-clone-report · check-a-match · scam-backstage · chat-content-filter (bugfix)
  hooks/      copy-tone-check · privacy-guard · scam-facts-guard · spec-sync · redflag-taxonomy-sync · ui-check
  agents/     unmatch-builder.json · scam-copy-reviewer.md
  skills/     add-playbook-beat (ours) · haunted-ui · emil-gestures · emil-choreograph · footage-effects · web-design-guidelines · unslop-ui · taste-skill
  settings/   mcp.json (playwright, fetch, scam-check)
powers/romance-scam-check/   a Kiro power we wrote: plugin.json, mcp.json, skills/, dev.kiro/
```

## Which Kiro: IDE, CLI, Web or Crew?

**Kiro CLI 3.8** (V3 harness), run headless from the project folder:

```bash
kiro-cli chat --no-interactive --trust-all-tools --mode spec "<feature or bugfix>"      # spec generation
kiro-cli chat --no-interactive --trust-all-tools --agent unmatch-builder "<tasks>"     # task execution
```

We didn't use the IDE, Web or Crew. Running the CLI headless suited our setup: a Claude Code orchestrator wrote the prompts, handed Kiro a spec or a task list, then reviewed and verified the output in a real browser. Spec mode asks clarifying questions ("feature or bugfix?", "requirements or design first?"). In non-interactive mode it takes the recommended option and says so in its final message, so we learned to state those answers in the prompt.

## Spec-driven development

Eight specs. Each has `requirements.md` (user stories with EARS criteria such as "WHEN the user focuses the message input THE SYSTEM SHALL show the match typing"), `design.md` (TypeScript interfaces, a mermaid sequence diagram, error handling, testing) and `tasks.md` (checkbox tasks linked to requirement numbers).

- **Generated in Kiro spec mode:** `scam-backstage`, written from a one-paragraph brief. Kiro used the fetch MCP server to check the citations we gave it, and changed three of them:
  - One link returned 403, so Kiro replaced it with the PubMed Central page.
  - Kiro read the 2005 paper and narrowed our claim. Resemblance made faces less attractive for short-term relationships, not equally attractive.
  - It found no source for "scam operations use written scripts". It replaced that line with a narrower claim from a 2025 arXiv study of 145 scam insiders, and labelled our own interpretation as ours.

  We were wrong in two of those three places. Writing the spec first caught it before the copy shipped.
- **Executed by Kiro from specs:**
  - `check-a-match` tasks 2.2 to 2.7 and 3.1 to 3.3 produced `src/screens/Check.tsx`, `src/lib/redact.ts` and its test.
  - Every required task in `scam-backstage` produced `src/lib/backstage.ts`, `src/data/backstage.ts`, eight fast-check property tests and the first version of `src/screens/Backstage.tsx`.
  - Kiro ticked tasks only when they were done. It left task 2.5 (the mirroring question) open because it wasn't built, and said so.
- **Bugfix spec (generated in spec mode):** `chat-content-filter/bugfix.md` covers a real production bug. Azure's jailbreak filter silently blocked one chat beat because our prompt called the character a "romance con". The spec records the root cause, the fix, the behaviour that must stay the same, and two regression checks, both written by Kiro. `src/lib/beats.test.ts` fails if words that trip the filter return to the prompts. `scripts/smoke-chat.mjs` checks each beat against production, and its first run passed 4 of 4 with model-written replies ([`kiro-log/smoke-chat.txt`](kiro-log/smoke-chat.txt)).
- **Second bugfix spec, owned by Kiro end to end:** `checker-calibration/` started from a judge report: Check a match rated an ordinary "I'll pay you back for the coffee… text me on WhatsApp" message High risk, and missed "I feel like I've known you forever". Kiro wrote `bugfix.md` in spec mode, wrote `tasks.md`, then changed the steering file first, recalibrated `src/lib/redflags.ts` (a direct ask is needed for High, and weak hits alone cap at Elevated), added the love-bombing patterns, regenerated the power's `redflags.mjs` and added `src/lib/redflags.test.ts`, which includes a parity test between the two engines. All 6 tasks are ticked and 74 tests pass. Full transcript: [`kiro-log/checker-calibration.txt`](kiro-log/checker-calibration.txt).
- **Written by the orchestrator:** the other four feature specs, from the brief, before the code. Kiro's spec-sync hook kept their tasks in step when requirements changed.

**Compared with vibe coding:** a spec costs one slow pass up front. In return, Kiro's output was right the first time on the hard parts: the empty-chat fallback, the citation rules and the stage-reached logic, all handled because the EARS criteria named them. The property tests from the backstage spec paid off later. When we changed the build-time format, the tests failed at once and showed exactly which promise we had broken.

## Agent hooks

Six hooks in the v1 JSON format (`.kiro/hooks/<id>.json`, trigger `PostFileSave` with a path regex). Each one is specific to this product:

| Hook | Fires on | What it does |
| --- | --- | --- |
| `copy-tone-check` | `src/**/*.tsx`, `src/data/**` | Checks new UI strings against `design-tone.md` and `red-flags.md`. No accusations ("is a scammer"), no em dashes, verb-first buttons, one primary action per screen. |
| `privacy-guard` | `src/lib/**`, `api/**` | Flags any upload or persistence of photo data, any network call made without opt-in, and any secret in code. |
| `scam-facts-guard` | `src/data/awareness.ts` | Every figure needs a source URL and a checked date (`scam-facts.md`). |
| `redflag-taxonomy-sync` | `src/lib/redflags.ts` | Keeps `red-flags.md` and the engine's ids, names and weights identical. |
| `spec-sync` | `.kiro/specs/**/requirements.md` | Updates design.md and tasks.md when requirements change. |
| `ui-check` | `src/screens|components|styles/**` | Contrast, reduced motion and effects tiers, no glitch on controls, 44px targets, one primary action at 390x844 (web-design-guidelines rules). |

**What they caught, from the Kiro logs:** during the Check a match build, the copy hook made Kiro remove a risk-card sentence that repeated its heading, and raise small buttons to 48px. The privacy guard confirmed that the only network call is the opt-in `/api/check`, which sends redacted text capped at 4,000 characters. During the backstage build, both hooks ran and passed after each save ("Copy check passed. Privacy guard passed.").

## Steering

Eight files, using three inclusion modes:

- **always:** `product.md`, `tech.md`, `structure.md`.
- **fileMatch:**
  - `design-tone.md`
  - `privacy.md` on `src/lib/**` and `api/**`
  - `red-flags.md` on the engine and data files
  - `design-system.md` on screens, components and styles
- **manual:** `scam-facts.md`, `playwright-walk.md`.

**The rule that changed output the most:** `red-flags.md` is the single source of truth for the ten scam categories. It was generated from the engine, so its ids, names, weights and "what to do" copy match the code exactly. Kiro's Check a match screen copied that wording word for word, never invented a category, and dropped AI findings whose id wasn't in the list. The next biggest was `privacy.md`. Kiro added redaction before the AI second opinion without being asked, because the steering says pasted messages never leave the device unredacted. Custom agents don't load steering automatically, so `unmatch-builder.json` lists the steering files under `resources`.

## Custom agents and skills

- **`unmatch-builder`** (`.kiro/agents/unmatch-builder.json`) did every task execution.
  - It loads steering and specs as resources.
  - It can write only to `src`, `api`, `public` and `tests`, and never to `.env*`.
  - It asks before running `vercel` or `git push`.
- **`scam-copy-reviewer`** is a read-only reviewer for scam copy.
- **Skills:**
  - `add-playbook-beat` is ours. It is the procedure for adding a chat beat so the lines, chips, AI instruction and backstage attribution stay consistent.
  - The design skills we actually used are copied in with their SOURCE files: haunted-ui, emil-gestures, emil-choreograph, footage-effects, web-design-guidelines, unslop-ui and taste-skill.
  - With them active, Kiro built the effects tiers (Full, Calm, Off). Its log names the rules it applied: haunted-ui section 3 for the tiers and the 3 Hz flash limit, emil-choreograph for a single hold-then-settle flip on mirrored chat lines instead of a stagger, and design-system.md for transform-and-opacity-only motion.

## MCP

`.kiro/settings/mcp.json` has three servers:

- **fetch:** Kiro used it while writing the backstage spec to read the DeBruine papers and the arXiv abstract. It got one 403 and worked around it. This is how the citations were checked rather than guessed.
- **playwright** (390x844 viewport): Kiro opened production Check a match, ran the scam example and read the result off the page ([`kiro-log/mcp-verification.md`](kiro-log/mcp-verification.md)). The full-flow judge walks were run by the orchestrator.
- **scam-check:** our own MCP server from the romance-scam-check power. It exposes `check_messages` and `list_red_flags`. Kiro called it on the same scam text it had run on the live page: both returned high risk and the same 9 of 10 categories.

What MCP enabled: Kiro checked facts against primary sources while it planned, which would otherwise have needed a separate research step. It also made the product's engine a tool that other agents can call.

## Kiro powers

We didn't install a third-party power. None of the curated ones (Figma, Supabase, Stripe, Netlify and others) fit a client-only app deployed on Vercel. Instead **we wrote one**: `powers/romance-scam-check/`, in the Agent Plugins format. It has:

- `plugin.json` with activation keywords such as "romance scam", "red flags" and "check a match".
- `mcp.json`, which starts the bundled zero-dependency MCP server (`${PLUGIN_ROOT}/lib/server.mjs`).
- `skills/add-scam-check/SKILL.md`, step by step instructions for adding Check a match to any messaging app.
- `dev.kiro/INSTRUCTIONS.md`.

Any dating or messaging app team can import it from the GitHub folder ("Add Custom Power → Import from GitHub") and get the same on-device check. It is the part of Unmatch most likely to outlive Halloween.

## What Kiro did not do

- Kiro did not do the face shader, the swipe deck, the chat engine, the Clone Report, the evidence wall or the deployment. Those were written by Claude Code.
- The orchestrator reviewed every Kiro change in the browser and fixed three things:
  - an unverified author name in a citation
  - a focus ring on a programmatically focused heading
  - the backstage background colour losing to the escalation palette

## Round 2 design concepts (2 Dec 2026)

- Kiro wrote `design/round2/lib/treat.js` and its demo page: canvas photo treatments (engraving, halftone, composite of several faces with weights, grain) driven by `data-` attributes. Log: `kiro-log/round2-treat.txt`.
- The three Round 2 mockups (`forced-card.html`, `composite.html`, `safelight.html`) use it to turn the persona headshots into engraved cards, identikit strips and darkroom prints. Claude Code wrote the pages and checked them at 1440 and 390.

## Final build: Composite with Swipe's polish (3 Dec 2026)

The owner picked Round 2 #5 "Composite" with Round 1 #2 "Swipe"'s polish. We wrote the spec
`.kiro/specs/composite-flow/` (requirements in EARS form, five tasks) and handed the most self-contained,
riskiest piece to Kiro CLI:

```
kiro-cli chat --no-interactive --trust-all-tools "Execute task 1 of .kiro/specs/composite-flow/tasks.md exactly as written ..."
```

Kiro wrote `src/components/SelfieCamera.tsx` and the `.cam*` / `.shutter` styles: front camera in a 3:4 frame
with an oval guide whose eye line comes from `TEMPLATE_EYES`, a mirrored 768x1024 capture, error mapping
(`NotAllowedError` to "denied", `NotFoundError` to "none") and track cleanup on unmount. It also applied the
`ui-check` steering on its own and raised the Cancel tap target from 44 to 48 px. Full log:
`kiro-log/composite-selfie-camera.txt`.

What we changed after review, and why: in a real browser the permission prompt can stay open, which left a
black frame. We added a "waiting for the camera" state, disabled the shutter until the video plays, and put
"Choose a photo instead" and "Use a sample photo" under the camera at all times (requirement R1.3/R1.4).
