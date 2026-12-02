# Requirements Document

## Introduction

The manifest compiler turns a host app's `.kiro/` folder (feature specs, bugfix specs, steering, hooks) into `familiar.manifest.json`, the file the `<familiar-ghost>` runtime reads. It also matches error messages to spec'd errors, resolves a rewrite (a quip plus a literal fix) for each spec'd error, caches build-time LLM rewrites, emits the runtime files, audits app source for unspec'd error strings, and exposes all of this through the `familiar` CLI.

These requirements describe the behaviour of `kit/src/compile.mjs`, `kit/src/build.mjs`, `kit/src/audit.mjs`, `kit/src/rewrite.mjs` and `kit/bin/familiar.mjs` as it exists today. They propose nothing new. Behaviour that the design records as a gap or as unintended is not required here.

## Glossary

- **Compiler**: The module `kit/src/compile.mjs`, which parses Kiro formats and assembles the Manifest.
- **Parser**: Any of the pure functions in the Compiler that read a string and return structured data (`parseFrontMatter`, `parseRequirements`, `parseBugfix`, `parseTasks`, `parseSteering`, `parseHooks`).
- **Manifest**: The JSON object the Compiler produces, with the keys `familiar`, `app`, `persona`, `steps`, `errors`, `glossary`, `progress`, `source` and `warnings`.
- **Kiro_Directory**: A host app's `.kiro` folder.
- **Spec**: A folder under `.kiro/specs/` holding `requirements.md` or `bugfix.md`, and optionally `tasks.md`.
- **Feature_Spec**: A Spec whose `requirements.md` is read.
- **Bugfix_Spec**: A Spec read from `bugfix.md` because the folder has no `requirements.md`.
- **Requirement**: A `### Requirement N` section of a `requirements.md`.
- **Criterion**: A numbered line under `#### Acceptance Criteria`, or a Bugfix_Spec expected-behaviour entry containing `SHALL`.
- **Familiar_Comment**: An HTML comment of the form `<!-- familiar: key="value" ... -->`.
- **Anchor**: The `anchor` attribute of a Familiar_Comment, a CSS selector.
- **Step**: An entry in `Manifest.steps`, created from an anchored Requirement.
- **Shipped**: A Requirement number referenced by at least one ticked task in `tasks.md`, or any Requirement of a Spec that has no `tasks.md`.
- **Pending**: An anchored Requirement that is not Shipped. Its Step id is listed in `source.pending`.
- **Optional_Task**: A task line with `*` after the checkbox, such as `- [ ]* 2.1 Title`.
- **Error_Entry**: An entry in `Manifest.errors`, created from a Criterion that names a quoted error message.
- **Author_Fix**: The text of a `- Fix:` line under a Criterion.
- **Error_Code**: The prefix of an error message matching `^([A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+):`.
- **Steering_File**: A `*.md` file in `.kiro/steering/`.
- **Inclusion_Mode**: The value of `inclusion` in steering front matter: `always`, `fileMatch`, `manual` or `auto`.
- **Persona_File**: A Steering_File with `familiar: persona` in front matter, or whose base name starts with `familiar` or `ghost`.
- **Product_File**: A Steering_File whose base name starts with `product`.
- **Hook**: An entry read from a file in `.kiro/hooks/`.
- **V1_Hook_File**: A hooks JSON file whose top-level `hooks` property is an array.
- **Legacy_Hook_File**: A `.kiro.hook` file, or a JSON hooks file without a `hooks` array, read as a single Hook.
- **Recompile_Hook**: An enabled Hook whose command or prompt matches `familiar build`, `familiar.mjs build`, `npm run familiar` (optionally `-s`) or `familiar_build`.
- **Matcher**: The function `matchError` in `kit/src/rewrite.mjs`.
- **Rewriter**: The functions `fallbackRewrite`, `genericFix`, `validateRewrite` and `llmRewrite` in `kit/src/rewrite.mjs`.
- **Builder**: The function `build` in `kit/src/build.mjs`.
- **Rewrite_Cache**: The file `familiar.rewrites.json` in the parent directory of the Kiro_Directory.
- **Cache_Key**: The first 16 hex characters of `sha1(personaKey + '|' + message)`, where `personaKey` is `JSON.stringify([persona.name, persona.voice, persona.never])`.
- **Auditor**: The function `auditSource` in `kit/src/audit.mjs`.
- **CLI**: The command `familiar` in `kit/bin/familiar.mjs`, limited here to `build`, `check`, `audit` and `print`.
- **Allow_Prefix**: A value of the CLI `--allow` option, a string prefix.

## Requirements

### Requirement 1: Parse steering front matter

**User Story:** As a Kiro user, I want steering front matter read in every documented form, so that the ghost knows how each steering file is included.

#### Acceptance Criteria

1. WHEN a document starts with a `---` block, THE Parser SHALL return the block's keys as `data` and the remaining text as `body`.
2. WHEN a document has no leading `---` block, THE Parser SHALL return an empty `data` object and the whole input as `body`.
3. WHEN a front matter value is a scalar, THE Parser SHALL return the value with surrounding single or double quotes removed.
4. WHEN a front matter value is written as `[a, b]`, THE Parser SHALL return an array of the unquoted items.
5. WHEN a front matter key has an empty value followed by indented `- item` lines, THE Parser SHALL return an array of the unquoted items.
6. WHEN a Steering_File has `inclusion: always`, `inclusion: fileMatch`, `inclusion: manual` or `inclusion: auto`, THE Parser SHALL record that value as the file's Inclusion_Mode in `source.steering`.
7. WHEN a Steering_File has no `inclusion` key, THE Parser SHALL record the Inclusion_Mode `always`.
8. WHEN a fileMatch Steering_File has `fileMatchPattern` as a quoted string, an inline array or a YAML list, THE Parser SHALL read the pattern or patterns from the front matter.
9. WHEN an auto Steering_File has `name` and `description` keys, THE Parser SHALL read both values from the front matter.
10. THE Compiler SHALL compile the content of every Steering_File regardless of its Inclusion_Mode.

### Requirement 2: Extract persona, app identity and glossary from steering

**User Story:** As a developer, I want the ghost's persona, the app's name and the glossary taken from steering, so that the ghost speaks in the voice I wrote down.

#### Acceptance Criteria

1. WHEN a Steering_File has a `##` heading containing `glossary` or `terms`, THE Parser SHALL read each bullet of the form `**Term**: definition` or `Term: definition` under it as a glossary entry.
2. WHEN a Persona_File has a heading containing `persona` or `identity`, THE Parser SHALL read each `Key: value` bullet under it into the persona with the key lowercased.
3. WHEN a Persona_File has a heading containing `voice` or `tone`, THE Parser SHALL read its bullets as voice rules.
4. WHEN a Persona_File has a heading containing `never`, `avoid` or `don't`, THE Parser SHALL read its bullets as the never-list.
5. WHEN a Persona_File has a heading containing `quip`, `line` or `greeting`, THE Parser SHALL read its bullets as quips with surrounding double quotes removed.
6. WHEN a Persona_File has a heading containing `tour order` or `order`, THE Parser SHALL read its bullets as the ordered list of Spec names with backticks removed.
7. WHEN a Steering_File is not a Persona_File, THE Parser SHALL read only its glossary bullets and ignore its persona, voice, never, quip and order sections.
8. WHEN a heading matches more than one section pattern, THE Parser SHALL use the first match in this order: glossary, persona, voice, never, quip, tour order.
9. WHEN a Product_File has `app` in front matter, THE Parser SHALL set `app.name` to that value, otherwise to its `#` heading without a leading `Product:`.
10. WHEN a Product_File has `description` in front matter, THE Parser SHALL set `app.description` to that value, otherwise to the first non-bullet paragraph before any `##` heading.
11. IF steering supplies no persona name, THEN THE Compiler SHALL set `persona.name` to `Wisp`, `persona.pronoun` to `it` and `persona.tagline` to `Your mischievous guide`.
12. IF steering supplies no quips, THEN THE Compiler SHALL set `persona.quips` to the six default quips.
13. IF no Product_File supplies an app name, THEN THE Compiler SHALL set `app.name` to `This app`.

### Requirement 3: Parse requirements.md

**User Story:** As a developer, I want a feature spec's requirements read into steps and criteria, so that the ghost can tour the features the spec describes.

#### Acceptance Criteria

1. WHEN a `#` heading appears before the first Requirement, THE Parser SHALL set the Spec title to that heading without a leading `Requirements` or `Requirements Document`.
2. WHEN a `## Introduction` section appears before the first Requirement, THE Parser SHALL collect its lines as the Spec introduction.
3. WHEN a `## Glossary` section appears before the first Requirement, THE Parser SHALL read each bullet of the form `- **Term**: definition` as a glossary entry and continue to read every later Requirement.
4. WHEN a glossary term contains an underscore, THE Parser SHALL exclude it from the glossary.
5. WHEN a line matches `### Requirement N` or `### Requirement N: Title`, THE Parser SHALL open a Requirement numbered N, titled with the text after the colon or `Requirement N` when no title is given.
6. WHEN a line matches `**User Story:** As a ROLE, I want [to] WANT[, so that WHY]`, THE Parser SHALL set the Requirement's role, want, why and whether the want began with `to`.
7. WHEN a Familiar_Comment appears after a Requirement heading and before any Criterion, THE Parser SHALL attach its attributes to the Requirement.
8. WHEN a Familiar_Comment appears after a Criterion has started, THE Parser SHALL attach its attributes to that Criterion.
9. THE Parser SHALL read attribute values written as `key="v"`, `key='v'` or `key=v`.
10. WHEN a numbered line appears under `#### Acceptance Criteria`, THE Parser SHALL create a Criterion with the id `<Requirement number>.<line number>`.
11. WHEN an indented `- Fix:`, `- Field:` or `- Hint:` line follows a Criterion, THE Parser SHALL attach its value to that Criterion, with backticks removed from a Field value.
12. WHEN a line matches no recognised marker, THE Parser SHALL skip the line without raising an error.

### Requirement 4: Recognise spec'd errors in criteria

**User Story:** As a developer, I want criteria that name an error message turned into known errors, so that the ghost can explain them.

#### Acceptance Criteria

1. WHEN a Criterion contains `SHALL` followed by `show`, `display`, `return` or `raise`, optional filler words, and a message in straight or curly double quotes, THE Compiler SHALL create an Error_Entry whose `message` is the quoted text.
2. WHEN an Error_Entry message contains a `{name}` placeholder, THE Compiler SHALL set `match.regex` to a case-insensitive pattern in which each placeholder matches one or more characters.
3. WHEN an Error_Entry message contains no placeholder, THE Compiler SHALL set `match.exact` to the normalised message.
4. THE Compiler SHALL normalise a message by lowercasing it, collapsing whitespace, trimming it and removing trailing `.` and `!` characters.
5. WHEN an Error_Entry message starts with an Error_Code, THE Compiler SHALL set `code` to that Error_Code, otherwise to an empty string.
6. WHEN a Criterion starts with `IF`, `WHEN`, `WHILE` or `WHERE`, THE Compiler SHALL set the Error_Entry `cause` to that clause converted to second person.
7. WHEN a Criterion has an Author_Fix, THE Compiler SHALL set the Error_Entry `fix` to the Author_Fix as a capitalised sentence.
8. THE Compiler SHALL set the Error_Entry `field` to the Criterion's `Field` line, otherwise to the Criterion's `field` attribute, otherwise to an empty string.
9. THE Compiler SHALL set the Error_Entry `id` to `<spec name>:<criterion id>`.
10. THE Compiler SHALL create Error_Entry items from every Criterion, whether or not its Requirement is anchored or Shipped.
11. WHEN a Criterion becomes an Error_Entry, THE Compiler SHALL exclude that Criterion from the Step tips and condition.

### Requirement 5: Read tasks.md for shipped and pending status

**User Story:** As a developer, I want ticked tasks to decide what the ghost tours, so that the tour covers only what has shipped.

#### Acceptance Criteria

1. WHEN a line matches `- [ ] ...`, `- [x] ...`, `- [X] ...`, `- [~] ...` or `- [-] ...`, THE Parser SHALL read it as a task with an optional numeric id and a title.
2. WHEN a task line has `*` after the checkbox, THE Parser SHALL read the task as an Optional_Task and apply the same done rules as for other tasks.
3. THE Parser SHALL mark a task as done only when its checkbox contains `x` or `X`.
4. WHEN a line `_Requirements: 1.1, 1.2_` follows a task, THE Parser SHALL attach the listed references to that task.
5. WHEN a task is done, THE Parser SHALL add the major number of each of its references to `shipped`.
6. WHEN a task is not done, THE Parser SHALL add the major number of each of its references to `planned`.
7. THE Parser SHALL return the total task count and the done task count.
8. THE Compiler SHALL report each Spec's done and total task counts in `Manifest.progress`.
9. IF a Spec has no `tasks.md`, THEN THE Compiler SHALL treat every Requirement of that Spec as Shipped.

### Requirement 6: Read bugfix.md expected behaviour

**User Story:** As a developer, I want a bugfix spec's expected behaviour to define known errors, so that a bug fixed in the spec is fixed in the ghost.

#### Acceptance Criteria

1. WHEN a bugfix document has a section headed `Expected Behavior` or `Expected Behaviour`, as a `#` heading or a bold line, THE Parser SHALL read each bullet or numbered line in it that contains `SHALL` as an entry with the id `bug.N`.
2. WHEN an indented `- Fix:`, `- Field:` or `- Hint:` line follows an expected-behaviour entry, THE Parser SHALL attach its value to that entry.
3. WHEN a section is headed `Current Behavior` or `Unchanged Behavior`, THE Parser SHALL skip its lines.
4. WHEN a bugfix document has a `#` heading, THE Parser SHALL set the Spec title to that heading without a leading `Bugfix`, `Bugfix Requirements` or `Bugfix Document`.
5. WHEN an expected-behaviour entry names a quoted error message, THE Compiler SHALL create an Error_Entry with a `bugfix` property holding the Spec name and a `step` of `null`.
6. THE Compiler SHALL create no Steps from a Bugfix_Spec.

### Requirement 7: Read hooks

**User Story:** As a developer, I want my Kiro hooks read, so that the compiler can tell whether a hook regenerates the ghost.

#### Acceptance Criteria

1. WHEN a hooks file contains JSON with a top-level `hooks` array, THE Parser SHALL read each array item as a Hook from a V1_Hook_File.
2. WHEN a hooks file contains JSON without a `hooks` array, THE Parser SHALL read the whole object as one Hook from a Legacy_Hook_File and mark it `legacy: true`.
3. THE Parser SHALL read a Hook's trigger from `trigger`, otherwise from `when.type`.
4. THE Parser SHALL read a Hook's action text from `action.command`, `action.prompt`, `then.command` or `then.prompt`, in that order.
5. THE Parser SHALL read a Hook's matcher from `matcher`, otherwise from the `when.patterns` values joined with `, `.
6. THE Parser SHALL set `enabled` to false only when the Hook's `enabled` field is literally `false`.
7. WHEN a Hook's action text matches `familiar build`, `familiar.mjs build`, `npm run familiar`, `npm run -s familiar` or `familiar_build`, THE Parser SHALL set `regeneratesGhost` to true.
8. IF a hooks file is not valid JSON, THEN THE Parser SHALL skip that file without raising an error.
9. THE Compiler SHALL read files in `.kiro/hooks/` whose names end in `.json` or `.kiro.hook`.
10. THE Compiler SHALL list each Hook's name, trigger and `regeneratesGhost` value in `source.hooks`.

### Requirement 8: Read the Kiro directory

**User Story:** As a developer, I want the whole `.kiro` tree compiled in one call, so that the manifest reflects all my specs, steering and hooks.

#### Acceptance Criteria

1. WHEN a Spec folder contains `requirements.md`, THE Compiler SHALL read it as a Feature_Spec and ignore any `bugfix.md` in the same folder.
2. WHEN a Spec folder contains `bugfix.md` and no `requirements.md`, THE Compiler SHALL read it as a Bugfix_Spec.
3. IF a Spec folder contains neither `requirements.md` nor `bugfix.md`, THEN THE Compiler SHALL skip the folder.
4. THE Compiler SHALL read `tasks.md` only for a Feature_Spec.
5. THE Compiler SHALL read Spec folders, Steering_File items and hooks files in sorted name order.
6. IF the `specs`, `steering` or `hooks` folder is missing, THEN THE Compiler SHALL continue without raising an error.
7. FOR ALL identical Kiro_Directory contents, THE Compiler SHALL produce an identical Manifest.

### Requirement 9: Assemble steps from requirements

**User Story:** As a developer, I want anchored, shipped requirements turned into tour steps, so that the tour matches the product.

#### Acceptance Criteria

1. WHEN an anchored Requirement is Shipped, THE Compiler SHALL create a Step with the id `<spec name>#<requirement number>`.
2. WHEN an anchored Requirement is Pending and `includeUnshipped` is false, THE Compiler SHALL add the Step id to `source.pending` and create no Step.
3. WHERE `includeUnshipped` is true, THE Compiler SHALL create Steps for Pending Requirements with `shipped` set to false.
4. WHEN a Requirement has a `title` attribute, THE Compiler SHALL use it as the Step title, otherwise the Requirement title.
5. WHEN a Requirement has a `say` attribute, THE Compiler SHALL use it as the Step body, otherwise the Requirement's want as `Here you can <want>.` when the want began with `to`, or `Here you get <want>.` otherwise, converted to second person.
6. WHEN a Requirement has a `why`, THE Compiler SHALL set the Step `why` to `So <why>.` in second person, otherwise to an empty string.
7. WHEN a non-error Criterion has a Hint line, THE Compiler SHALL add the Hint as a sentence to the Step `tips`.
8. WHEN a Requirement has a `when` attribute, THE Compiler SHALL use it as the Step condition source.
9. WHEN a Requirement has no `when` attribute and a Criterion matches `WHEN|IF|WHERE ..., THE ... SHALL reveal ...`, THE Compiler SHALL use the first such clause in second person as the condition source.
10. WHEN a Step has a condition source, THE Compiler SHALL set `condition` to `This part only appears when <source>.` if the source starts with `the`, `a` or `an`, otherwise `This part only appears if <source>.`.
11. WHEN a Requirement has `tour="off"`, THE Compiler SHALL set the Step `tour` to false.
12. THE Compiler SHALL sort Steps by the numeric `order` attribute, treating an unset order as 1e9 and keeping the original order among equal values.
13. THE Compiler SHALL order Specs by their position in the steering tour order, then Specs not listed by name using `localeCompare`.
14. THE Compiler SHALL convert first-person pronouns (`I`, `my`, `me`, `we`, `our`, `us`, `mine`, `myself`) to second person in generated Step text.

### Requirement 10: Report compile warnings

**User Story:** As a developer, I want warnings about specs the ghost cannot use well, so that I can fix the spec.

#### Acceptance Criteria

1. IF a Shipped Requirement has no Anchor, THEN THE Compiler SHALL add a warning naming the Requirement and stating that the tour skips it.
2. IF a Requirement has no Anchor, THEN THE Compiler SHALL create no Step for it.
3. IF an Error_Entry has no Author_Fix, THEN THE Compiler SHALL add a warning naming the Spec, the Criterion id and the message.
4. IF the Kiro_Directory has at least one source file and no Recompile_Hook exists, THEN THE Compiler SHALL add a warning that no Kiro hook regenerates the manifest.
5. THE Compiler SHALL include the warnings in the Manifest returned by `compileDir`.

### Requirement 11: Merge bugfix errors into feature errors

**User Story:** As a developer, I want a bugfix spec's expected behaviour to win over the feature spec for the same error, so that the ghost reflects the bugfix.

#### Acceptance Criteria

1. WHEN a Bugfix_Spec entry has the same message as an existing Error_Entry, or the same Error_Code, THE Compiler SHALL replace that entry with one merged entry that keeps the existing `step`.
2. WHEN a Bugfix_Spec entry is merged, THE Compiler SHALL use the bugfix `fix` when it is non-empty, otherwise the existing `fix`, and likewise for `field`.
3. WHEN a Bugfix_Spec has already contributed an Error_Entry with the same message or Error_Code, THE Compiler SHALL add no Feature_Spec Error_Entry for it.
4. WHEN a Bugfix_Spec entry matches no existing Error_Entry, THE Compiler SHALL append it with `step` set to `null`.

### Requirement 12: Describe sources in the manifest

**User Story:** As a developer, I want the manifest to record what it was built from, so that I can tell when it is stale.

#### Acceptance Criteria

1. THE Compiler SHALL set `familiar` to the manifest version, 1.
2. THE Compiler SHALL set `source.hash` to the first 12 hex characters of the sha256 of all Spec and Steering_File source texts joined with newlines.
3. WHEN only a hooks file changes, THE Compiler SHALL produce the same `source.hash`.
4. THE Compiler SHALL list the Spec and Steering_File paths in `source.files`, and each Steering_File name with its Inclusion_Mode in `source.steering`.
5. THE Compiler SHALL list steering glossary entries first, then Spec glossary entries whose term is not already present, comparing terms case-insensitively.

### Requirement 13: Match messages to spec'd errors

**User Story:** As a user, I want an error message matched to the right spec'd error, so that the ghost explains the message I see.

#### Acceptance Criteria

1. WHEN a message's normalised form equals an Error_Entry's `match.exact`, THE Matcher SHALL return the first such Error_Entry in manifest order.
2. WHEN no exact match exists and the trimmed message matches an Error_Entry's `match.regex` case-insensitively, THE Matcher SHALL return the first such Error_Entry in manifest order.
3. WHEN neither an exact nor a regex match exists and the message starts with an Error_Code, THE Matcher SHALL return the first Error_Entry with that `code`.
4. IF no pass matches, THEN THE Matcher SHALL return `null`.
5. IF an Error_Entry has an invalid regular expression, THEN THE Matcher SHALL skip that entry without raising an error.
6. THE Matcher SHALL prefer every exact match over every regex match, regardless of manifest position.

### Requirement 14: Produce offline and validated rewrites

**User Story:** As a developer, I want a deterministic offline rewrite and a validated LLM rewrite, so that the ghost never shows an empty or oversized fix.

#### Acceptance Criteria

1. WHEN `fallbackRewrite` receives a message, THE Rewriter SHALL pick the quip at index `hashString(normalised message) % quips.length` from the persona quips, or the default quips when the persona has none.
2. WHEN the matched Error_Entry has an Author_Fix, THE Rewriter SHALL use it as the fallback fix, otherwise the result of `genericFix`.
3. FOR ALL identical inputs, THE Rewriter SHALL return an identical fallback rewrite.
4. WHEN `genericFix` receives stack-trace-like text, THE Rewriter SHALL return a line saying the problem is on the service's side.
5. WHEN `genericFix` receives other text, THE Rewriter SHALL test the keyword groups in a fixed order and return the fix for the first group that matches, otherwise the message as a sentence.
6. IF a model quip is empty or longer than 110 characters, THEN THE Rewriter SHALL reject the rewrite.
7. IF a model fix is empty or longer than 200 characters, THEN THE Rewriter SHALL replace it with the fallback fix.
8. WHEN the matched Error_Entry has an Author_Fix, THE Rewriter SHALL use the Author_Fix instead of the model fix.
9. WHEN the model returns valid JSON, THE Rewriter SHALL return `{ quip, fix, source: 'llm' }`.
10. IF the model returns output that is not valid JSON, THEN THE Rewriter SHALL raise an error.

### Requirement 15: Cache rewrites by message and persona

**User Story:** As a developer, I want build-time rewrites cached in git, so that builds are deterministic and work offline.

#### Acceptance Criteria

1. THE Builder SHALL read and write the Rewrite_Cache in the parent directory of the Kiro_Directory.
2. THE Builder SHALL compute each Error_Entry's Cache_Key from the persona name, voice, never-list and the message.
3. WHEN the Rewrite_Cache has an entry for an Error_Entry's Cache_Key, THE Builder SHALL set the Error_Entry `rewrite` to the cached quip with `fix` set to the Author_Fix when present, otherwise the cached fix.
4. WHEN a cache entry is used, THE Builder SHALL count it in `stats.cached` and carry it into the next cache.
5. WHEN the Author_Fix of an Error_Entry changes and the message and persona do not, THE Builder SHALL keep using the cached quip.
6. WHEN the persona name, voice or never-list changes, THE Builder SHALL treat cached entries for the old Cache_Key as misses.
7. WHEN an LLM rewrite succeeds, THE Builder SHALL store it in the next cache with `source: 'llm-build'` and count it in `stats.llm`.
8. WHEN a rewrite comes from the offline fallback, THE Builder SHALL set `source: 'offline-build'`, count it in `stats.offline` and leave it out of the next cache.
9. WHERE the `rewrite` option is true, or the next cache is non-empty, THE Builder SHALL write the next cache to the Rewrite_Cache.
10. WHEN the Rewrite_Cache is written, THE Builder SHALL drop entries whose Cache_Key matches no current Error_Entry.

### Requirement 16: Rewrite uncached errors with an LLM at build time

**User Story:** As a developer, I want uncached errors rewritten by an LLM only when I ask, so that normal builds make no network calls.

#### Acceptance Criteria

1. WHERE the `rewrite` option is true and a base URL and key are set, THE Builder SHALL call the LLM for each Error_Entry missing from the Rewrite_Cache.
2. THE Builder SHALL read the base URL from `FAMILIAR_LLM_BASE_URL`, otherwise `AZURE_FOUNDRY_OPENAI_V1`, and the key from `FAMILIAR_LLM_KEY`, otherwise `AZURE_FOUNDRY_KEY`.
3. THE Builder SHALL read the model from `FAMILIAR_LLM_MODEL`, otherwise `gpt-5.4-mini`.
4. THE Builder SHALL use a timeout of 20000 ms for each build-time LLM call.
5. IF an LLM call fails with an error message matching `429`, `5\d\d` or `abort`, THEN THE Builder SHALL retry up to four attempts in total, waiting 1500 ms, 3000 ms and 6000 ms between attempts.
6. IF an LLM call fails with any other error, THEN THE Builder SHALL stop retrying that Error_Entry.
7. IF the LLM rewrite for an Error_Entry fails, THEN THE Builder SHALL warn with `LLM rewrite failed for <id>: <reason>` and use the offline fallback.
8. IF the `rewrite` option is false, or the base URL or key is missing, THEN THE Builder SHALL use the offline fallback for each uncached Error_Entry without a warning.
9. IF the Rewrite_Cache exists and is not valid JSON, THEN THE Builder SHALL fail with the JSON parse error.

### Requirement 17: Emit build output

**User Story:** As a developer, I want the build to write the manifest, the runtime and the serverless handler, so that I can deploy the ghost.

#### Acceptance Criteria

1. IF the Kiro_Directory does not exist, THEN THE Builder SHALL throw `No .kiro directory at <path>`.
2. WHERE an `out` directory is given, THE Builder SHALL write `familiar.manifest.json` as 2-space JSON and `familiar.js` containing `paper-art.js`, a newline and `familiar.js`.
3. THE Builder SHALL omit `warnings` from every written manifest.
4. WHERE an `api` directory is given, THE Builder SHALL copy `compile.mjs`, `rewrite.mjs` and `server.mjs` from `kit/src` into it.
5. WHERE an `api` directory is given, THE Builder SHALL write `manifest.mjs` containing `export default <manifest JSON>;` under a "Generated by familiar build" header.
6. THE Builder SHALL return the manifest without warnings, the warnings, `stats`, the list of written paths and the cache path.
7. WHEN `summarize` receives a Manifest, THE Builder SHALL return the app name, ghost name, toured Step lines, the hint-only count, pending ids, error count, messages without a Fix and glossary terms and hooks.

### Requirement 18: Audit source for unspec'd errors

**User Story:** As a developer, I want coded error strings in my source checked against the specs, so that no error reaches users without a spec.

#### Acceptance Criteria

1. WHEN the Auditor walks a directory, THE Auditor SHALL read files ending in `.js`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.jsx`, `.html`, `.vue` or `.svelte`.
2. THE Auditor SHALL skip `node_modules`, names starting with `.`, `familiar.js` and `_familiar`.
3. THE Auditor SHALL find string literals in single, double and backtick quotes that start with an Error_Code followed by a space, with a body of 4 to 160 characters.
4. THE Auditor SHALL find any string literal immediately preceded by `/* familiar-error */`.
5. WHEN a found string is matched by the Matcher, THE Auditor SHALL list it in `known`.
6. WHEN a found string is not matched and does not start with an Allow_Prefix, THE Auditor SHALL list it in `unknown` with its file and line.
7. WHEN an Error_Entry's message and id are never matched by any found string, THE Auditor SHALL list the Error_Entry in `unused`.
8. WHEN two Criteria share one message and the source contains that message, THE Auditor SHALL list it neither as `unknown` nor as `unused`.
9. WHEN a string literal contains an apostrophe inside double or backtick quotes, THE Auditor SHALL still find the whole string.

### Requirement 19: Run the compiler from the command line

**User Story:** As a developer, I want `familiar build`, `check`, `audit` and `print`, so that I can run the compiler locally and in hooks.

#### Acceptance Criteria

1. IF the Kiro_Directory path does not exist, THEN THE CLI SHALL print `No .kiro directory at <path>` to stderr and exit with code 1.
2. THE CLI SHALL read the Kiro_Directory from `--kiro`, defaulting to `.kiro`.
3. WHEN `familiar build` runs, THE CLI SHALL call the Builder with `--out` defaulting to `public`, and print the counts of cached, LLM and offline rewrites and every warning.
4. WHEN `familiar print` runs, THE CLI SHALL print the Manifest including `warnings` as JSON.
5. WHEN `familiar check` runs, THE CLI SHALL print the tour step, error and glossary counts, every warning, and the Pending Step ids.
6. IF `familiar check` finds no Steps and no Pending Steps, THEN THE CLI SHALL print an error and exit with code 1.
7. WHEN `familiar check` finds only Pending Steps, THE CLI SHALL exit with code 0.
8. WHERE the `--include-unshipped` flag is given to `build`, `check` or `print`, THE CLI SHALL compile with `includeUnshipped` set to true.
9. WHEN `familiar audit` runs, THE CLI SHALL compile with `includeUnshipped` set to true, audit the directories from `--src` (comma-separated, default `src`) and print the known, unknown and unused counts.
10. WHERE `--allow` is given to `familiar audit`, THE CLI SHALL pass its comma-separated values to the Auditor as Allow_Prefix values.
11. WHERE `--json` is given to `familiar audit`, THE CLI SHALL print the audit result as JSON.
12. IF `--strict` is given and the audit finds at least one unknown string, THEN THE CLI SHALL exit with code 1.
13. IF `--strict` is not given, THEN THE CLI SHALL exit with code 0 after an audit regardless of unknown strings.
14. IF the command is not recognised, THEN THE CLI SHALL print `Unknown command <name>` to stderr and exit with code 1.
