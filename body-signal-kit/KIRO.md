# How we used Kiro: body-signal kit

Kiro (the Kiro CLI, 3.8.x, `kiro-cli chat`) built real parts of this repo, and the `.kiro/` folder at the repo root shaped everything else that was written here: five specs, twelve steering files across three levels, thirteen agent hooks in nine files, two custom agents, a project MCP server and a power. Every Kiro run we cite has its transcript in [`kiro-log/`](kiro-log/).

## Which Kiro: IDE, CLI, Web or Crew?

We used the **Kiro CLI** throughout, non-interactively (`kiro-cli chat --no-interactive --trust-all-tools`), so every run could be scripted, logged to `kiro-log/` and re-read later. The CLI loads the same `.kiro/` folder the IDE does, so the steering, hooks and agents apply in both. We did not use Kiro Web or Kiro Crew. The trade-off we noticed: the CLI is easy to drive from scripts and leaves a clean transcript, but you lose the IDE's live diff review, so we reviewed every run's output ourselves afterwards (several logs end with that review and what it changed).

## Spec-driven development

Specs live in [`.kiro/specs/`](.kiro/specs/): `signal-engine`, `demo-modes`, `second-heartbeat`, `night-watch` and `clap-counter`. Each has `requirements.md` (user stories with numbered EARS criteria: `WHEN ... THE SYSTEM SHALL ...`), `design.md` (architecture, data flow, error handling, test strategy) and `tasks.md` (checkbox tasks that cite requirement numbers).

- **The clap counter was built by Kiro from its spec, end to end.** [`kiro-log/01-clap-counter-spec.log`](kiro-log/01-clap-counter-spec.log) is `kiro-cli chat --mode spec`: Kiro read the engine's public entry point and the steering, asked whether this was a feature or a bugfix, and wrote the three spec files. [`02-clap-counter-execute.log`](kiro-log/02-clap-counter-execute.log) executes the plan: Kiro built a dependency graph of tasks in waves ([`tasks.md`](.kiro/specs/clap-counter/tasks.md), with run history in `tasks.meta.json`) and wrote [`examples/clap-counter/`](examples/clap-counter/): a 39-line `main.ts` on `defineApp`, a seeded clap source and 27 tests. It then reported a weakness we had not asked about: sweeping a single clap across all 800 start positions within a 100 ms hop, 34 positions counted 0. That is the kind of finding a vibe-coded version would not have surfaced.
- **Specs as a truthful ledger.** The engine and demo-mode task lists were reconciled with the code, so a task is ticked only when its code and tests exist; partly done tasks say exactly what is still open (for example "check torch by hand on Android Chrome"). The `spec-sync` hook (below) keeps `design.md` and `tasks.md` in step when requirements change.
- **Compared with vibe coding.** For the DSP the spec was worth it: numbered acceptance criteria turned straight into fixture tests with known answers ("within 3 bpm after 30 s at 52, 72, 96 and 130 bpm"). For the app UI, which went through two rounds of design exploration and an owner review, we moved faster with tight, file-scoped prompts plus design-system steering than with full specs. The `second-heartbeat` and `night-watch` specs describe the first version of each app; their unticked tasks reflect that the apps were rebuilt after the design review rather than built task by task.

## Vibe coding: how we structured conversations

Each Kiro CLI prompt named the exact files to create, the files it must not touch (another developer was editing `main.tsx` and `styles.css` in parallel), the steering to follow, the inputs that already exist, and the tests that prove it works. Kiro was strongest on self-contained, testable modules. The most impressive generations:

- [`apps/night-watch/design/round2/data/build-night.ts`](kiro-log/05-night-watch-round2-night-data.log): runs the real `NightSynth` and `NightDetector` over a scripted 7 h 12 m night and writes the waveform, a whole-night spectrogram, the 44 s clip, hourly bins and a 7-night history. This is the "recorded night" judges see.
- [`apps/night-watch/design/round2/night-draw.js`](kiro-log/07-night-watch-round2-draw-kit.log): the drawing kit (binned waveforms, spectrograms, hour ticks, dimension lines, seeded hand-drawn pen marks). Kiro wrote its own headless check page and ran it to SELF-CHECK PASS.
- [`apps/second-heartbeat/src/guide.ts`](kiro-log/09-second-heartbeat-light-guidance.log): the fingertip guidance state machine the user reads live ("Too much light", "Cover the camera"), with hysteresis so the words don't flicker.
- [`apps/night-watch/src/summary/doctor.ts`](kiro-log/09-night-watch-doctor-summary.log): the model behind the printable doctor summary, with 9 tests that load the real sample night.

## Agent hooks

All hooks use the current v1 format (`.kiro/hooks/<id>.json`). Command hooks exit 1 with the failing lines so Kiro gets them as an error and fixes them before moving on.

| Hook | Trigger | What it does |
|---|---|---|
| [`dsp-tests.json`](.kiro/hooks/dsp-tests.json) | PostFileSave on engine DSP, audio and demo code; PostFileCreate (agent) | Runs the engine's fixture tests on every DSP save; on failure the last 80 lines go back to Kiro with "do not loosen a tolerance unless the spec says so". A new engine module prompts Kiro to add a fixture test with a known answer. |
| [`privacy-guard.json`](.kiro/hooks/privacy-guard.json) | PostFileSave on any source | Blocks `fetch`, `XMLHttpRequest`, `sendBeacon`, WebSocket, remote imports and remote `src`/`href`. "Nothing leaves the phone" stays true because no change can add network code silently. |
| [`health-copy.json`](.kiro/hooks/health-copy.json) | PostFileSave on UI, copy and docs | A deterministic grep for diagnosis, fear and reassurance wording, plus an agent hook that reviews tone. |
| [`spec-sync.json`](.kiro/hooks/spec-sync.json) | PostFileSave on `requirements.md` | Agent hook: renumbered or new criteria are carried into `tasks.md` and `design.md`. |
| [`task-verify.json`](.kiro/hooks/task-verify.json) | PostTaskExec | Typechecks everything and runs the tests after each spec task, so a task is never ticked on red. |
| [`apps/second-heartbeat/.kiro/hooks/coach-tests.json`](apps/second-heartbeat/.kiro/hooks/coach-tests.json) | PostFileSave on the session coach | Runs the demo-heart fixture (before 74, after 66, the phantom steps down) and a pulse-claims check. |
| [`apps/second-heartbeat/.kiro/hooks/design-guard.json`](apps/second-heartbeat/.kiro/hooks/design-guard.json) | PostFileSave on UI | Blocks CDN fonts, retired fonts, glow on ink, `transition: all`, raw hex colours and a stylesheet without a reduced-motion block. |
| [`apps/night-watch/.kiro/hooks/ui-laws.json`](apps/night-watch/.kiro/hooks/ui-laws.json) | PostFileSave on UI | Runs [`scripts/ui-check.mjs`](apps/night-watch/scripts/ui-check.mjs): no `transition: all`, animation only under `prefers-reduced-motion: no-preference`, no pixel fonts, no disclaimer or demo wording, no "apnea" event names. |
| [`apps/night-watch/.kiro/hooks/health-copy.json`](apps/night-watch/.kiro/hooks/health-copy.json) | PostFileSave on UI and copy | Night Watch's own wording check. |

What they caught is in [`kiro-log/hooks-caught.md`](kiro-log/hooks-caught.md): for example, the Night Watch copy check flagged a doc comment in `copy.ts` quoting a forbidden phrase, and a negative test of the design guard failed with all four expected messages.

## Steering

Steering sits at three levels, and uses three inclusion modes on purpose:

- **Kit-wide** ([`.kiro/steering/`](.kiro/steering/)): `product.md`, `tech.md`, `structure.md` (`inclusion: always`); `signal-processing.md` (`fileMatch` on `engine/src/**`, `engine/test/**`, `examples/**`: seconds and Hz everywhere, causal streaming filters, seeded `mulberry32` for all synthetic data, a known-answer test for every export); `health-copy.md` (`fileMatch` on UI, copy and all Markdown); `found-footage-ui.md` (`fileMatch` on Night Watch); `privacy-audit.md` (`inclusion: manual`, run as `#privacy-audit` / `/privacy-audit`).
- **Per app** (`apps/*/.kiro/steering/`): `product.md` (always) and `design-system.md` (`fileMatch` on that app's UI files). Second Heartbeat's pulls the kit rules in live with `#[[file:../../.kiro/steering/health-copy.md]]`.
- **Engine** ([`engine/.kiro/steering/engine.md`](engine/.kiro/steering/engine.md)).

What made the biggest difference was **`fileMatch` design-system steering per app**. When the owner picked the final directions, rewriting `apps/night-watch/.kiro/steering/design-system.md` (calm night chrome, the infrared look only inside clip playback, chart paper for the doctor) changed what Kiro produced for the doctor summary without restating any of it in the prompt. The wording table in `health-copy.md` (always "possible breathing pause", never a condition name) is why Kiro's copy never names a condition. When the owner ruled "no disclaimers anywhere", that rule went into steering (`health-copy.md`, both apps' `product.md`) and into the `ui-laws` hook, so it holds for every later run.

## MCP

[`.kiro/settings/mcp.json`](.kiro/settings/mcp.json) adds the Playwright MCP server at phone size (`--viewport-size 390x844`, `--isolated`, `--caps pdf`), with read-only browser tools auto-approved. It lets Kiro drive the deployed apps like a first-time user, read console errors and network requests (any request to another origin is a privacy failure), and save the doctor summary as a PDF to check it fits one page. Doing that by hand on every change would not happen; with MCP it is one agent run.

## Custom agents

- [`.kiro/agents/signal-engineer.json`](.kiro/agents/signal-engineer.json): implements engine and demo-mode spec tasks. It may write only engine, example and test code, loads the signal-processing steering and the relevant spec, and runs the fixture tests after every change. Run with `kiro-cli chat --agent signal-engineer`.
- [`.kiro/agents/demo-walker.json`](.kiro/agents/demo-walker.json): read-only QA. Uses the Playwright MCP server to walk both apps' no-hardware paths at phone and desktop size and reports a table of screens, problems and screenshots. File writes are denied by its permission rules.

## Kiro powers

[`power/`](power/) packages the kit as a Kiro power in the Agent Plugins format: [`plugin.json`](power/plugin.json), [`dev.kiro/INSTRUCTIONS.md`](power/dev.kiro/INSTRUCTIONS.md), steering for DSP conventions and health wording, and two skills: [`new-sensor-app`](power/skills/new-sensor-app/SKILL.md) (walks through a new `defineApp` app, with the clap counter as the model) and [`dsp-fixture-test`](power/skills/dsp-fixture-test/SKILL.md) (how to add a DSP primitive with a known-answer test). It is how someone else would build a third sensor app on the engine with Kiro. We did not use third-party powers. Early on we decided against a power ([`.kiro/DOCS_NOTES.md`](.kiro/DOCS_NOTES.md) records why); once the clap counter showed the engine was reusable, packaging it as one made sense.

We read the Kiro docs before writing any `.kiro/` file; the pages and the format details we took from each are in [`.kiro/DOCS_NOTES.md`](.kiro/DOCS_NOTES.md).

## Where Kiro was not the hero

Honest notes, because the logs show them anyway:

- A Kiro run building the night-data script was cut off while it worked out why the detector missed the 03:12 pause; we finished it (details below).
- Kiro's draw kit had one bug that our review found (recorded at the end of [`07`](kiro-log/07-night-watch-round2-draw-kit.log)).
- The worst bug of the build, a microphone worklet that delivered only the first 0.1 s of a live recording, was found in our end-to-end pass, not by Kiro or a hook (details below). The fix was verified with a 15 s fake-microphone recording that now arrives in full.

---

# Build log

Earlier runs: [`03`](kiro-log/03-night-watch-sleep-lab-report.log) built a printable sleep-lab report and the hourly binning in `apps/night-watch/src/report/hourly.ts` (still used by the doctor summary's snoring-by-hour chart), and [`04`](kiro-log/04-second-heartbeat-torn-strip.log) built a torn-strip session report for an earlier Second Heartbeat design that the owner later replaced.

## Round 2 design work (Second Heartbeat)
- `kiro-log/06-second-heartbeat-round2-heart-trace.log`: Kiro CLI built `apps/second-heartbeat/design/round2/lib/heart-trace.js` and its node test: a heart outline whose edge is the live pulse trace (arc-length outline, smoothed normals, pen lifts on null samples). Used by R2-A Heartlines.
- `kiro-log/08-second-heartbeat-round2-paper-ridge.log`: Kiro CLI built `apps/second-heartbeat/design/round2/lib/paper-ridge.js` and `paper-ridge.test.mjs` (8 tests): cut-paper hill layers whose ridge is the pulse trace (decimated, zero-phase smoothed), stacked flat shadows with no blur or gradients, a seeded paper-grain tile, and `yAt` so characters can stand on the hill. Used by R2-B Paper hills. Claude Code then wrote the page around it and checked renders at 390 and 1440.

## Round 2 design work (Night Watch)
- `kiro-log/05-night-watch-round2-night-data.log`: Kiro CLI wrote `apps/night-watch/design/round2/data/build-night.ts`. The script runs the real `NightSynth` and `NightDetector` over a scripted 7 h 12 m night and writes `night-data.js`, `night.json` and `clip-0312.wav`: the waveform, a 30 s whole-night spectrogram, the 44 s clip, hourly bins and a 7-night history. The Kiro run was cut off while it was working out why the detector missed the 03:12 pause. Claude Code finished it: the snoring before the pause ended in the middle of an inhale, so the detector heard a short "sound" that reset the breathing rhythm. The fix moves the 40 s quiet stretch at 02:04 1 s earlier (`NW_SHIFT=-1`). That changes the script and leaves the detector untouched, as the spec asked. The detector now finds the 27.4 s pause at 03:12:01, plus pauses at 01:04:10 (18 s) and 03:23:20 (20.4 s). It still misses a scripted 14 s pause at 05:02 because the detector is conservative, and the mockups show that honestly.
- `kiro-log/07-night-watch-round2-draw-kit.log`: Kiro CLI built `apps/night-watch/design/round2/night-draw.js`, the shared drawing kit that all three Round 2 mockups use: binned waveform paths, a nearest-neighbour spectrogram with IR, ink, graphite and amber palettes, a level trace, snoring stretches, density, hour ticks, dimension lines and seeded hand-drawn pen marks. It also built `draw-check.html` and verified it headless itself, ending with SELF-CHECK PASS. Claude Code's review found one bug, recorded at the end of that log.

## Build (3 Dec): Second Heartbeat
- `kiro-log/09-second-heartbeat-light-guidance.log`: Kiro CLI (`kiro-cli chat --no-interactive`) extended the fingertip guidance state machine in `apps/second-heartbeat/src/guide.ts`. It added a separate "Too much light" step for frames that are very bright and mostly white (room light leaking past the finger, or a lamp in view), placed before the "Cover the camera" rule. It also wrote 5 tests in `src/guide.test.ts`: classification, copy, and the hold-time hysteresis before the words change. The suite went from 48 to 53 tests, and typecheck stayed clean. This is the instruction a user sees live when a reading is poor.
- The same state machine (written with Kiro earlier, along with `src/log.ts`, the session log that drives the week strip and the "the other heart is waiting at N bpm" return hook) runs the rebuilt app. The rebuild uses the Round 1 "Two hearts" look and the Round 2 "Moon log" ritual around the 3 Dec chart-recorder photo with live pen ink.

## Build (3 Dec): Night Watch
- `kiro-log/09-night-watch-doctor-summary.log`: Kiro CLI built the data model behind the printable doctor summary, `apps/night-watch/src/summary/doctor.ts`, and its 9 vitest tests (`doctor.test.ts`), from a spec in the prompt: key facts, the pause table cut at 20 rows, per-hour bins, the busiest hour, missed (screen-off) time, and the 2 to 4 plain sentences a doctor reads first. It also loads the real sample night under vitest (mocking the mp3 import) and checks 3 pauses with the longest 27 s at 03:12:01. Claude Code's review changed one phrase: the spec asked for "loudest stretch" but the code measures the longest snoring run, so it now says "longest run". The summary screen (`src/screens/summary.tsx`) renders this model on chart paper with the pen marks from the Round 2 draw kit.
- Steering changed the output: `apps/night-watch/.kiro/steering/design-system.md` was rewritten for the owner's picks (calm night chrome, infrared look only inside clip playback, chart paper for the doctor, no disclaimers), and `product.md` records the owner's no-disclaimer override of the kit health-copy rules. The `ui-laws.json` hook (`scripts/ui-check.mjs`) now also fails a save on pixel fonts and on disclaimer or demo wording in user-facing source.
- Found during the end-to-end pass, not by Kiro: the engine's microphone AudioWorklet sized each new block from the buffer it had just transferred (a detached buffer has length 0), so a live recording only ever delivered its first 0.1 s. Fixed in `engine/src/capture/mic.ts` (engine tests pass); a 15 s fake-microphone recording now arrives in full.

## Ship pass (3 Dec): keeping `.kiro/` true to the shipped apps
- Before shipping we ran every command hook by hand against the final code. Three had drifted from the rebuilt apps and were fixed: the privacy guard flagged the About page's plain "Source code" link (it now checks remote `src=` and `<link href>` only, which are what would load or send something); Second Heartbeat's coach-tests hook also picked up node:test scratch files under `design/` (now `vitest run src`); and its design guard still demanded the retired night-paper tokens (it now checks the Two hearts fonts and the pen tokens).
- `apps/second-heartbeat/.kiro/steering/design-system.md` was rewritten for the shipped Two hearts UI, so the next Kiro run on that app is steered toward what is live rather than the retired enamel recorder.
- The owner's "no disclaimers" rule went into the kit-wide steering (`health-copy.md`, `product.md`), the power's `health-claims.md` and the engine manual, replacing the old required-disclaimer text.
- The kit's own `health-copy` hook checked this file and the README, and caught one phrase in an early draft of this file; it was reworded.
