# Design Document: Manifest Compiler

## Overview

The manifest compiler turns a host app's `.kiro/` folder (feature specs, bugfix specs, steering, hooks) into `familiar.manifest.json`, the one file the `<familiar-ghost>` runtime reads. It also precomputes a rewrite (a joke plus a literal fix) for every error the specs describe, caches those rewrites in `familiar.rewrites.json`, and emits the runtime and an optional serverless handler.

This document describes the code as it exists today. It was written from `kit/src/compile.mjs`, `kit/src/build.mjs`, `kit/src/audit.mjs`, `kit/src/rewrite.mjs`, `kit/src/server.mjs` (for the cache and fallback path), `kit/bin/familiar.mjs`, `kit/README.md` and the three suites in `kit/test/`. Nothing here is proposed. Where the code and the docs disagree, or where behaviour has no test, the item is recorded in [Gaps and Disagreements](#gaps-and-disagreements). At the time of writing `node --test kit/test/` runs 18 tests, all passing.

The compiler is split into three layers on purpose:

1. Pure parsers over strings (`parseFrontMatter`, `parseRequirements`, `parseBugfix`, `parseTasks`, `parseSteering`, `parseHooks`).
2. A pure assembler, `buildManifest`, that merges parsed parts into the manifest.
3. Filesystem edges: `compileDir` (reads `.kiro`), `build` (reads and writes the rewrite cache, writes output files), and the CLI.

## Architecture

```mermaid
graph TD
    subgraph kiro[".kiro/ in the host app"]
        REQ["specs/*/requirements.md"]
        BUG["specs/*/bugfix.md"]
        TSK["specs/*/tasks.md"]
        STE["steering/*.md"]
        HOK["hooks/*.json, *.kiro.hook"]
    end

    REQ --> PR[parseRequirements]
    BUG --> PB[parseBugfix]
    TSK --> PT[parseTasks]
    STE --> PS[parseSteering]
    HOK --> PH[parseHooks]
    PR & PB & PT & PS & PH --> CD[compileDir]
    CD --> BM[buildManifest]
    BM --> M[(manifest object)]

    M --> BLD[build]
    CACHE[(familiar.rewrites.json)] <--> BLD
    LLM["LLM: llmRewrite, only with --rewrite"] -.-> BLD
    FB["fallbackRewrite, offline"] -.-> BLD

    BLD --> OUT1["out/familiar.manifest.json"]
    BLD --> OUT2["out/familiar.js: paper-art.js + familiar.js"]
    BLD --> OUT3["api/_familiar/: compile, rewrite, server, manifest.mjs"]

    M --> CHK["check, print, audit (CLI)"]
    M --> AUD[auditSource]
    SRC["app source files"] --> AUD

    OUT1 --> RT["familiar-ghost runtime in the browser"]
    OUT2 --> RT
    RT -->|"error unknown to manifest"| OUT3
```

### Sequence: `familiar build --rewrite`

```mermaid
sequenceDiagram
    participant CLI as bin/familiar.mjs
    participant B as build()
    participant C as compileDir()
    participant K as familiar.rewrites.json
    participant L as llmRewrite()
    participant F as fallbackRewrite()
    CLI->>B: kiro, out, api, rewrite, includeUnshipped
    B->>C: compileDir(kiro)
    C-->>B: manifest (with warnings)
    B->>K: read cache (if present)
    loop each manifest.errors[i]
        B->>B: k = sha1(personaKey + "|" + message)[0..16]
        alt cache has k
            B->>B: rewrite = cache[k], fix = e.fix or cache[k].fix
        else rewrite flag and base URL and key set
            B->>L: up to 4 attempts, 20 s timeout
            L-->>B: quip, fix (or error, then F)
        else
            B->>F: offline rewrite
        end
    end
    B->>K: write nextCache (only if rewrite flag, or nextCache non-empty)
    B->>B: strip warnings, write manifest, runtime, api files
    B-->>CLI: manifest, warnings, stats, written, cachePath
```

## Components and Interfaces

All signatures below are the exported ones as they exist. Shapes are JavaScript.

### `kit/src/compile.mjs`

**Purpose**: parse Kiro formats and assemble the manifest. Pure except for `compileDir`.

```js
export const MANIFEST_VERSION = 1;
export const DEFAULT_QUIPS;                       // 6 fallback quips

parseFrontMatter(src)            // -> { data, body }
parseAttrs(str)                  // -> { [key]: string }, from key="v" key='v' key=v
toSecondPerson(s)                // -> string, "I want my claim" -> "you want your claim"
templateToRegex(msg)             // -> regex source string; {x} becomes .+?
normalizeMessage(s)              // -> lowercase, collapsed whitespace, trailing . or ! removed
earsCondition(text)              // -> string | null, the IF/WHEN/WHILE/WHERE clause
parseRequirements(src, name)     // -> { name, title, intro, requirements[], glossary[] }
parseBugfix(src, name)           // -> { name, title, kind: 'bugfix', requirements: [], glossary: [], expected[] }
parseHooks(files)                // files: [{ name, src }] -> hooks[]
parseTasks(src)                  // -> { tasks, shipped:Set, planned:Set, total, done }
parseSteering(files)             // -> { app, persona, voice, never, quips, glossary, tourOrder, files }
buildManifest({ specs, tasksBySpec, steering, includeUnshipped, sources, hooks })  // -> Manifest
compileDir(kiroDir, { includeUnshipped }) // -> Manifest (reads the filesystem)
```

**Responsibilities**:
- Read only the markers listed under [Parsing rules](#parsing-rules). Everything else in a spec is ignored.
- Never throw on malformed spec text. Unmatched lines are skipped.
- Produce a deterministic manifest for the same inputs (files are read in sorted order).

### `kit/src/rewrite.mjs`

**Purpose**: match a message to a manifest error, and produce `{ quip, fix }` by LLM or offline.

```js
hashString(s)                                     // -> uint32 FNV-1a
matchError(manifest, message)                     // -> error entry | null
genericFix(message)                               // -> string, keyword rules, deterministic
fallbackRewrite({ message, entry, persona })      // -> { quip, fix, source: 'offline' }
rewritePrompt({ message, entry, persona, app })   // -> chat messages
validateRewrite(obj, fallback)                    // -> { quip, fix } | null
llmRewrite({ message, entry, persona, app, baseUrl, apiKey, model, timeoutMs, fetchImpl })
                                                  // -> { quip, fix, source: 'llm' }; throws on failure
```

### `kit/src/build.mjs`

**Purpose**: run the compile, resolve a rewrite for each error, emit files.

```js
runtimeSource()    // -> paper-art.js + "\n" + familiar.js
build({ kiro, out = null, api = null, rewrite = false, includeUnshipped = false, env, warn })
                   // -> { manifest, warnings, stats: { cached, llm, offline }, written, cachePath }
summarize(manifest) // -> { app, ghost, tour, hintOnly, pending, errors, errorsWithoutFix, glossary, hooks }
```

### `kit/src/audit.mjs`

**Purpose**: list error strings in app source that no spec knows.

```js
auditSource(manifest, srcDirs, { allow = [] })    // -> { found, known, unknown, unused }
```

### `kit/bin/familiar.mjs`

**Purpose**: the CLI. Commands that touch the compiler: `build`, `check`, `audit`, `print`. (`init` and `mcp` are outside this spec.)

| Command | Compiler call | Notable behaviour |
|---|---|---|
| `build --kiro --out [--api] [--rewrite] [--include-unshipped]` | `build()` | Defaults `--out` to `public`. Prints counts of cached, LLM and offline rewrites. |
| `check --kiro [--include-unshipped]` | `compileDir()` | Prints warnings and pending requirements. Exits 1 only when there are no steps and nothing pending. |
| `audit --kiro --src [--allow] [--strict] [--json]` | `compileDir(…, { includeUnshipped: true })` then `auditSource()` | Exits 1 only with `--strict` and at least one unknown string. |
| `print --kiro [--include-unshipped]` | `compileDir()` | Prints the manifest including `warnings`. |

If the `.kiro` directory does not exist, every one of these commands prints `No .kiro directory at <path>` and exits 1.

### Parsing rules

These are the markers the parsers recognise.

**Front matter** (`parseFrontMatter`): a leading `---` block. Supports `key: value`, `key: [a, b]`, and a YAML list on following lines. Values are unquoted. No front matter returns `{ data: {}, body: src }`.

**Requirements** (`parseRequirements`):
- `# Title` before the first requirement sets the title (a leading "Requirements Document" is stripped).
- `## Introduction` collects the intro. `## Glossary` bullets of the form `- **Term**: definition` become glossary entries, except terms containing `_` (treated as system component names).
- `### Requirement N: Title` opens a requirement. Any other `##` heading closes the current section.
- `<!-- familiar: key="v" … -->` attaches attributes to the current requirement, or to the current criterion once criteria have started.
- `**User Story:** As a ROLE, I want [to] WANT[, so that WHY]` sets `story`, `role`, `want`, `wantVerb`, `why`.
- Criteria are read only under `#### Acceptance Criteria`, as numbered lines. Indented `- Fix:`, `- Field:` and `- Hint:` lines attach to the last criterion. The `Field` value has backticks removed.

**Bugfix** (`parseBugfix`): inside a section headed `Expected Behavior` (as a `#` heading or a bold line), each bullet or numbered line containing `SHALL` becomes an entry `bug.N`, with the same `Fix` / `Field` / `Hint` sub-lines. `Current` and `Unchanged Behavior` sections are skipped.

**Tasks** (`parseTasks`): lines like `- [x] 1. Title`, with `[ ]`, `[x]`, `[X]`, `[~]`, `[-]` accepted and an optional `*` after the box. Only `x` or `X` counts as done. `_Requirements: 1.1, 1.2_` lines under a task add references. The major number of each reference goes into `shipped` (if the task is done) or `planned` (if not).

**Steering** (`parseSteering`): a file is a persona file when its front matter has `familiar: persona` or its base name starts with `familiar` or `ghost`. Section headings route bullets (first match wins, in this order): `glossary|terms` (any file); then, for persona files only, `persona|identity` (`Key: value` pairs, keys lowercased), `voice|tone`, `never|avoid|don't`, `quip|line|greeting`, `tour order|order`. A file whose base name starts with `product` supplies `app.name` (front matter `app`, else the `#` heading minus a leading "Product:") and `app.description` (front matter `description`, else the first paragraph before any `##`).

**Hooks** (`parseHooks`): JSON that fails to parse is skipped. A file with a `hooks` array is v1 format. Anything else is read as one legacy hook (`legacy: true`). A hook `regeneratesGhost` when its command or prompt matches `familiar build`, `familiar.mjs build`, `npm run familiar` (optionally `-s`) or `familiar_build`. `enabled` is false only when the field is literally `false`.

## Data Models

### Manifest

```js
{
  familiar: 1,                                  // MANIFEST_VERSION
  app:      { name: string, description: string },       // defaults: 'This app', ''
  persona:  { name, pronoun, tagline, voice[], never[], quips[], greeting },
  steps:    Step[],
  errors:   ErrorEntry[],
  glossary: { term: string, definition: string }[],
  progress: { [specName]: { done: number, total: number } },
  source: {
    hash: string,                               // first 12 hex chars of sha256 over concatenated source text
    files: string[],                            // e.g. 'specs/payment/requirements.md'
    steering: { name: string, inclusion: string }[],
    pending: string[],                          // step ids waiting for a ticked task
    hooks: { name, trigger, regeneratesGhost }[]
  },
  warnings: string[]                            // present from compileDir(); removed by build() before writing
}
```

Persona defaults: `name 'Wisp'`, `pronoun 'it'`, `tagline 'Your mischievous guide'`, `greeting ''`, and `quips` falls back to `DEFAULT_QUIPS` when steering has none.

### Step

```js
{
  id: 'payment#1',            // `${spec}#${requirement number}`
  spec, requirement,          // spec name, number
  title,                      // attrs.title or the requirement title
  anchor,                     // CSS selector from the familiar comment (required for a step to exist)
  body,                       // attrs.say, else "Here you can|get <want>." in second person, else ''
  why,                        // "So <why>." in second person, or ''
  tips: string[],             // Hint lines from non-error criteria
  condition,                  // "This part only appears when|if …" or ''
  shipped: boolean,
  tour: boolean,              // false when attrs.tour === 'off' (hint source only)
  order: number | undefined   // attrs.order
}
```

`steps` is stable-sorted by `order`, with unset treated as `1e9`.

### ErrorEntry

```js
{
  id: 'payment:2',            // `${spec name}:${criterion id}`; bugfix criteria use 'bug.N'
  step: 'payment#1' | null,   // null for errors that came from a bugfix spec
  message: string,            // text inside the quotes
  match: { exact: string } | { regex: string },
  code: string,               // 'PC-01' or 'invalid_number' when the message starts with one, else ''
  cause: string,              // EARS condition in second person, or ''
  fix: string,                // author Fix line as a sentence, or ''
  field: string,              // Field line, else criterion attrs.field, else ''
  bugfix?: string,            // spec name, only for errors from bugfix specs
  rewrite?: { quip, fix, source }   // added by build()
}
```

An error is recognised in a criterion (or a bugfix entry) by `ERROR_RE`: the text must contain `SHALL` followed by `show`, `display`, `return` or `raise`, optional filler words (`the`, `a`, `an`, `inline`, `error`, `message`, `warning`), and a message in straight or curly double quotes. A message containing `{name}` gets `match.regex` from `templateToRegex`; any other message gets `match.exact` from `normalizeMessage`.

Code prefix pattern, used identically in `compile.mjs`, `rewrite.mjs`, `audit.mjs` and the browser runtime: `^([A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+):`.

### Rewrite cache (`familiar.rewrites.json`)

Located next to the `.kiro` directory (`dirname(kiro)`). A flat object.

```js
{ "<16 hex chars>": { quip: string, fix: string, source: 'llm-build' } }
```

**Key**: `sha1(personaKey + '|' + error.message)` truncated to 16 hex characters, where `personaKey = JSON.stringify([persona.name, persona.voice, persona.never])`.

The key contains the ghost's name, voice rules, never-list and the message. It does not contain the fix, the persona's quips, the app name or the model.

## Manifest assembly

### Error matching order (as implemented)

`matchError(manifest, message)` in `kit/src/rewrite.mjs`. The browser runtime has a separate copy in `kit/src/familiar.js` with the same three passes.

1. **Exact.** Compare `normalizeMessage(message)` to `e.match.exact` for each error, in manifest order. First hit wins.
2. **Regex.** For each error with `match.regex`, test `new RegExp(regex, 'i')` against `String(message).trim()` (not normalised). An invalid regex is skipped silently. First hit wins.
3. **Code.** Extract the code prefix from the trimmed message. If present, return the first error whose `code` equals it.
4. Otherwise `null`.

Consequences of this order: all exact matches beat all regex matches, regardless of manifest position. A coded message that matches no text still resolves to the first error with that code, so `card_declined: insufficient_funds` resolves to the `card_declined` entry.

`normalizeMessage` lowercases, collapses whitespace, trims, and strips trailing `.` and `!` characters.

### How `buildManifest` works

```js
function buildManifest({ specs, tasksBySpec, steering, includeUnshipped, sources, hooks }) {
  persona = defaults merged with steering
  sortedSpecs = specs sorted by steering.tourOrder index (listed first), then name (localeCompare)

  for (spec of sortedSpecs) {
    t = tasksBySpec[spec.name]
    for (c of spec.expected || []) {                     // bugfix entries first
      e = errorFrom(spec, c, null)
      if (!e) continue
      i = errors.findIndex(x => x.message === e.message || (e.code && x.code === e.code))
      if (i >= 0) errors[i] = { ...errors[i], ...e, step: errors[i].step,
                                fix: e.fix || errors[i].fix, field: e.field || errors[i].field }
      else errors.push(e)
    }
    for (req of spec.requirements) {
      shipped = !t || t.shipped.has(req.number)          // no tasks.md means shipped
      for (c of req.criteria) {
        e = errorFrom(spec, c, id)
        if (e) {
          if (no existing bugfix error with same message or code) errors.push(e)
          continue                                       // error criteria never become tips or conditions
        }
        if REVEAL_RE matches c.text and no condition yet: condition = second person of the WHEN clause
        if (c.hint) tips.push(sentence(c.hint))
      }
      if (!anchor && shipped) warn "has no familiar anchor"
      if (!anchor) continue
      if (!shipped && !includeUnshipped) { pending.push(id); continue }
      steps.push({ … })
    }
  }
  sort steps by order; merge glossary (steering first, spec terms de-duplicated case-insensitively)
  warn if sources non-empty and no enabled hook regeneratesGhost
}
```

`errorFrom` also pushes a warning `"<spec> <id>: error "<msg>" has no "- Fix:" line; the ghost will guess."` for every error without a Fix line. Errors are collected from requirements regardless of whether the requirement is anchored or shipped.

Note the two bugfix paths differ. If the bugfix spec is processed before the feature spec (its name sorts first), the feature spec's error is skipped and the surviving entry has `step: null`. If the bugfix spec is processed after, the existing entry is merged and keeps its `step`.

### `compileDir`

For each directory under `.kiro/specs/` (sorted): read `requirements.md`; if absent, read `bugfix.md`; if neither, skip the directory. When both exist, `requirements.md` wins and `bugfix.md` is ignored. `tasks.md` is read only when `requirements.md` exists. Steering reads every `*.md` in `.kiro/steering/` (sorted), regardless of its `inclusion` value, which is only recorded in `source.steering`. Hooks reads files ending in `.json` or `.kiro.hook`. A missing `specs`, `steering` or `hooks` directory is not an error.

`source.hash` covers specs (requirements or bugfix, then tasks), then steering. It does not cover hooks.

## Build, emit and the rewrite cache

### Resolving a rewrite for each error

```js
for (e of manifest.errors) {
  k = keyFor(e)
  if (cache[k]) {                       // hit
    e.rewrite = { ...cache[k], fix: e.fix || cache[k].fix }
    nextCache[k] = cache[k]; stats.cached++
    continue
  }
  if (rewrite && baseUrl && apiKey) {   // miss with LLM allowed
    for (attempt = 0; attempt < 4 && !done; attempt++) {
      try { r = await llmRewrite({ …, timeoutMs: 20000 })
            e.rewrite = { quip: r.quip, fix: r.fix, source: 'llm-build' }
            nextCache[k] = e.rewrite; stats.llm++; done = true }
      catch (err) {
        if (attempt === 3 || !/429|5\d\d|abort/.test(msg)) { warn(...); break }
        sleep(1500 * 2 ** attempt)
      }
    }
    if (done) continue
  }
  fb = fallbackRewrite(...)             // miss, no LLM, or LLM failed
  e.rewrite = { quip: fb.quip, fix: fb.fix, source: 'offline-build' }
  stats.offline++                       // never written to the cache
}
if (rewrite || Object.keys(nextCache).length) write nextCache to familiar.rewrites.json
```

Properties of this flow:
- Only successful LLM results are cached. Offline fallbacks are not.
- The cache file is rewritten from `nextCache`, so entries whose key no longer matches any current error are dropped whenever the file is written.
- An author's `fix` replaces the cached fix at read time. The fix stored in the cache is whatever the model returned, which `validateRewrite` has already replaced with the author fix that existed at that time.
- `base URL` and `key` come from `FAMILIAR_LLM_BASE_URL` / `FAMILIAR_LLM_KEY`, falling back to `AZURE_FOUNDRY_OPENAI_V1` / `AZURE_FOUNDRY_KEY`. The model is `FAMILIAR_LLM_MODEL` or `gpt-5.4-mini`.

### Offline fallback

`fallbackRewrite` picks the quip from `persona.quips` (or `DEFAULT_QUIPS`) at index `hashString(normalizeMessage(message)) % quips.length`, and the fix is `entry.fix` or `genericFix(message)`. `genericFix` returns a "something went wrong on our side" line for stack-trace-like text, then tries keyword groups in a fixed order (required, declined, expired, postcode, email, too long, too short, date, timeout/network, invalid/format), and finally the message itself as a sentence.

### LLM output validation

`validateRewrite`: reject when the quip is empty or longer than 110 characters. Replace the fix with the fallback fix when it is empty or longer than 200 characters. When the entry has an author fix, it always replaces the model's fix. Both are normalised to sentences.

### Emitted files

| Output | Written when | Content |
|---|---|---|
| `<out>/familiar.manifest.json` | `out` given | Manifest without `warnings`, 2-space JSON |
| `<out>/familiar.js` | `out` given | `runtimeSource()` |
| `<api>/compile.mjs`, `rewrite.mjs`, `server.mjs` | `api` given | Copies from `kit/src` |
| `<api>/manifest.mjs` | `api` given | `export default <manifest JSON>;` with a "Generated by familiar build" header |
| `<kiro parent>/familiar.rewrites.json` | `rewrite` flag, or any cache entry carried forward | The `nextCache` object |

### Audit

`auditSource(manifest, srcDirs, { allow })` walks each directory (skipping `node_modules`, dot-names, `familiar.js` and `_familiar`) for `.js .mjs .cjs .ts .tsx .jsx .html .vue .svelte`. It finds string literals in three quote styles that start with a code prefix and a space (4 to 160 characters of body), plus any string literal immediately preceded by `/* familiar-error */`. Each is passed to `matchError`. `unknown` excludes strings that start with any `allow` prefix. `unused` lists manifest errors whose message was never matched by any found string and whose `id` was never returned for a found string; matching is by message, so two criteria sharing a string do not count as unused.

## Error Handling

### Scenario: `.kiro` directory missing

**Condition**: CLI `--kiro` path does not exist.
**Response**: CLI prints `No .kiro directory at <path>` to stderr, exit 1. `build()` throws the same message. `compileDir()` itself does not check and returns an empty manifest.

### Scenario: malformed spec text

**Condition**: unrecognised headings, bad story sentence, bad attribute syntax.
**Response**: the parser skips the line. Missing story leaves `want` and `why` empty, so the step `body` is `''` unless `say` is set.
**Recovery**: `check` warnings (no anchor, no Fix line) and the `no tour steps` failure surface the likely causes.

### Scenario: hook file is not valid JSON

**Response**: skipped silently. If it was the only recompile hook, the "No Kiro hook regenerates the manifest" warning appears.

### Scenario: corrupt `familiar.rewrites.json`

**Condition**: file exists but is not valid JSON.
**Response**: `JSON.parse` throws inside `build()` and the build fails. There is no recovery path in the code.

### Scenario: LLM unavailable, slow or invalid

**Condition**: network error, HTTP error, timeout (20 s at build time), non-JSON output, quip over 110 characters.
**Response**: retry up to 4 attempts only when the error text matches `/429|5\d\d|abort/`, with waits of 1.5 s, 3 s and 6 s. Otherwise warn `LLM rewrite failed for <id>: <reason>` and use the offline fallback. The build never fails because of the LLM.
**Recovery**: the error is not cached, so the next `--rewrite` build asks again.

### Scenario: no LLM credentials with `--rewrite`

**Response**: no warning. Uncached errors get offline rewrites. The cache file is still written (because `rewrite` is true).

### Scenario: runtime lookup of an unknown message

**Response**: not part of the build. `createRewriteHandler` answers in this order: manifest rewrite, in-memory cache, offline fallback when no key, rate limit (12 per IP per minute) or hard cap (300 per instance), then the LLM, then the fallback on LLM error.

## Testing Strategy

### Unit testing approach

The suites use `node --test` with `node:assert/strict`.

- `kit/test/compile.test.mjs`: parsers, `buildManifest`, `compileDir` on a temp tree.
- `kit/test/rewrite.test.mjs`: `matchError`, fallback, `genericFix`, `validateRewrite`, `llmRewrite` with an injected `fetchImpl`, and `createRewriteHandler`.
- `kit/test/audit.test.mjs`: `auditSource` on a temp directory.

There are no tests for `build()`, `summarize()`, `runtimeSource()` or the CLI.

### Property-based testing approach

None exist today. No property-test library is installed (zero runtime dependencies, `node --test` only). The properties below are written as universal statements, but each is currently covered, if at all, by example-based tests. Where an example test only samples a property, the table says so.

### Integration testing approach

`compileDir reads a whole .kiro tree` is the only integration test. No test runs `build()` against a temp `.kiro` or drives the CLI.

## Correctness Properties

### Property 1: Parsing never throws and reads only the documented markers

For all spec, steering and hook text, the parsers return a value and ignore lines they do not recognise. Detail rows: P1 to P4, P10 to P13. Tests exist for the recognised markers; "never throws" on arbitrary text has no test.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 3.12, 5.1, 7.8, 8.6**

### Property 2: Assembly follows spec status and bugfix precedence

For all spec sets, shipped status, pending steps, warnings, bugfix replacement and ordering follow `buildManifest` as described above. Detail rows: P5 to P9, P21 to P27, P35.

**Validates: Requirements 4.8, 5.9, 8.1, 8.3, 8.7, 9.2, 9.9, 9.12, 9.13, 10.3, 10.4, 11.1, 11.2, 12.2, 12.3, 12.5**

### Property 3: Matching and rewriting are deterministic and the author's fix wins

For all messages, `matchError` tries exact, regex, then code, and `fallbackRewrite` and `validateRewrite` never replace an author Fix. Detail rows: P14 to P19.

**Validates: Requirements 13.1, 13.2, 13.3, 13.4, 13.6, 14.2, 14.3, 14.8**

### Property 4: The build cache is keyed by message and persona and only holds LLM results

For all builds, a cache hit uses the cached quip with the author's current fix, and offline results are never cached. Detail rows: P28 to P32. None of these have a test.

**Validates: Requirements 15.2, 15.3, 15.5, 15.6, 15.8, 15.10, 16.5, 17.3**

### Property 5: Audit reports exactly the coded strings no spec matches

For all source trees, `unknown` is the set of found strings that `matchError` rejects and no `allow` prefix covers. Detail rows: P20, P33, P34.

**Validates: Requirements 18.3, 18.5, 18.6, 18.7, 18.8, 19.1, 19.6, 19.12, 19.13**

### Coverage table

Coverage key: **Covered** means a named test asserts the behaviour. **Sampled** means a test asserts one example of a universal statement. **NO TEST** means no existing test exercises it.

| # | Property | Coverage | Test file and test name |
|---|---|---|---|
| P1 | For all front matter blocks, `parseFrontMatter` returns scalars, inline arrays and YAML lists as written, and returns the whole input as body when there is no block. | Sampled (the no-block branch is not asserted) | `kit/test/compile.test.mjs`: "front matter supports Kiro inclusion modes, arrays and YAML lists" |
| P2 | For all requirements documents, a `## Glossary` section before `### Requirement` headings does not hide any requirement, and glossary terms containing `_` are excluded. | Covered | `kit/test/compile.test.mjs`: "a Kiro-style Glossary before the requirements does not hide them (regression found by Kiro)" |
| P3 | For all requirements, story role/want/why, `familiar` comment attributes, criterion `Fix` and `Field` lines are parsed onto the right requirement or criterion. | Covered | `kit/test/compile.test.mjs`: "requirements parse stories, attrs, criteria, fixes and fields" |
| P4 | For all `tasks.md`, a requirement is in `shipped` iff some ticked task references it, and optional `[ ]*` tasks are parsed. | Sampled | `kit/test/compile.test.mjs`: "tasks: only ticked tasks ship a requirement; optional tasks are parsed" |
| P5 | For all specs, a requirement with an anchor whose requirement number is not shipped is listed in `source.pending` and gets no step, unless `includeUnshipped` is set. | Covered | "manifest: tour steps in second person, errors with fixes, unshipped requirements wait" and "includeUnshipped tours everything and keeps conditions in second person" (both in `compile.test.mjs`) |
| P6 | For all steps, `body`, `why` and `tips` are second person, and `condition` reads "This part only appears if/when …". | Sampled (the `get` verb, the `say` override and the `when ` wording are not asserted) | the two tests named in P5 |
| P7 | For all error criteria, an `ErrorEntry` carries the quoted message, the Fix, the code and an EARS-derived `cause`; `{placeholder}` messages get `match.regex`. | Covered | "manifest: tour steps in second person, errors with fixes, unshipped requirements wait" |
| P8 | For all error criteria without a Fix line, a warning is emitted; for all non-empty source sets with no enabled recompile hook, a warning is emitted. | Covered (hook-present case also covered) | same test as P7; "compileDir reads a whole .kiro tree" asserts the hook warning is absent |
| P9 | For all pairs (feature error, bugfix error) with the same message or code, the manifest contains one entry, with the bugfix Fix and a `bugfix` field. | Sampled: only the path where the bugfix spec sorts first is exercised | `kit/test/compile.test.mjs`: "bugfix.md expected behaviour replaces the feature spec entry for the same error" |
| P10 | For all steering inputs, persona fields, voice, never-list, quips, tour order, app name, glossary and inclusion mode are extracted. | Sampled (app description and `familiar: persona` front matter are not asserted) | `kit/test/compile.test.mjs`: "steering: persona, voice, never-list, quips, tour order and glossary" |
| P11 | For all hook files, v1 and legacy formats are both read, and recompile hooks are detected. | Sampled (invalid JSON, `enabled: false` not asserted) | `kit/test/compile.test.mjs`: "hooks: v1 JSON and legacy .kiro.hook are both read; recompile hooks are detected" |
| P12 | `compileDir` reads specs, tasks, steering and hooks from a directory tree. | Sampled | `kit/test/compile.test.mjs`: "compileDir reads a whole .kiro tree" |
| P13 | For all templates with `{placeholder}`, `templateToRegex` matches a filled-in message. `toSecondPerson` converts first-person pronouns. | Sampled | `kit/test/compile.test.mjs`: "helpers" |
| P14 | For all messages, matching tries exact (normalised), then regex, then code, and returns `null` when nothing matches. | Covered | `kit/test/rewrite.test.mjs`: "matchError: exact (case and punctuation insensitive), regex, then code" |
| P15 | For all inputs, `fallbackRewrite` is deterministic and keeps the author fix. | Covered | `kit/test/rewrite.test.mjs`: "fallback is deterministic and keeps the author fix" |
| P16 | For common unknown error wordings, `genericFix` returns an action. | Sampled (3 of the keyword groups) | `kit/test/rewrite.test.mjs`: "genericFix gives an action for common unknown errors" |
| P17 | For all model outputs, an author fix overrides the model fix, and an empty quip is rejected. | Covered (the length limits are not asserted) | `kit/test/rewrite.test.mjs`: "validateRewrite: author fix always wins over the model fix" |
| P18 | `llmRewrite` returns `{ quip, fix, source: 'llm' }` for valid JSON and rejects non-JSON. | Covered | `kit/test/rewrite.test.mjs`: "llmRewrite parses JSON and rejects junk" |
| P19 | The runtime endpoint answers in the order manifest, cache, offline (no key), rate limit, hard cap, LLM. | Covered | `kit/test/rewrite.test.mjs`: "server: manifest first, offline without a key, rate limit and hard cap fall back" |
| P20 | For all audits, strings with apostrophes are matched, a string shared by two criteria is neither unknown nor unused, and uncovered coded strings are `unknown`. | Covered | `kit/test/audit.test.mjs`: "audit matches strings with apostrophes and does not flag a string shared by two criteria (both found by Kiro)" |
| P21 | For all `.kiro` inputs, the manifest is deterministic: same files give an identical manifest. | NO TEST | None. Determinism rests on sorted reads and pure functions. |
| P22 | For all manifests, `steps` is ordered by `order` attribute, and specs are ordered by the steering tour order, then name. | NO TEST | None. `tourOrder` is parsed (P10) but its effect on step order is never asserted, and no test sets `order`. |
| P23 | For all requirements, `WHEN …, THE … SHALL reveal …` sets the step `condition` when no `when` attribute exists. | NO TEST | None. |
| P24 | For all specs without a `tasks.md`, every requirement counts as shipped. | NO TEST | None. |
| P25 | For all spec directories, `requirements.md` wins over `bugfix.md`, and directories with neither are skipped. | NO TEST | None. |
| P26 | For all glossaries, steering terms come first and spec terms are de-duplicated case-insensitively. | NO TEST | None. |
| P27 | `source.hash` changes when any spec, tasks or steering file changes, and not when a hook changes. | NO TEST | None. |
| P28 | The rewrite cache is keyed by message and persona (name, voice, never) only: changing a Fix line keeps the cached quip; changing voice or never invalidates it. | NO TEST | None. No test calls `build()`. |
| P29 | A cache hit gives `rewrite.fix = e.fix || cache.fix`, and counts as `stats.cached`. | NO TEST | None. |
| P30 | Offline and failed-LLM rewrites are not written to the cache; the cache file drops keys no longer used. | NO TEST | None. |
| P31 | LLM retries happen up to 4 times only for 429, 5xx and abort, with 1.5/3/6 s waits; any other failure goes straight to offline. | NO TEST | None. |
| P32 | `build()` removes `warnings` from the written manifest and writes `manifest.mjs` equal to it for the `api` target. | NO TEST | None. |
| P33 | `auditSource` honours `allow` prefixes and the `/* familiar-error */` marker, and skips `node_modules`, dot-directories and `_familiar`. | NO TEST | None. |
| P34 | CLI exit codes: missing `.kiro` is 1; `check` is 1 only with no steps and nothing pending; `audit` is 1 only with `--strict` and unknown strings. | NO TEST | None. |
| P35 | Criterion-level `<!-- familiar: field="…" -->` sets the error `field` when no `Field:` line exists. | NO TEST | None. |

## Gaps and Disagreements

### Code and docs disagree

1. **Cache key.** `kit/README.md` ("Build-time rewrites") says the cache is "keyed by the message, the fix and the persona". `kit/src/build.mjs` keys by message and persona (name, voice, never) only, and its comment says so deliberately. `KIRO.md` records that the key was changed from message and fix to message and voice. The README is stale.
2. **Cache hand-edit promise.** The README says a hand-edited quip "sticks until the message, the fix or the ghost's voice changes". By the code, a changed fix does not invalidate it. The other two conditions hold.
3. **Environment variables.** `build.mjs` and `server.mjs` also read `AZURE_FOUNDRY_OPENAI_V1` and `AZURE_FOUNDRY_KEY` as fallbacks. The README, the CLI help and `.kiro/steering/tech.md` mention only `FAMILIAR_LLM_*`.
4. **Tests description.** `kit/README.md` says the tests cover "parsers for every Kiro format above". Bugfix, hooks and steering are covered at the example level only (see P10, P11), and nothing covers `build()`.
5. **CLI help for `check`.** The help says it lints "stale hooks". The code only warns when no enabled hook regenerates the ghost; it does not detect hooks that exist but point at the wrong path or pattern.
6. **README timeout.** The README gives a "6-second timeout" for live rewrites. That is the runtime default (`llmRewrite` `timeoutMs = 6000`). The build uses 20 seconds. Both are true; the README does not distinguish them.

### Behaviour with no test

All items marked NO TEST in P21 to P35. The most consequential are `build()` as a whole (cache key, hits, pruning, retry, emit) and the CLI exit codes.

### Behaviour that looks unintended (recorded, not changed)

1. **Duplicate messages call the LLM twice.** Two criteria with the same message share a cache key, but `build()` checks only the cache loaded from disk, not `nextCache`. On a first `--rewrite` run, the second occurrence makes a second LLM call and overwrites the first result.
2. **Bugfix merge depends on spec name order.** Bugfix-first (name sorts earlier) leaves `step: null` on the surviving error. Bugfix-later keeps the feature entry's `step`. The test only covers the first.
3. **Removed author fix leaves a stale fix.** The cached `fix` for an LLM result is the author fix at that time. If the author later deletes the Fix line, the cache hit supplies the old text as `rewrite.fix` while `e.fix` is `''`.
4. **Retry condition is a substring test.** `/429|5\d\d|abort/` is tested against the error message, so any message containing a three-digit number starting with 5 is retried, not only HTTP 5xx.
5. **`planned` is unused.** `parseTasks` computes `planned`, but `buildManifest` reads only `shipped`.
6. **`inclusion` is recorded but not honoured.** Steering with `inclusion: manual`, or an unmatched `fileMatch`, is still compiled. Only the value is stored in `source.steering`.
7. **Persona section routing is by substring.** Persona file headings are matched with unanchored regexes, in a fixed order. A heading such as "Guidelines" contains "line" and is routed to quips.
8. **CLI argument parsing.** `args()` treats the next token as the value of any `--flag`. A bare flag followed by a positional word consumes it, and `--kiro` with no value resolves `true` and throws.
9. **`bugfix.md` next to `requirements.md` is ignored**, and a bugfix directory's `tasks.md` is never read. Neither is documented.
10. **Cache not pruned without `--rewrite` when all keys are stale.** The file is written only if `rewrite` is true or `nextCache` is non-empty, so a persona change on a non-`--rewrite` build leaves the old file untouched.
11. **Duplicated matcher.** `matchError`, `norm`, `genericFix` and `hashString` exist in both `kit/src/rewrite.mjs` / `compile.mjs` and inside `kit/src/familiar.js` (the runtime must stay a single unbundled script). Nothing tests that the two copies agree.

### Status of each item (recorded after the test tasks)

Docs disagreements 1, 2, 3, 4 and 6 were corrected in `kit/README.md` and `.kiro/steering/tech.md`.

- Decided: the CLI help for `check` now says "no hook that rebuilds the ghost", which is what the code checks.
- Decided: the CLI help now names `AZURE_FOUNDRY_OPENAI_V1` and `AZURE_FOUNDRY_KEY` next to `FAMILIAR_LLM_*`.
- Decided: keep `planned`. It is cheap and lets a later tour mark upcoming steps. Pinned meanwhile by `planned is returned but buildManifest ignores it (pinned: design lists this as unused)`.
- Decided: keep compiling all steering. `inclusion` controls what Kiro's agent loads into context, not what the ghost knows; a manual persona file should still name the ghost. Pinned meanwhile by `compileDir still compiles a steering file with inclusion: manual (pinned: design lists this as unintended)`.
- Fixed: duplicate-message LLM calls (unintended item 1). `build()` now also checks the entries made earlier in the same run. Test: `two criteria with the same message make one LLM call on a first --rewrite run`.
- Fixed: stale cached fix (item 3). Cache entries made from an author's Fix line carry `fromAuthor: true`; when the Fix line is later removed, the rewrite's fix is derived offline. Older cache entries without the marker behave as before. Test: `removing the Fix line after an LLM build does not leave the old author fix as rewrite.fix`.
- Pinned only: substring retry condition (item 4), by `retry is decided by a substring test on the error text`. The working tree already narrows it to `HTTP (429|5xx)` or `abort`, so a bare number such as a port no longer retries.
- Pinned only: bugfix order dependence (item 2), by `the surviving entry has step null when the bugfix sorts first and keeps its step when it sorts later (pinned: design lists this order dependence as unintended)`.
- Pinned only: persona heading substring routing (item 7), by `persona headings route by unanchored substring: Invoice lands in voice`. Correction: `Guidelines` is not routed to quips, because the quips pattern is now `\b(quips?|lines|greetings?)\b`. `Invoice` and `Standard tone` still land in voice.
- Pinned only: CLI argument parsing (item 8), by the two tests in `kit/test/cli-args.test.mjs`.
- Pinned only: `bugfix.md` beside `requirements.md` and `tasks.md` beside a bugfix (item 9), by `tasks.md beside a bugfix.md is never read` and `requirements.md wins over bugfix.md in the same folder`. Both are now documented in `kit/README.md`.
- Pinned only: cache not pruned without `--rewrite` when all keys are stale (item 10), by `with rewrite false, a persona change that leaves no hits leaves the old file untouched`.
- Pinned by test: duplicated matcher (item 11), by `kit/test/matcher-parity.test.mjs`.
- Fixed while writing the hooks tests: `npm run familiar` (without `-s`) was not recognised as a recompile hook because the pattern required the dash. The pattern is now `npm run(?:\s+-s)?\s+familiar\b`. Test: `each recompile command sets regeneratesGhost`.

## Performance Considerations

The compile is synchronous and linear in the size of `.kiro`. The only slow path is `build --rewrite`, which makes sequential LLM calls (no concurrency) for uncached errors, with up to 20 s per attempt. A fully cached build makes no network calls.

## Security Considerations

- LLM credentials come from environment variables only and are never written to the manifest, the cache or the emitted files.
- `build()` with `api` writes the whole manifest into `manifest.mjs` as JSON. It contains no secrets but does contain every spec'd error message and Fix line.
- Spec text is treated as data; it is only parsed with regexes and is not executed. Regexes generated from error templates escape regex metacharacters (except `{}`, which become placeholders).
- The runtime handler guards the LLM with a per-IP limit, a per-instance cap and an input cap of 400 characters (see P19).

## Dependencies

- Node 20+, ES modules, built-ins only: `node:fs`, `node:path`, `node:crypto`, `node:url`.
- `node:test` and `node:assert/strict` for tests.
- Optional at build time: an OpenAI-compatible chat completions endpoint (`FAMILIAR_LLM_BASE_URL`, `FAMILIAR_LLM_KEY`, `FAMILIAR_LLM_MODEL`).
- Emitted runtime files `kit/src/paper-art.js` and `kit/src/familiar.js` (outside this spec's scope).
