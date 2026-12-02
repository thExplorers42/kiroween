# Familiar kit

A ghost guide for any web app, compiled from the app's Kiro specs.

## Install

```bash
npm i -D github:thExplorers42/familiar
npx familiar init --name Wisp
npx familiar build --kiro .kiro --out public
```

```html
<familiar-ghost manifest="/familiar.manifest.json"></familiar-ghost>
<script src="/familiar.js" defer></script>
```

`init` adds two steering files (`ghost-voice.md`, `error-copy.md`) and a hooks file to `.kiro/`. It never overwrites an existing file. `build` writes `familiar.manifest.json` and `familiar.js` into `public/`.

## What gets compiled

| Kiro source | Manifest field | What the ghost does with it |
|---|---|---|
| `### Requirement N: Title` with `<!-- familiar: anchor="#id" -->` | `steps[]` | A tour stop that spotlights `#id` |
| `**User Story:** As a …, I want to X, so that Y` | `steps[].body`, `.why` | "Here you can X." and "So Y." in second person |
| `WHEN …, THE … SHALL reveal …`, or `when="…"` | `steps[].condition` | "This part only appears if …" when the section is hidden |
| `- Hint: …` under a criterion | `steps[].tips` | Tips in the tour bubble |
| `IF …, THEN THE … SHALL show the error "MSG"` | `errors[]` | Recognises MSG on the page (exact, `{placeholder}` regex, or code prefix) |
| `- Fix: …` and `- Field: #input` | `errors[].fix`, `.field` | The literal fix, and the rule shown before the user hits it |
| `tasks.md` `- [x]` + `_Requirements: 2.1_` | `steps[].shipped` | Only requirements with a ticked task get toured |
| `bugfix.md` Expected Behavior bullets | `errors[]` (`bugfix`) | Replace the feature spec's entry for the same message |
| `steering/ghost-voice.md` (or front matter `familiar: persona`) | `persona` | Name, greeting, voice rules, never-list, fallback quips, tour order |
| any steering or spec `## Glossary` | `glossary[]` | "Decode the jargon", and definitions inside hints. Spec terms written for the coding agent are left out: `Snake_Case` names, definitions with code, paths or `#ids`, and any bullet ending `<!-- familiar: private -->` |
| `.kiro/hooks/*.json` (v1) or `*.kiro.hook` (legacy) | `source.hooks` | `familiar check` warns when no hook recompiles the ghost |

If a spec folder has both `requirements.md` and `bugfix.md`, the `bugfix.md` is ignored. `tasks.md` is read only for folders with `requirements.md`, never for a bugfix-only folder.

Requirement comment attributes: `anchor`, `title`, `when`, `say` (overrides the derived sentence), `order`, `tour="off"` (hint source only, not a tour stop).

## The element

```html
<familiar-ghost
  manifest="/familiar.manifest.json"   (required)
  endpoint="/api/familiar"             live rewrites for errors no spec covers (optional)
  position="bottom-right"              or bottom-left
  idle="20"                            seconds on an empty field before offering help
  errors=".field-error, [role=alert]"  CSS selector for error elements
  intro="off"                          skip the first-visit offer
  rewrite="off"                        tours and hints only
  motion="calm"                        full, calm or off (reduced motion and high contrast force off)
  timeout="7000"                       ms to wait for a live rewrite before keeping the offline one
  paper="#f3e7d2"                      the ghost's paper colour, to match your brand
  accent="#8a3b1f"                     button colour
  accent-ink="#fbf6ea"                 text on accent buttons
  shadow="74 44 34"                    RGB triplet for the paper shadow tint
></familiar-ghost>
```

On screens up to 640px wide the ghost adds `104px` of room below the page (`padding-bottom` on `html`), so the last button can scroll clear of it. Set `--familiar-room: 0px` on `html` to turn that off.

You can also theme with CSS custom properties: `--familiar-sheet` (paper, same as `paper`), `--familiar-accent`, `--familiar-accent-ink`, `--familiar-shadow`, `--familiar-page` (bubble background), `--familiar-ink` (text), `--familiar-muted` (labels and secondary text), `--familiar-quip` (the joke in rewritten errors) and `--familiar-font`. If you set `--familiar-muted`, check its contrast against `--familiar-page`: Skip and the close button use it.

JavaScript API: `Familiar.tour(i)`, `Familiar.rewrite(message, { offline })` returns `{ quip, fix }` (`offline: true` skips the endpoint), `Familiar.tell(title, text)`, `Familiar.plain(true)`, `Familiar.reset()`. Events on the element: `familiar:ready`, `familiar:step`, `familiar:tour-start`, `familiar:tour-end`, `familiar:stuck`.

### How errors are found

A `MutationObserver` watches elements matching the `errors` selector (default `[data-familiar-error], .field-error, .error-message, [role="alert"]`). When one gets text, the ghost:

1. matches it against `manifest.errors` (exact, then `{placeholder}` regex, then code prefix such as `PC-01:`);
2. shows the build-time rewrite instantly if there is one, otherwise a deterministic offline rewrite, then swaps in the live rewrite from `endpoint` if it answers within 7 seconds;
3. renders `quip` + `fix` inside the element, with an "original" button (`aria-expanded`, original also in `title`);
4. counts repeats per field. The second and fourth time the same field errors, the ghost offers that field's rule.

It finds the field through `aria-describedby`, `aria-errormessage`, `data-familiar-for` or the nearest `.field` wrapper.

### Accessibility

- The bubble is a non-modal dialog. Opening it from the ghost moves focus in. Proactive offers never steal focus; they use a polite live region.
- Escape closes. Alt+Shift+G opens the menu from anywhere. Arrow keys move through the tour.
- "Nap" stops proactive tips. "Plain errors" turns rewriting off. Both persist in `localStorage`.
- `prefers-reduced-motion` turns off every animation and smooth scroll. `forced-colors` keeps borders.

## Live rewrites (optional)

```js
// api/familiar.js on Vercel or any Node (req, res) host
import { createRewriteHandler } from './_familiar/server.mjs';
import manifest from './_familiar/manifest.mjs';
export default createRewriteHandler({ manifest });
```

`familiar build --api api/_familiar` copies the handler and an inlined manifest. Set `FAMILIAR_LLM_BASE_URL`, `FAMILIAR_LLM_KEY` and optionally `FAMILIAR_LLM_MODEL` (OpenAI-compatible chat completions, default `gpt-5.4-mini`). `AZURE_FOUNDRY_OPENAI_V1` and `AZURE_FOUNDRY_KEY` are accepted as fallbacks.

The handler answers in this order: a spec'd error's build-time rewrite, an in-memory cache, the LLM, then the offline fallback. Guards: 12 requests per IP per minute, a per-instance hard cap (`FAMILIAR_LLM_HARD_CAP`, default 300), 400-character input limit, 6-second model timeout in this handler (`familiar build --rewrite` allows 20 seconds per call and retries up to four times on HTTP 429, HTTP 5xx and aborts). A spec author's `- Fix:` always overrides the model's fix.

## Build-time rewrites

`familiar build --rewrite` asks the LLM once per spec'd error and caches the answer in `familiar.rewrites.json` next to `.kiro`, keyed by the message and the ghost's voice (not the fix: an author's Fix line always overrides the model's fix, so editing a fix keeps the quip). Commit that file: later builds are offline and deterministic. Edit a quip by hand in that file and it sticks until the message or the ghost's voice changes. Entries whose fix came from an author's Fix line carry `"fromAuthor": true`, so deleting that Fix line later does not bring the old text back as the rewrite's fix.

## CLI

```
familiar init   [--name Wisp] [--src src] [--out public]
familiar build  --kiro .kiro --out public [--api api/_familiar] [--rewrite] [--include-unshipped]
familiar check  --kiro .kiro
familiar audit  --kiro .kiro --src public [--allow CODE-,other_code] [--strict] [--json]
familiar print  --kiro .kiro
familiar mcp
```

## Kiro power and MCP server

`power/familiar/` is a Kiro power in Agent Plugins format. In Kiro, open Powers, choose Add Custom Power, then import from the repository URL `https://github.com/thExplorers42/familiar/tree/main/power/familiar`. It brings two skills (`add-familiar`, `write-ghost-specs`), an auto-included steering file with the spec conventions, and the MCP server:

| Tool | Does |
|---|---|
| `familiar_explain` | Tour stops, hint-only requirements, pending requirements, errors without fixes, glossary, hooks |
| `familiar_check` | Lint specs for the ghost |
| `familiar_audit` | Coded error strings in source that no spec describes |
| `familiar_preview_error` | How the ghost will rewrite a given message |
| `familiar_build` | Regenerate the manifest and runtime |
| `familiar_init` | Add steering and hooks to a project |

Without the power, add the server to `.kiro/settings/mcp.json`:

```json
{ "mcpServers": { "familiar": { "command": "npx", "args": ["-y", "-p", "github:thExplorers42/familiar", "familiar-mcp"] } } }
```

## Tests

`npm test` at the repo root runs `node --test kit/test/` with no dependencies. The suites cover:

- the parsers: steering front matter, steering, requirements, bugfix specs, tasks and hooks, including generated-input tests that they never throw;
- manifest assembly: steps, ordering, errors, bugfix merging, `source` and the content hash, and `compileDir`;
- error matching and offline rewriting, and a parity test that the copies of the matcher inside `kit/src/familiar.js` agree with the Node modules;
- `build()`: the rewrite cache (hits, keys, pruning), the LLM call and its retries, the emitted files and `summarize`, all with a stubbed `fetch` and no network;
- the audit and its allow list, the serverless guards, and the CLI commands `build`, `check`, `audit` and `print`.

The browser UI itself (the web component's DOM behaviour) has no unit tests here; the demo apps are checked in a browser. Open gaps and decisions are listed in `.kiro/specs/manifest-compiler/tasks.md`.
