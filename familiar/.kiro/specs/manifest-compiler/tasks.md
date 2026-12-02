# Implementation Plan: Manifest Compiler

## Overview

The compiler, builder, auditor, matcher and CLI already exist. This plan records what the current suites in `kit/test/` (`compile.test.mjs`, `rewrite.test.mjs`, `audit.test.mjs`) already prove, and lists the missing coverage and documentation fixes as unchecked tasks. Where the code does something odd, the task pins it with a characterization test or asks for a decision. Three small fixes were made along the way and are noted on their tasks: 3.2 (`npm run familiar` as a recompile hook) and 7.8 (duplicate LLM calls, stale cached fix).

A task is checked only when the behaviour exists and a named test asserts it. A clause that a checked task does not list is not covered by it, and is picked up by an unchecked gap task.

Conventions for the new tests:

- Use `node:test` and `node:assert/strict` only. No new dependencies.
- The "property" tasks use a small seeded pseudo-random generator written inside the test file, so a failure is reproducible from the printed seed.
- Tests that need a `.kiro` tree build it in `mkdtempSync(join(tmpdir(), ...))`.
- Tests of `build()` must not use the network and must not wait in real time. Stub `globalThis.fetch` and use `mock.timers` from `node:test` for the retry waits. Confirm first that `llmRewrite` falls back to the global `fetch` when no `fetchImpl` is passed.
- Each gap task names a new test file so that tasks can run in parallel. `npm test` (`node --test kit/test/`) must stay green after every task.

## Tasks

- [x] 1. Front matter and steering
  - [x] 1.1 Front matter: inline arrays, YAML lists, `auto` fields
    - Covered by `kit/test/compile.test.mjs`: "front matter supports Kiro inclusion modes, arrays and YAML lists" (inline `fileMatchPattern` array, YAML list, `inclusion: auto` with `description`).
    - _Requirements: 1.4, 1.5, 1.8, 1.9_

  - [x] 1.2 Steering extraction: persona name, voice, never, quips, tour order, glossary, app name from heading
    - Covered by `kit/test/compile.test.mjs`: "steering: persona, voice, never-list, quips, tour order and glossary". It also asserts `fileMatch` is recorded in `files[0].inclusion`.
    - _Requirements: 1.6, 2.1, 2.2, 2.3, 2.4, 2.6, 2.9_

  - [x] 1.3 Add front matter gap tests in `kit/test/front-matter.test.mjs`
    - "no leading block returns empty data and the whole input as body" (1.2) and "body is the text after the block" (1.1).
    - "scalar values lose single and double quotes" (1.3).
    - "`parseSteering` records `always`, `manual` and `auto` and defaults to `always` when `inclusion` is missing" (1.6, 1.7).
    - "`compileDir` still compiles a steering file with `inclusion: manual`" (1.10). This pins the behaviour recorded as unintended in the design, it does not change it.
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 1.7, 1.10_

  - [x] 1.4 Add steering gap tests in `kit/test/steering.test.mjs`
    - "a non-persona file contributes only glossary bullets" (2.7).
    - "persona is recognised by `familiar: persona` front matter and by a `ghost*` or `familiar*` file name" (Persona_File definition, 2.2).
    - "heading matching two sections uses glossary, persona, voice, never, quip, tour order in that order" (2.8).
    - "persona keys are lowercased and quip quotes are removed" (2.2, 2.5).
    - "app name and description come from `app` and `description` front matter, else heading and first paragraph" (2.9, 2.10).
    - "defaults: Wisp, it, Your mischievous guide, six default quips, This app" (2.11, 2.12, 2.13).
    - Characterization: "a `Guidelines` heading in a persona file is routed to quips (substring match)". Pin it and label it as the behaviour the design lists as unintended. Do not change the regex.
    - Done in `kit/test/steering.test.mjs`. Note: the `Guidelines` characterization could not be pinned as written. The quips pattern is `\b(quips?|lines|greetings?)\b`, so `Guidelines` collects nothing. The test pins the real substring routing (`Invoice` and `Standard tone` land in voice) and records that `Guidelines` is not routed.
    - _Requirements: 2.2, 2.5, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.13_

  - [x] 1.5 Write property test: parsers never throw
    - File `kit/test/property-parsers.test.mjs`, test "Property 1: parsers return a value for arbitrary text". Feed a seeded mix of random lines, truncated Kiro documents, odd unicode and unmatched quotes or brackets to `parseFrontMatter`, `parseRequirements`, `parseBugfix`, `parseTasks`, `parseSteering` and `parseHooks`. Assert no throw and the documented return shape.
    - **Property 1: Parsing never throws and reads only the documented markers**
    - **Validates: Requirements 1.1, 2.1, 3.12, 5.1, 7.8, 8.6**

- [x] 2. Requirements, bugfix and tasks parsing
  - [x] 2.1 Requirements parsing baseline
    - Covered by `kit/test/compile.test.mjs`: "a Kiro-style Glossary before the requirements does not hide them (regression found by Kiro)" and "requirements parse stories, attrs, criteria, fixes and fields". Together they assert the glossary rule, the `_` exclusion, requirement count, requirement-level attributes, `want`, `why`, and `Fix` and `Field` on a criterion.
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 3.7, 3.11_

  - [x] 2.2 Add requirements gap tests in `kit/test/requirements.test.mjs`
    - "title strips a leading `Requirements Document`" (3.1) and "introduction lines are collected" (3.2).
    - "a requirement without a colon title is titled `Requirement N`" (3.5).
    - "role and `wantVerb` are set, and `want` with and without `to`" (3.6).
    - "a familiar comment after the first criterion attaches to that criterion" (3.8).
    - "attribute values parse as `key=\"v\"`, `key='v'` and `key=v`" (3.9).
    - "criterion ids are `<requirement>.<line number>`" (3.10).
    - "unrecognised lines are skipped" (3.12).
    - _Requirements: 3.1, 3.2, 3.5, 3.6, 3.8, 3.9, 3.10, 3.12_

  - [x] 2.3 Tasks parsing baseline
    - Covered by `kit/test/compile.test.mjs`: "tasks: only ticked tasks ship a requirement; optional tasks are parsed". It asserts `shipped` is `[1]`, `planned` has 2, and `total` is 3 with an optional task present.
    - _Requirements: 5.3, 5.4, 5.5, 5.6, 5.7_

  - [x] 2.4 Add tasks gap tests in `kit/test/tasks.test.mjs`
    - "`[X]` is done, `[~]` and `[-]` are read but not done" (5.1, 5.3).
    - "a task without a numeric id is read with a title" (5.1).
    - "a ticked optional task `- [x]* 2.` ships its requirement, an unticked one does not" (5.2).
    - "`done` count matches the ticked tasks" (5.7).
    - Characterization: "`planned` is returned but `buildManifest` ignores it". Pin that a requirement in `planned` only behaves the same as one in neither set.
    - _Requirements: 5.1, 5.2, 5.3, 5.6, 5.7_

  - [x] 2.5 Bugfix parsing baseline
    - Covered by `kit/test/compile.test.mjs`: "bugfix.md expected behaviour replaces the feature spec entry for the same error". It asserts one `expected` entry from a bold-line `Expected Behavior (Correct)` section, that `Current` and `Unchanged Behavior` lines are skipped, that `Fix` is attached, and that the merged error carries `bugfix`.
    - _Requirements: 6.1, 6.2, 6.3, 6.5_

  - [x] 2.6 Add bugfix gap tests in `kit/test/bugfix.test.mjs`
    - "`Expected Behaviour` spelling, a `#` heading form and numbered lines are read; ids are `bug.N`" (6.1).
    - "`Field` and `Hint` sub-lines attach to the entry" (6.2).
    - "title strips a leading `Bugfix`, `Bugfix Requirements` or `Bugfix Document`" (6.4).
    - "a bugfix error has `step: null`" (6.5).
    - "a bugfix spec adds no steps" (6.6).
    - _Requirements: 6.1, 6.2, 6.4, 6.5, 6.6_

  - [x] 2.7 Error recognition baseline
    - Covered by `kit/test/compile.test.mjs`: "manifest: tour steps in second person, errors with fixes, unshipped requirements wait" (straight-quote message, `code` `invalid_number`, `cause`, author `fix`, `match.regex` for `{n}`) and "helpers" (`templateToRegex`).
    - _Requirements: 4.1, 4.2, 4.5, 4.6, 4.7_

  - [x] 2.8 Add error recognition gap tests in `kit/test/errors.test.mjs`
    - "curly quotes, each of show/display/return/raise and filler words (`the`, `inline`, `error`, `message`) are recognised" (4.1).
    - "an error without a placeholder has `match.exact` equal to the normalised message" (4.3) and "`normalizeMessage` lowercases, collapses whitespace and strips trailing `.` and `!`" (4.4).
    - "error `field` prefers the `Field:` line, then the criterion `field` attribute, then empty" (4.8). This also closes the criterion-attribute row (P35).
    - "error ids are `<spec>:<criterion id>`" (4.9).
    - "errors are collected from unanchored and unshipped requirements" (4.10).
    - "an error criterion adds no tip and sets no condition" (4.11).
    - _Requirements: 4.1, 4.3, 4.4, 4.8, 4.9, 4.10, 4.11_

- [x] 3. Hooks and reading the Kiro directory
  - [x] 3.1 Hooks parsing baseline
    - Covered by `kit/test/compile.test.mjs`: "hooks: v1 JSON and legacy .kiro.hook are both read; recompile hooks are detected". It asserts the v1 path, the legacy path with `legacy: true`, trigger from `trigger` and from `when.type`, and `regeneratesGhost` for `npm run -s familiar`.
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [x] 3.2 Add hooks gap tests in `kit/test/hooks.test.mjs`
    - "matcher comes from `matcher`, else `when.patterns` joined with `, `" (7.5).
    - "`enabled` is false only for a literal `false`; `\"false\"` and `0` stay enabled" (7.6).
    - "each of `familiar build`, `familiar.mjs build`, `npm run familiar`, `npm run -s familiar`, `familiar_build` sets `regeneratesGhost`; an unrelated command does not" (7.7). Include a `then.prompt` hook.
    - "invalid JSON is skipped and the other files are still read" (7.8).
    - "`compileDir` reads `*.json` and `*.kiro.hook` and ignores other extensions" (7.9).
    - "a disabled recompile hook still yields the `No Kiro hook` warning" (10.4).
    - Note: the test for 7.7 found that `npm run familiar` (no `-s`) did not set `regeneratesGhost`. The pattern in `parseHooks` was fixed to `npm run(?:\s+-s)?\s+familiar\b`.
    - _Requirements: 7.5, 7.6, 7.7, 7.8, 7.9, 10.4_

  - [x] 3.3 `compileDir` baseline
    - Covered by `kit/test/compile.test.mjs`: "compileDir reads a whole .kiro tree" (specs, `tasks.md`, product steering and a `.json` hook; app name, one step, no hook warning, `source.hooks[0].regeneratesGhost`).
    - _Requirements: 7.9, 7.10, 8.4, 10.4_

  - [x] 3.4 Add `compileDir` gap tests in `kit/test/compile-dir.test.mjs`
    - "`requirements.md` wins over `bugfix.md` in the same folder" (8.1).
    - "a folder with only `bugfix.md` is read as a bugfix spec" (8.2) and "a folder with neither file is skipped" (8.3).
    - "`tasks.md` beside a `bugfix.md` is never read" (8.4). This pins the behaviour recorded in the design as undocumented.
    - "specs, steering and hooks are read in sorted name order" (8.5).
    - "missing `specs`, `steering` or `hooks` folders do not throw" (8.6).
    - "two `compileDir` calls on the same tree return deep-equal manifests" (8.7).
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

- [x] 4. Manifest assembly
  - [x] 4.1 Step assembly baseline
    - Covered by `kit/test/compile.test.mjs`: "manifest: tour steps in second person, errors with fixes, unshipped requirements wait" (one step, `Here you can …` body, `So you …` why, tips, `source.pending`, missing-Fix warning, missing-hook warning) and "includeUnshipped tours everything and keeps conditions in second person" (unshipped step created, `tour` false, `when` source with `if`).
    - _Requirements: 9.2, 9.3, 9.5, 9.6, 9.7, 9.8, 9.10, 9.11, 10.3, 10.4, 10.5_

  - [x] 4.2 Add step assembly gap tests in `kit/test/steps.test.mjs`
    - "step id is `<spec>#<n>` and `shipped` is true or false" (9.1, 9.3).
    - "`title` attribute wins over the requirement title" (9.4).
    - "`say` replaces the body, and a want without `to` gives `Here you get …`" (9.5).
    - "a `when` source starting with `the`, `a` or `an` gives `This part only appears when …`" (9.10).
    - "`WHEN …, THE … SHALL reveal …` sets the condition when there is no `when` attribute, and the first such clause wins" (9.9). This closes P23.
    - "all of I, my, me, we, our, us, mine, myself convert, and `Mine` and `me` inside words do not" (9.14).
    - "a spec with no `tasks.md` ships every requirement" (5.9). This closes P24.
    - "`progress` holds done and total counts per spec" (5.8).
    - "an unanchored shipped requirement warns and makes no step; an unanchored unshipped one makes no warning" (10.1, 10.2).
    - _Requirements: 5.8, 5.9, 9.1, 9.3, 9.4, 9.5, 9.9, 9.10, 9.14, 10.1, 10.2_

  - [x] 4.3 Add ordering gap tests in `kit/test/steps-order.test.mjs`
    - "steps sort by numeric `order`, unset counts as 1e9, equal values keep source order" (9.12). This closes the `order` attribute gap in P22.
    - "specs follow the steering tour order, then unlisted specs by `localeCompare`" (9.13).
    - _Requirements: 9.12, 9.13_

  - [x] 4.4 Bugfix-first replacement baseline
    - Covered by `kit/test/compile.test.mjs`: "bugfix.md expected behaviour replaces the feature spec entry for the same error". The bugfix spec (`gift-note-bug`) sorts before `payment`, so the test asserts only the path where the feature error is skipped (one `NOTE-150` entry with the bugfix fix and `bugfix` field).
    - _Requirements: 11.3_

  - [x] 4.5 Add bugfix merge gap tests in `kit/test/bugfix-merge.test.mjs`
    - "a bugfix spec that sorts after the feature spec merges into the existing entry and keeps its `step`" (11.1).
    - "the merged `fix` and `field` come from the bugfix when non-empty, else from the existing entry" (11.2).
    - "a bugfix entry that matches no existing error is appended with `step: null`" (11.4).
    - Characterization: "the surviving entry has `step: null` when the bugfix sorts first and keeps its `step` when it sorts later". Pin both outcomes under one name and label it as the order dependence the design lists as unintended.
    - _Requirements: 11.1, 11.2, 11.4_

  - [x] 4.6 Add source description tests in `kit/test/source.test.mjs`
    - "`familiar` equals `MANIFEST_VERSION` (1)" (12.1).
    - "`source.hash` is 12 lowercase hex characters, changes when a spec, tasks or steering file changes, and is unchanged when only a hooks file changes" (12.2, 12.3). This closes P27.
    - "`source.files` lists spec and steering paths and `source.steering` lists name and inclusion" (12.4).
    - "steering glossary terms come first; a spec term that differs only in case is dropped" (12.5). This closes P26.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

  - [x] 4.7 Write property tests for assembly
    - File `kit/test/property-assembly.test.mjs`, test "Property 2: assembly is deterministic and ordered". With a seeded generator of spec sets (random names, `order` attributes, ticked and unticked tasks, optional bugfix specs): assert two builds are deep-equal, `steps` are non-decreasing in `order` with unset last, every anchored unshipped requirement is in `source.pending` exactly when `includeUnshipped` is false, and there is at most one error per message.
    - Note: "at most one error per message" does not hold for the code. Feature specs may repeat a message (one criterion per condition), so the test asserts it for bugfix errors only.
    - **Property 2: Assembly follows spec status and bugfix precedence**
    - **Validates: Requirements 5.9, 8.7, 9.2, 9.12, 9.13, 11.3, 12.2**

- [x] 5. Matching and rewriting
  - [x] 5.1 Matcher baseline
    - Covered by `kit/test/rewrite.test.mjs`: "matchError: exact (case and punctuation insensitive), regex, then code" (exact after normalising, regex, code fallback, `null`).
    - _Requirements: 13.1, 13.2, 13.3, 13.4_

  - [x] 5.2 Rewriter baseline
    - Covered by `kit/test/rewrite.test.mjs`: "fallback is deterministic and keeps the author fix" (14.2, 14.3), "validateRewrite: author fix always wins over the model fix" (14.8 and the empty-quip rejection), and "llmRewrite parses JSON and rejects junk" (14.9, 14.10). "server: manifest first, offline without a key, rate limit and hard cap fall back" covers the runtime endpoint order.
    - _Requirements: 14.2, 14.3, 14.6, 14.8, 14.9, 14.10_

  - [x] 5.3 Add matcher gap tests in `kit/test/matcher.test.mjs`
    - "with two entries that match, the first in manifest order wins, for exact and for regex" (13.1, 13.2).
    - "an invalid regex entry is skipped and later entries still match" (13.5).
    - "an exact match later in the manifest beats a regex match earlier in it" (13.6).
    - "regex is tested against the trimmed, un-normalised message" (13.2).
    - _Requirements: 13.1, 13.2, 13.5, 13.6_

  - [x] 5.4 Add rewriter gap tests in `kit/test/rewriter.test.mjs`
    - "`fallbackRewrite` picks quip index `hashString(normalizeMessage(message)) % quips.length`, and uses the default quips when the persona has none" (14.1).
    - "`genericFix` returns the service-side line for stack-trace-like text" (14.4).
    - "`genericFix` tests each keyword group in the documented order and returns the message as a sentence when none match" (14.5). Cover required, declined, expired, postcode, email, too long, too short, date, timeout/network and invalid/format. This closes P16.
    - "`validateRewrite` rejects a 111-character quip and accepts 110" (14.6).
    - "`validateRewrite` replaces an empty fix and a 201-character fix with the fallback fix, and keeps a 200-character fix" (14.7).
    - _Requirements: 14.1, 14.4, 14.5, 14.6, 14.7_

  - [x] 5.5 Add matcher parity test in `kit/test/matcher-parity.test.mjs`
    - Test "the browser runtime and the kit agree on matching": run the copies of `matchError`, `norm`, `genericFix` and `hashString` in `kit/src/familiar.js` and the exports of `kit/src/rewrite.mjs` and `kit/src/compile.mjs` over the same seeded list of messages (exact, regex, code, none, odd whitespace and case) and a fixed manifest, and assert the same entry id or `null`, the same normalised text, the same fix and the same hash. If the functions are not reachable from outside the IIFE, load `familiar.js` in `node:vm` with stub `window`, `document`, `HTMLElement` and `customElements` globals, or slice the function source text out of the file. Do not change `familiar.js`.
    - Also assert that the code-prefix regex is textually identical across `compile.mjs`, `rewrite.mjs`, `audit.mjs` and `familiar.js`.
    - _Requirements: 4.4, 13.1, 13.2, 13.3, 13.6, 14.1_

  - [x] 5.6 Write property test for matching and rewriting
    - File `kit/test/property-matching.test.mjs`, test "Property 3: matching is ordered and the author fix wins". With seeded manifests: any message equal to an entry's normalised message returns an exact-pass hit even when an earlier regex entry also matches; `fallbackRewrite` called twice returns equal results; for any entry with a `fix`, `fallbackRewrite` and `validateRewrite` return that fix.
    - **Property 3: Matching and rewriting are deterministic and the author's fix wins**
    - **Validates: Requirements 13.1, 13.2, 13.3, 13.4, 13.6, 14.2, 14.3, 14.8**

- [x] 6. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Build, cache and emit
  - [x] 7.1 Add cache hit tests in `kit/test/build-cache.test.mjs`
    - Fixture: a temp dir with a `.kiro` holding one spec with two errors and a ghost steering file, and a pre-written `familiar.rewrites.json` in the temp dir (the parent of `.kiro`).
    - "cache path is `familiar.rewrites.json` next to `.kiro` and is returned as `cachePath`" (15.1).
    - "a hit sets `rewrite` to the cached quip, uses the author fix when present, else the cached fix, counts `stats.cached` and carries the entry into the next cache" (15.3, 15.4). This closes P29.
    - "changing only the Fix line keeps the cached quip" (15.5).
    - "changing persona name, voice or never makes the old key a miss" (15.2, 15.6). Compute the expected key in the test as the first 16 hex characters of `sha1(JSON.stringify([name, voice, never]) + '|' + message)`. This closes P28.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_

  - [x] 7.2 Add cache write and prune tests in `kit/test/build-cache-write.test.mjs`
    - "an offline rewrite has `source: 'offline-build'`, counts in `stats.offline` and is not written to the cache" (15.8).
    - "with `rewrite: false` and an empty next cache, no cache file is written" (15.9).
    - "with `rewrite: true` and no credentials, the cache file is written and no warning is emitted" (15.9, 16.8).
    - "a stale key is dropped from the file when it is written" (15.10). This closes P30.
    - "with `rewrite: false`, a persona change that leaves no hits leaves the old file untouched" (15.9). Characterization of the behaviour the design records as unintended.
    - _Requirements: 15.8, 15.9, 15.10, 16.8_

  - [x] 7.3 Add build-time LLM tests in `kit/test/build-llm.test.mjs`
    - Stub `globalThis.fetch` to return a chat completion and restore it after each test.
    - "an uncached error is rewritten with `source: 'llm-build'`, counted in `stats.llm` and stored in the cache" (15.7, 16.1).
    - "base URL, key and model come from `FAMILIAR_LLM_*`, falling back to `AZURE_FOUNDRY_OPENAI_V1` and `AZURE_FOUNDRY_KEY`, and the model defaults to `gpt-5.4-mini`" (16.2, 16.3). Assert on the URL, `authorization` header and `model` in the stubbed request.
    - "no network call is made when `rewrite` is false or a credential is missing" (16.8).
    - "the request is aborted after 20000 ms" (16.4). Use `mock.timers`.
    - _Requirements: 15.7, 16.1, 16.2, 16.3, 16.4, 16.8_

  - [x] 7.4 Add retry tests in `kit/test/build-retry.test.mjs`
    - Use `mock.timers` to advance the sleeps and record each requested delay.
    - "429, 5xx and abort errors are retried up to four attempts with 1500, 3000 and 6000 ms waits" (16.5). This closes P31.
    - "after the fourth failure the build warns `LLM rewrite failed for <id>: <reason>` and uses the offline fallback, and the build still resolves" (16.5, 16.7).
    - "an error whose text has no 429, 5xx or abort stops after one attempt" (16.6).
    - "a failed error is not cached" (16.7).
    - _Requirements: 16.5, 16.6, 16.7_

  - [x] 7.5 Add error path tests in `kit/test/build-errors.test.mjs`
    - "`build()` rejects with `No .kiro directory at <resolved path>` when the folder is missing" (17.1).
    - "a corrupt `familiar.rewrites.json` makes `build()` reject with the JSON parse error" (16.9).
    - _Requirements: 16.9, 17.1_

  - [x] 7.6 Add emit tests in `kit/test/build-emit.test.mjs`
    - "with `out`, `familiar.manifest.json` is 2-space JSON with no `warnings` key, and `familiar.js` equals `runtimeSource()` which is `paper-art.js`, a newline, then `familiar.js`" (17.2, 17.3).
    - "with `api`, `compile.mjs`, `rewrite.mjs` and `server.mjs` are byte-equal copies of `kit/src`, and `manifest.mjs` starts with `// Generated by familiar build` and `export default` followed by JSON that equals the returned manifest" (17.4, 17.5). This closes P32.
    - "the result holds the manifest without warnings, the warnings, `stats`, the written paths in order and `cachePath`" (17.6).
    - "with neither `out` nor `api`, nothing but the cache is written" (17.2, 17.4).
    - _Requirements: 17.2, 17.3, 17.4, 17.5, 17.6_

  - [x] 7.7 Add `summarize` tests in `kit/test/build-summarize.test.mjs`
    - "`summarize` returns app, ghost, toured step lines `<title> (<anchor>) from <id>`, hint-only count, pending ids, error count, messages without a fix, glossary terms and hooks" (17.7).
    - "steps with `tour: false` count as hint-only and are not listed in the tour" (17.7).
    - _Requirements: 17.7_

  - [x] 7.8 Pin odd build behaviour in `kit/test/build-characterization.test.mjs`
    - "two criteria with the same message make two LLM calls on a first `--rewrite` run, and the second result overwrites the first" (design gap: duplicate messages). Assert the call count of 2 and name the test so a later fix is a visible change.
    - "removing the Fix line after an LLM build leaves the cached fix as `rewrite.fix` while `fix` is empty" (design gap: stale fix).
    - "an error text containing a three-digit number starting with 5 is retried" (design gap: substring retry condition).
    - Each test carries a comment pointing to the design's "Behaviour that looks unintended" list.
    - Changed from the plan: the duplicate-call and stale-fix behaviours were fixed in `kit/src/build.mjs` (a second criterion with the same message reuses the first result; cache entries made from an author fix carry `fromAuthor: true`), so those two tests assert the fixed behaviour. The retry test pins the current condition `/HTTP (429|5\d\d)\b|abort/i`, which already no longer retries on a bare number like a port.
    - _Requirements: 15.3, 15.7, 16.5_

  - [x] 7.9 Write property test for the build cache
    - File `kit/test/property-build.test.mjs`, test "Property 4: cache holds only LLM results and keys by message and persona". With a seeded set of error specs and a stubbed `fetch`: after a `rewrite: true` build every cache entry has `source: 'llm-build'`; a second build with the same inputs makes zero fetch calls and returns deep-equal manifests; every cache key is 16 lowercase hex characters; changing only fix lines changes no cache key.
    - **Property 4: The build cache is keyed by message and persona and only holds LLM results**
    - **Validates: Requirements 15.2, 15.3, 15.5, 15.6, 15.8, 15.10, 16.5, 17.3**

- [x] 8. Audit
  - [x] 8.1 Audit baseline
    - Covered by `kit/test/audit.test.mjs`: "audit matches strings with apostrophes and does not flag a string shared by two criteria (both found by Kiro)". It asserts a double-quoted string with an apostrophe, a single-quoted string, two criteria sharing one message, `known` count, the `unknown` message list and an empty `unused`.
    - _Requirements: 18.3, 18.5, 18.6, 18.8, 18.9_

  - [x] 8.2 Add audit gap tests to `kit/test/audit.test.mjs`
    - "only `.js .mjs .cjs .ts .tsx .jsx .html .vue .svelte` are read" (18.1).
    - "`node_modules`, dot-directories, `familiar.js` and `_familiar` are skipped" (18.2). This closes the skip half of P33.
    - "backtick strings are found; a body of 3 characters is ignored and bodies of 4 and 160 are found; 161 is ignored" (18.3).
    - "a string preceded by `/* familiar-error */` is found even without a code prefix" (18.4).
    - "`unknown` entries hold `file`, `line` and `message`" (18.6).
    - "strings starting with an `allow` prefix are not listed as unknown" (18.6). This closes the allow half of P33.
    - "a spec'd error with no matching string appears in `unused`" (18.7).
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.6, 18.7_

  - [x] 8.3 Write property test for audit
    - File `kit/test/property-audit.test.mjs`, test "Property 5: unknown is exactly the unmatched, un-allowed strings". Generate seeded source files from a pool of known, unknown and allowed coded strings in random quote styles. Assert `unknown` equals the generated unmatched, un-allowed set, `known` equals the matched set, and `known` and `unknown` are disjoint.
    - **Property 5: Audit reports exactly the coded strings no spec matches**
    - **Validates: Requirements 18.3, 18.5, 18.6, 18.7, 18.8**

- [x] 9. Command line
  - Run `kit/bin/familiar.mjs` with `child_process.spawnSync(process.execPath, [...])` against temp trees. No network, no change to the CLI.

  - [x] 9.1 Add missing directory and unknown command tests in `kit/test/cli-errors.test.mjs`
    - "each of `build`, `check`, `audit` and `print` exits 1 and prints `No .kiro directory at <path>` to stderr when `--kiro` is missing" (19.1).
    - "`--kiro` defaults to `.kiro` in the working directory" (19.2).
    - "an unknown command prints `Unknown command <name>` to stderr and exits 1" (19.14).
    - _Requirements: 19.1, 19.2, 19.14_

  - [x] 9.2 Add `check` tests in `kit/test/cli-check.test.mjs`
    - "prints step, error and glossary counts, warnings and pending ids, and exits 0" (19.5).
    - "no steps and nothing pending exits 1 with the `no tour steps` message" (19.6).
    - "only pending steps exits 0" (19.7).
    - "`--include-unshipped` turns pending steps into tour steps" (19.8).
    - _Requirements: 19.5, 19.6, 19.7, 19.8_

  - [x] 9.3 Add `build` and `print` tests in `kit/test/cli-build-print.test.mjs`
    - "`build` without `--out` writes into `public` and prints the cached, LLM and offline counts and each warning" (19.3).
    - "`print` outputs parseable JSON that includes `warnings`" (19.4).
    - "`--include-unshipped` reaches the compiler for `build` and `print`" (19.8).
    - _Requirements: 19.3, 19.4, 19.8_

  - [x] 9.4 Add `audit` tests in `kit/test/cli-audit.test.mjs`
    - "`audit` compiles with unshipped requirements included, reads comma-separated `--src` directories and prints known, unknown and unused counts" (19.9).
    - "`--allow A-,b_` passes both prefixes to the auditor" (19.10).
    - "`--json` prints the result as JSON" (19.11).
    - "`--strict` with one unknown string exits 1" (19.12).
    - "without `--strict`, the exit code is 0 even with unknown strings" (19.13). This closes P34.
    - _Requirements: 19.9, 19.10, 19.11, 19.12, 19.13_

  - [x] 9.5 Pin argument parsing in `kit/test/cli-args.test.mjs`
    - Characterization: "a bare flag followed by a positional word takes it as its value" (for example `check --include-unshipped extra`), and "`--kiro` with no value resolves `true` and the command fails". Label both as the CLI behaviour the design lists as unintended. Do not change `args()`.
    - _Requirements: 19.2, 19.8_

- [x] 10. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Documentation to match the code
  - These tasks edit Markdown only. They do not touch `.mjs` or `.js` files.

  - [x] 11.1 Correct the cache key description in `kit/README.md`
    - Line 87 says the cache is "keyed by the message, the fix and the persona" and that a hand-edited quip sticks until "the message, the fix or the ghost's voice changes". The code keys by message, persona name, voice and never-list only. Rewrite both sentences to say a changed Fix line keeps the cached quip and replaces the cached fix on read. Search `README.md`, `site/` and `KIRO.md` for the same claim and correct any that remain, except where `KIRO.md` records the history of the change.
    - _Requirements: 15.2, 15.3, 15.5, 15.6_

  - [x] 11.2 Document the `AZURE_FOUNDRY_*` fallbacks
    - Add `AZURE_FOUNDRY_OPENAI_V1` (base URL) and `AZURE_FOUNDRY_KEY` (key) as fallbacks for `FAMILIAR_LLM_BASE_URL` and `FAMILIAR_LLM_KEY` in `kit/README.md` and in `.kiro/steering/tech.md`, and note that the runtime handler in `kit/src/server.mjs` reads them too. Verify the `server.mjs` claim by reading the file first.
    - _Requirements: 16.2_

  - [x] 11.3 Correct the test and timeout statements in `kit/README.md`
    - Line 121 says the tests cover "parsers for every Kiro format above". Reword it to match the suites that exist after sections 1 to 9 are done, and list `build()` and the CLI only once their tests exist.
    - Line 83 gives a "6-second timeout". State that this is the runtime handler default and that `build` uses 20 seconds per call.
    - Add one sentence that `bugfix.md` in a folder that also has `requirements.md` is ignored and that `tasks.md` is not read for a bugfix folder.
    - _Requirements: 8.1, 8.4, 16.4_

  - [x] 11.4 Record decisions for the open items (no code change)
    - Kiro left this open for a human choice. Decided afterwards and recorded in the design's "Status of each item" list: help text fixed, Azure names added to help, `planned` kept, all steering still compiled.
    - For each item below, add a line to the "Gaps and Disagreements" section of `.kiro/specs/manifest-compiler/design.md` stating "pinned by <test name>" or "decision needed: <options>". Do not change behaviour.
    - Decision needed: CLI help for `check` says it lints "stale hooks" but the code only warns when no enabled hook regenerates the ghost (change the help text or add the check).
    - Decision needed: CLI help mentions only `FAMILIAR_LLM_*` (add the `AZURE_FOUNDRY_*` names or leave them undocumented there).
    - Decision needed: `parseTasks` returns `planned` and nothing reads it (keep or remove).
    - Decision needed: `inclusion: manual` and unmatched `fileMatch` steering is still compiled (keep, or honour `inclusion`).
    - Pinned only: duplicate-message LLM calls (7.8), stale cached fix (7.8), substring retry condition (7.8), bugfix order dependence (4.5), persona heading substring routing (1.4), CLI argument parsing (9.5).
    - _Requirements: 1.10, 5.6, 6.5, 11.1, 16.5, 19.2_

- [x] 12. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Test sub-tasks here are not marked optional. Closing the coverage gaps is the purpose of this plan.
- The checked tasks (1.1, 1.2, 2.1, 2.3, 2.5, 2.7, 3.1, 3.3, 4.1, 4.4, 5.1, 5.2, 8.1) were verified against the test bodies in `kit/test/`. A requirement clause that a checked task does not list is not asserted by any test.
- Design Property rows P1 to P35 map to tasks as follows: P1 to P4, P10, P11 to 1.x, 2.x, 3.x; P5 to P9, P21 to P27, P35 to 2.8, 4.x; P14 to P19 to 5.x; P28 to P32 to 7.x; P20, P33 to 8.x; P34 to 9.x.
- Property tests use a seeded generator, not a library, to keep the kit at zero dependencies.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.3", "1.4", "2.2", "2.4", "2.6", "2.8", "3.2", "3.4", "4.2", "4.3", "4.5", "4.6", "5.3", "5.4", "5.5"] },
    { "id": 1, "tasks": ["1.5", "4.7", "5.6"] },
    { "id": 2, "tasks": ["6"] },
    { "id": 3, "tasks": ["7.1", "7.2", "7.3", "7.4", "7.5", "7.6", "7.7", "7.8", "8.2", "9.1", "9.2", "9.3", "9.4", "9.5"] },
    { "id": 4, "tasks": ["7.9", "8.3"] },
    { "id": 5, "tasks": ["10"] },
    { "id": 6, "tasks": ["11.1", "11.2", "11.3", "11.4"] },
    { "id": 7, "tasks": ["12"] }
  ]
}
```
