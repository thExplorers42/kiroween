# Kiro log

An honest record of what Kiro did on Doppel. Kiro CLI 3.8.1 (V3 engine), logged in with a team account whose credits are shared across seven Kiroween projects, so runs are kept to substantive work.

Who did what. Claude Code agents wrote most of the app code (UI, API routes, `lib/`). A Claude Code agent wrote the first drafts of the steering files, the hooks, the agents, the MCP config, the `likeness-check` skill and the `voice-twin` power, after reading the current Kiro docs. Kiro CLI generated the specs from those drafts and the real code, and executed the implementation tasks listed below. Every Kiro output was reviewed afterwards by Claude Code; edits made after review are listed under each run.

Docs read before writing any `.kiro` file (2 Dec 2026): kiro.dev/docs/steering, /hooks, /hooks/types, /hooks/actions, /hooks/examples, /ide/whats-new-v1/hooks, /specs, /mcp/configuration, /custom-agents/creating, /custom-agents/configuration-reference, /skills, /powers, /powers/create, /powers/installation.

Consequences of reading the docs:
- Hooks use the v1 schema in `.kiro/hooks/*.json` with PascalCase triggers (`PostFileSave`, `PostTaskExec`, `PreToolUse`). The older `.kiro.hook` format with `when`/`then` is legacy, so it is not used.
- v1 has no manual hook trigger. The docs point on-demand workflows to manual steering, so the ship check is `.kiro/steering/ship-check.md` with `inclusion: manual`, run as `/ship-check`.
- Custom agents do not load steering on their own, so both agents list steering files in `resources`.

## Setup (no Kiro credits)

| When (IST) | Command | Result |
|---|---|---|
| 2 Dec 11:5x | `kiro-cli whoami` | First check: not logged in. Second check: logged in with Google. |
| 2 Dec 12:2x | `kiro-cli powers install ./.kiro/powers/voice-twin` | `Installed power "voice-twin"` |

## Run 1: whos-real-game spec

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace --mode spec "Feature spec: whos-real-game ... Write the spec into .kiro/specs/whos-real-game/ ... use them as input ... must match the code that already exists: read lib/game.ts, lib/server/rooms.ts ... list those cases as open issues ..."`

- 4 min 40 s. Spec mode asked "Requirements or Technical Design first?"; in non-interactive mode it chose requirements first and ran its `feature-requirements-first-workflow` sub-agent. It read 19 files, ran 7 grep searches, wrote the three files, then ran its spec format check.
- Output: 9 requirements with EARS criteria, a 322 line design with a mermaid sequence diagram, 157 lines of tasks. It replaced the hand draft's assumptions with the code's real behaviour: `MAX_ROUNDS` is 50, not 10; the twin answers when the host answers, not when the question arrives; there is no ETag or poll limit; solo play has two modes.
- Open issues it found in the code, each with a Fix task: the reveal always says the twin answer came from gpt-5.4-mini even when the offline fallback wrote it; solo mode drops the draft's `mode`; the room page pulses NERVES on every poll; the simulated friend Theo's picks count toward the real replacement meter; `handle()` logs `e.message`; `ipHash` has no daily salt.
- Review: kept as is.

## Runs 2 to 4: organ specs (in parallel)

Same prompt template (`--mode spec`, draft files as input, code as the source of truth, open issues with Fix tasks, edit only the spec folder), run three at a time.

| Spec | Time | What Kiro found |
|---|---|---|
| organ-memory-retrieval | 4 min 49 s | The code embeds the newest 800 samples, not 2,000; no `ORGAN: MEMORY` label on the draft screen and no sign of embeddings versus word overlap; the feed page overwrites the "Memory is offline" note at once and ignores `droppedVectors`; a corrupt stored vector makes `atob` throw before the `try` in `draft()`, so drafting ends with nothing. Proposed extracting `lib/embedInputs.ts` and `lib/embedBatches.ts` so the logic is testable. |
| organ-mouth-drafting | 11 min 21 s | The copy label is optional and reads "drafted with my Doppel"; organ labels are reworded; drafts padded with fallback text are still returned as `mode: "model"`; read-aloud has no `speechSynthesis` fallback; `/api/speak` accepts extra keys; an unguarded `res.json()` in `chat()` can throw a `SyntaxError` quoting the model body. It first proposed `fast-check` for property tests, then swapped it for a seeded generator because `tech.md` asks for a reason before any new dependency. |
| organ-tongue-style-profile | 5 min 15 s | The sender picker shows only the first 8 senders, so a user in a big group chat cannot pick themselves (breaks consent rule 3); anatomy and feed labels are bare tags; the empty anatomy copy and the 5 sample build gate disagree with the steering; the Mara fixture and calibration tests did not exist. |

Review edits: removed four em dashes Kiro wrote in `organ-mouth-drafting/design.md` (the steering bans them).

A fourth session started at the same time (executing the fixtures tasks) was refused with `ClientThrottleError`: "You're sending requests faster than your rate limit allows". It was a rate limit, not a credit error. Later runs are queued one at a time.

## Runs 5 to 7: remaining specs (in parallel)

| Spec | Time | What Kiro found |
|---|---|---|
| organ-ear-voice-ingest | 5 min 4 s | The transcribe route answers 503 or 429 instead of a 200 offline answer; the transcript has no EAR label (it proposed a new `ORGAN: EAR (STORED TRANSCRIPT)` label and flagged that this needs the owner's decision because it edits steering); picking a speaker after the sample note adds Mara's lines to the user's own twin (breaks "own writing only"); the route logs `e.message`. Upload is in the brief but not in the code, so it got its own task group. |
| escalation-and-replacement | 2 min 55 s | Requirements only in this run (spec mode stopped to ask which phase next). The inbox has four stages, not three (the fourth auto-sends after a 5 s countdown with a "Stop it" button); the simulated friend Theo can push the meter to "winning" on his own; demo rooms are detected by `hostName === "Mara"`, so a real user called Mara is never counted; replaying the inbox inflates the meter. |
| consent-and-labelling | 8 min 38 s | Ten open issues, including no shared label source, the optional copy label, no daily salt on the IP hash, six `e.message` log calls and no log helper, no `server-only` import in `lib/server/`, consent and error pages more than two taps from delete, and delete not reporting failed room deletes. It asked to confirm two choices: removing the label checkbox entirely, and adding `server-only` as a dependency. |

## Run 8: escalation-and-replacement, design and tasks (resumed session)

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace --resume-id sess_ddb899c5-... --mode spec "Continue the escalation-and-replacement spec. First add one requirement 'Haunt tiers' following .kiro/steering/design-system.md ... lib/haunt.ts ... components/HauntToggle.tsx ... Then write design.md and tasks.md ..."`

- 13 min 35 s, resumed from run 6 so Kiro kept its requirements context.
- Output: a "Haunt tiers" requirement (11.x), a design with a mermaid diagram covering both the replacement counters and the haunt store, correctness properties, a pure `resolveHaunt()` so the tier logic is testable without a DOM, and tasks covering all 107 criteria. It found that the app already had a second haunt reader, `components/useHauntTier.ts` (a `MutationObserver`), and planned to replace it with `useHaunt()` (OI-6), and that `globals.css` had no calm-tier rule (OI-7).
- It proposed `fast-check` as a dev dependency for property tests and wrote the reason the tech steering asks for. Property test sub-tasks are marked optional (`- [ ]*`). Left for the lead to decide.
- Review: kept. The art direction changed from CRT to Victorian spirit photography while this run was going; the later label rename (below) updated its labels.

## Steering change: CRT to spirit photography (no Kiro credits)

The lead changed the art direction. `design-system.md` was rewritten for the new medium (albumen paper, sepia ink, one cyanotype blue that means the twin, an engraved anatomical plate, double-exposure reveal). `crt-shader` was removed from `.kiro/skills/` and `horror-design` added. The organ labels across every steering file and spec were converted mechanically from `ORGAN: MOUTH (GPT-5.4-MINI)` to plate captions such as `Fig. 5 · Mouth, gpt-5.4-mini`, and NERVES became Heart (the code id stays `nerves`). The `ui-check` contrast pairs now cover ink, ink-2, dim, spirit and blood on paper and card; all pass (lowest: dim on paper, 5.54:1).

## Run 9: implement the haunt tiers (task group 11 of escalation-and-replacement)

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "Execute only the haunt tier task group ... create lib/haunt.ts, components/HauntToggle.tsx and components/haunt.module.css ... Use the skills in .kiro/skills/haunted-ui and .kiro/skills/web-design-guidelines ... Do not edit any other app file ..."`

- 53 s. Created the three files and ticked tasks 11.1 and 11.2. It left 9.1 unticked because it needed an edit to `app/layout.tsx`, which the prompt forbade, and said so.
- What it built: a pure `resolveHaunt(signals)` (stored choice, then off for reduced motion or more contrast, then calm for 4 or fewer cores or no WebGL2, then full), `getHaunt`, `setHaunt`, `useHaunt` on `useSyncExternalStore`, a radiogroup with roving tabindex and arrow-key wrap, 44 px options, and a note when the browser asks for less motion.
- It found a real mismatch: the inline `HAUNT_INIT` script in `app/layout.tsx` forces `off` under reduced motion even when the user stored a choice, while the spec lets a stored choice win, so the attribute would flip after hydration. Reported to the lead.
- Checks it ran: `npx tsc --noEmit -p .` clean, `npm test` 47 of 47, `ui-check` clean. It said plainly that it did not render the toggle in a browser.
- Review edits (Claude Code): with the new steering active, Kiro still styled the selected option and focus with `--phos` (now an alias for the twin's cyanotype blue, which must mean only the twin), set the option names in monospace (now reserved for room codes), and wrote option copy about scanlines and glow from the old CRT direction. Changed the selected state to sepia ink, the names to the small-caps face, the focus ring to `--spirit` as the steering says, and the copy to the spirit-photography tiers. `tsc`, `ui-check` and `copy-lint` pass after the edits.

## Run 10: Mara fixture (tasks 3.1 and 3.2 of organ-tongue-style-profile)

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "Execute tasks 3.1 and 3.2 of .kiro/specs/organ-tongue-style-profile/tasks.md, and nothing else ... create scripts/fixtures.ts, lib/__fixtures__/mara-profile.json and lib/fixtures.test.ts; in package.json change only the scripts block ..."`

- 27 s (this was the retry of the run refused earlier with `ClientThrottleError`).
- Created `scripts/fixtures.ts` (sorted keys, 2-space indent, final newline), `lib/__fixtures__/mara-profile.json` and `lib/fixtures.test.ts` (one line per differing field, a hint to run `npm run fixtures` when the file is missing), and added the `fixtures` npm script. It checked `tsconfig.json` already had `allowImportingTsExtensions` and changed nothing there. Ran the script twice and compared hashes, then `npm test` (48 of 48) and `tsc` (clean). Ticked 3.1 and 3.2. Left 3.3 (calibration, which would retune `lib/style.ts`) alone as told.
- Review: re-ran `npm run fixtures`, `npm test` and the `fixtures-and-tests` hook script by hand; all pass. No edits.

## Run 11: bugfix spec fallback-question-answers

QA found the bug by running `fallbackDrafts` on the seed questions with Mara's brief (Claude Code reproduction): "what did you have for dinner?" got invitation replies, "what's the worst gift you've ever gotten" got a sympathy reply, "describe your perfect sunday" got "yeah i get that".

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace --mode spec "Bugfix spec, not a feature spec: name it fallback-question-answers and write .kiro/specs/fallback-question-answers/bugfix.md, design.md and tasks.md ... [reproduction, expected behaviour, unchanged behaviour] ..."`

- 3 min 49 s. Wrote `bugfix.md` in Kiro's bugfix shape (Current behavior 1.x, Expected behavior 2.x with SHALL, Unchanged behavior 3.x with SHALL CONTINUE TO), a 252 line design and 101 lines of tasks.
- Design choices it added beyond the brief: open-question words only count at the start of a message, after a short lead-in, or as a trailing ", what", so "we're at the pub, where are you" is not hijacked; messages with "we", "us", "wanna" or "let's" stay invitations; a baseline of the old output is recorded before the fix so preservation tests can prove nothing else changed; property tests use a seeded generator because the repo has no property-testing library.
- Review: kept as is.

## Run 12: execute the bugfix

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "Execute all tasks in .kiro/specs/fallback-question-answers/tasks.md in order. You may edit only lib/fallback.ts and lib/fallback.test.ts ... Write the failing tests first and confirm they fail on the current code ... score the new answers for the 12 FRIEND_QUESTIONS with .kiro/skills/likeness-check/scripts/likeness.ts ..."`

- 2 min 52 s. Wrote the tests first: three failed on the old code, and the preservation tests passed. Added an `open` intent checked before the sad and invite checks, a bank of 8 neutral first-person replies, and verbatim reuse of the person's own past message when it overlaps the question. All tasks ticked.
- Departures it reported: the baseline went into a `BASELINE` array in `lib/fallback.test.ts` instead of `lib/__fixtures__/fallback-baseline.json`, because the prompt limited edits to two files; the reuse threshold is 0.45, not 0.25, because function words alone gave unrelated Mara messages scores up to 0.43 while real topical overlap scored 0.51 to 0.82. It used the `likeness-check` skill: first drafts for the 12 friend questions average 88 likeness (86 to 92), all 36 drafts 88.6, lowest 74. It noted that none of these first drafts are Mara's own words, because her seed corpus has nothing close enough to reuse.
- Checks: `npm test` 56 of 56, `tsc` clean, `npm run fixtures` unchanged.
- Review (Claude Code): re-ran the reproduction. All ten seed questions now get first-person answers, no invites or sympathy; "wanna get dinner tonight?", "are you around this weekend?" and "my cat died today" keep their old intents; "we are at the pub, where are you" is unchanged. Residual for the lead: with no matching example, answers are evasive stock lines ("hmm hard one / give me a sec"), which are honest but may still give the twin away in Who's real?. No edits.

## Run 13: whos-real-game, share preview requirement

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace --mode spec "Update the existing whos-real-game spec ... add one requirement 'Share preview' ... opengraph-image.tsx with next/og ImageResponse at 1200x630 ... app/icon.svg ... Read node_modules/next/dist/docs for the Next 16 opengraph-image and icon file conventions first ..."`

- A first attempt was killed after 45 s with no edits, when the shell that started it was stopped (exit 143). The rerun took 4 min 8 s.
- Added requirement 10 (Share preview), a design section, Property 7 ("Share preview is room-independent") and tasks 10.1 to 10.8. From the Next 16 docs it noted that `params` is a Promise and that Next adds the `og:image` tags itself. It proposed `lib/share.ts` so the room-code rules can be tested without `lib/server/*`, kept the alt text static because a static `alt` export cannot vary per code, and showed "your friend" because the host name needs a database query.
- It flagged that the prompt's dark phosphor colours contradicted the new paper palette in `design-system.md`, and recorded that as open issue 9.

## Run 14: build the share preview and icon

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "Execute only the new 'Share preview' tasks ... create app/(app)/r/[code]/opengraph-image.tsx and app/icon.svg ..."`

- 52 s. Created `opengraph-image.tsx`, `app/icon.svg` (a D with a faded copy offset behind it) and `lib/share.ts`, which the image imports. It ticked 10.1, 10.4 and 10.5, and left the tests and the 16 px and 32 px check unticked. `tsc` clean, `npm test` 56 of 56. It said it had not rendered either file.
- Review: Kiro drew both in the old CRT palette (`#0a0b0a`, `#8ff5bd`) because the prompt and the spec came from before the art direction changed. The lead (Claude Code) then recoloured both to the Victorian palette (paper `#ece3cf`, ink `#1f1b16`, twin `#1d4e74`).

## Hook evidence and a new hook

Kiro's session records (`~/.kiro/sessions/**/messages.jsonl`, `ContextualHookInvoked` events) show which Doppel hooks really ran: `guard-secrets` 177 times, `spec-sync` 27 times, `stop-verify` 4 times. The `PostFileSave` hooks on app code never ran, because Kiro edited app files through shell commands (run 9: "BSD sed failed on the first command... I'll use perl"), and `PostFileSave` fires only for the agent's own write tools. We added `stop-verify` on the `Stop` trigger, which runs typecheck, tests, ui-check, copy-lint and privacy-grep on files changed in the turn. In run 16 it fired and Kiro reported what it flagged: curly quotes in the room page, a capitalised name inside a twin whisper, `console.warn` calls in five routes, and `lib/server` files without `import "server-only"`.

## Run 15: Analyze Requirements on whos-real-game

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "/spec analyze_requirements whos-real-game"`

- 33 s. The docs describe this as an interactive flow where clarifying questions stream into chat. In non-interactive mode it returned one written analysis and changed nothing.
- Findings: `POST /api/rooms/[code]/join` exists in code (`joinRoom`, body `{ name }`) but no requirement or design covers it; 5.6 ("show the Heart as active") has no observable condition; 3.6 mixes a privacy property (the twin never sees the human answer) with a UI rule and has no test; 9.7 ("send no user identifier") has no check; 4.9 should quote exact strings; 10.3 needs a grep for `og:`; issue 8 (hosting as Mara) needs a criterion that the host's typed answers there are never saved as samples.

## Run 16: apply the analysis

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace --resume --mode spec "Apply your analysis to the whos-real-game spec ... Issue 9 is resolved: the lead recoloured app/icon.svg and the OG image ... close the issue. Keep existing checkbox states exactly as they are ..."`

- 11 min 42 s. Added requirement 11 for the join route and task group 12, made 5.6, 3.6 and 9.7 testable with two new properties (`roomChanged`, `twinPromptInput`), quoted the strings in 4.9, closed issue 9, marked issue 7 as intentional, and added issue 10. Existing ticks were kept.
- It checked the result against the code and reported what is still open: the room page has no `Fig. 7 · Heart, live room` caption and pulses on every poll, and the model prompt includes `brief.name`.

## Spec housekeeping (Claude Code, no Kiro credits)

- Kiro wrote `.config.kiro` (`specId`, `workflowType`, `specType`) for four specs. Claude Code added the same file to the other four (`whos-real-game`, `organ-memory-retrieval`, `organ-ear-voice-ingest`, `escalation-and-replacement`) in Kiro's format, with new UUIDs.
- Task checkboxes were audited against the code on 2 Dec. The lead had fixed several open issues found by Kiro's specs: the corrupt-vector crash (`briefWithMemory` falls back to word matching), the 8-sender limit in the picker, demo rooms (`markDemoRoom` and `isDemoRoom` in place of `hostName === "Mara"`), `e.message` in logs (`errKind(e)`), `HAUNT_INIT` now letting a stored choice win, `useHauntTier` removed, and the reveal stamp no longer claiming gpt-5.4-mini. Ticked where a task is fully done (escalation 11.3 and 18.1, ear 5.3). Where the lead met the requirement another way or only in part, the task stays open with a dated status line saying what is done.

## Run 17: the doppel-qa custom agent walks production

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace --agent doppel-qa "Walk production https://kiroween-doppel.vercel.app ... Viewport 390x844 first ... Follow .kiro/steering/ship-check.md steps 5 to 8. Save screenshots as .kiro/qa/<step>-<screen>-390.png and the full report as .kiro/qa/REPORT.md ... End by deleting everything so no room is left behind."`

- 8 min 27 s. The agent drove the Playwright MCP server: 26 screenshots, the hosted room played across two isolated browser contexts (room BAYA5), and Delete everything run at the end. The room's API returned 404 afterwards, so nothing was left on the server. Output: [`.kiro/qa/REPORT.md`](qa/REPORT.md) and the screenshots in `.kiro/qa/`.
- Pass: landing, inbox under reduced motion (the twin's draft appeared whole), the solo game, the hosted room (the question reached the host in 1.8 s), console (0 errors), and no horizontal scroll on any screen.
- Fail, each mapped to a spec task:
  - The copy line read "drafted with my Doppel", could be switched off, and the Copy button did not state it.
  - Organ captions were reworded, and the anatomy plate numbered Memory I and Gut VII, which does not match the steering's figure numbers.
  - Tap targets under 44 px: six tone chips at 40 px, the label checkbox, the voice select at 41 px, and three inline links.
  - Delete everything stayed on /settings instead of returning home.
- Notes: the revealed twin card prints its text twice in the DOM (a hidden duplicate for the double exposure), which a screen reader may read twice. The ship-check step 5.5 wording expects the meter to move after a solo round, which the Learned taste rules now forbid.
- Production was the version before run 18. The first and fourth failures are fixed in code by runs 18 and 19 and are not yet deployed.

## Run 18: consent-and-labelling tasks

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "Execute these tasks from .kiro/specs/consent-and-labelling/tasks.md ... 1.2 and 1.3 ... 1.4 limited to three places ... 4.1 ... 5.3 and 5.4 ... 6.5 ... 7.4 (server-only ...) ... Already done by the lead, do not redo ... Do not change any visual design ..."`

- 3 min 37 s. Results:
  - `lib/labels.ts`: `organLabel`, `COPY_LINE = "drafted with Doppel"`, `withCopyLine`, and the stamp helpers. It kept the lead's Mouth wording.
  - `lib/labels.test.ts` and `components/OrganLabel.tsx`.
  - The draft page copies with `withCopyLine`, and the Copy button states the line.
  - The reveal stamp without a known model reads "the double · machine-made". The room footer says the answers are machine-made.
  - `/api/speak` rejects unknown keys with 400 `field_unexpected`.
  - `wipeAll` returns `roomsFailed`. Settings reports rooms that could not be reached and returns home after 1.5 s when none failed.
  - `lib/privacy.ts` adds `ipHashFor(ip, utcDay)` with a daily salt, plus a test.
  - `lib/store.test.ts`.
  - `import "server-only"` in every `lib/server/*.ts`. It read the Next 16 compiler and found that `next/dist/build/create-compiler-aliases.js` aliases `server-only`, so no package is needed.
- Ticked 1.2, 1.3, 3.1, 3.2, 5.3, 5.4, 6.5. It left 1.4 and 4.1 open with status lines, because only three call sites were in scope and the speak test cannot load `lib/server` under plain Node.
- It ran `next build` against the instruction to keep this Mac cool. The build passed.
- Review (Claude Code): read every diff against a snapshot taken before the run. Server files only gained the `server-only` line, and `http.ts` the salted hash. The one visible change is the Copy button text "Copy · adds drafted with Doppel", which requirement 3.2 asks for; the lead should check it at 390 px. `tsc` is clean, `npm test` passes 68 of 68, and copy-lint is clean on the changed pages. No edits.

## Run 19: organ-mouth-drafting tasks

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "Execute these tasks from .kiro/specs/organ-mouth-drafting/tasks.md, and only these: 4.1 ... 7.2 limited to wrapping res.json() ... 5.1 and 5.2 ... Already done, do not redo ... Do not run next build ..."`

- 1 min 13 s. Results:
  - **4.1:** a pure `fillDrafts()` in the new `lib/drafts.ts`, tested in `lib/drafts.test.ts`. A response padded with fallback drafts now reports `mode: "offline"`, so the caption no longer says the model wrote it.
  - **7.2 (partial):** `readModelJson()` in `lib/server/ai.ts` turns a JSON parse failure into `bad_output`, so a `SyntaxError` quoting the model body cannot reach a log.
  - **5.1:** `speak()` in `lib/client.ts` returns `{ kind: "offline" }` instead of `null`.
  - **5.2:** when the voice box is offline, the draft page reads aloud with the browser's default system voice and shows the voice box caption as a `role="status"` line while it plays.
- Ticked 2.1 (confirmed already done), 4.1, 5.1 and 5.2. Status lines on 6.1 (done inline in the route, with a different error code than the task names) and 7.2.
- Hook-driven change: after the tasks, the `stop-verify` hook reported direct `console` calls. Kiro then created `lib/server/log.ts`, a `log(event, fields)` helper that copies only the allowed fields, and moved the two `ai.ts` calls to it. It left the calls in `handle()` and `/api/speak`, because the hook named only the `ai.ts` lines.
- Review (Claude Code): read the diff against a snapshot. The `norm()` in `lib/drafts.ts` is identical to the one in `ai.ts`, so duplicate detection is unchanged. `tsc` is clean, `npm test` passes 71 of 71, and copy-lint, privacy-grep on `ai.ts` and ui-check are clean. No edits.

Hook totals after run 19, from Kiro's session records: `guard-secrets` 180, `spec-sync` 27, `stop-verify` 7.

## Run: Round 2 design, voiceprint module (2 Dec 2026)

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "Write ONE new file and nothing else: design/round2/voiceprint.js ... a deterministic 'voiceprint' glyph for the texting style of the given message, like a guilloche/spirograph rosette. Derive every parameter from measurable features of the text, the same features Doppel's stylometry uses (see lib/style.ts) ... export voiceprint, profilePrint, similarity ..."`

- Kiro read `lib/style.ts`, wrote a 120-line ES module: ten features scaled to 0..1, mapped to a hypotrochoid (lobes, turns, inner radius, pen offset, wobble), a second rosette for `!`/`?`, no `Math.random` (an FNV hash only nudges phase), plus `profilePrint` and `similarity`. It flagged two leftovers itself (no-op arithmetic in `path()`, and `ill`/`id` in the contraction list also matching real words).
- Its stop hook also surfaced two findings in app code (a capitalised whisper template and direct `console` calls in two routes); Kiro left them because the prompt limited it to one file. Logged for the build.
- Review (Claude Code): used as is in `design/round2/voiceprints.html`; the page layers each rosette into nine engraved rings. The reveal copy was rewritten to match the module's real numbers (Alex 96%, twin 86%).

## Run: fallback-concrete-answers spec tasks (3 Dec 2026)

`kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "Execute every task in .kiro/specs/fallback-concrete-answers/tasks.md in order ... Change only lib/fallback.ts and lib/fallback.test.ts ..."`

- 2 min 38 s. Failing test first (no game question leads with a hedge), then `topicOf()` and `OPEN_TOPICS` ahead of `BANK.open`. 79 of 79 tests at the end of the run. Tasks 1 to 4 ticked.
- Beyond the spec, reported by Kiro: feelings split into laugh, cry and ruined; added the avoiding, mind and recent topics; yes/no openers skipped in front of concrete answers.
- Hook: `ui-check` flagged a missing `html[data-haunt="off"]` rule in CSS outside the task (the toggle was removed in the rebuild). Left alone, as told.
- Review (Claude Code): kept everything. Added `kind: "answer"` so free-form game questions ("fav film ever") are treated as open, plus a test. 80 of 80.
