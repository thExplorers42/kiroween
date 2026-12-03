# Morsel eats what you log, and your photos when you don't

_We wrote this post as part of the Kiroween 2026 hackathon, for the Bonus Blog prize. Feed It is our hackathon project._

## The problem

Food tracking rarely fails because the maths is hard. It fails because people stop logging honestly. The messy dinner never goes in. The portion gets shaved. A spreadsheet does not notice.

We wanted a log that notices. An app that scolds you is dangerous in a calorie tracker, because calorie trackers can feed restriction. An app that rewards a small number teaches some people to eat less, or to log less.

So we kept two things apart. Feed It cares whether you showed it your food. It does not care how much food there was.

Morsel is a felt-puppet creature that eats exactly what you log. Photograph a plate and never log it, or type calories far below what the vision model saw, and Morsel gets hungry. It goes into your photo gallery, which the app calls the Larder, and nibbles the thumbnails. Log the meal honestly and it spits them back out.

We think that is a fair consequence. Morsel takes the thing you held back, which is a photo of your food. It gives the photo back as soon as you log it. Nothing is deleted. A day of small, honest meals keeps Morsel calm and fed.

## How it works

1. Snap a meal, or pick one of six sample plates.
2. A Vercel function sends one downscaled copy of the photo to `gpt-5-mini` on Azure AI Foundry. The model returns each item with a portion, kcal, macros, a confidence score and a bounding box.
3. You edit anything. Portion chips from ×0.5 to ×2 resize an item. The app remembers your corrections for next time.
4. Tap Feed Morsel. The app cuts each item out of your photo by its bounding box, and the pieces fly into Morsel's mouth.

Hunger comes from a pure function in `src/lib/hunger.ts`. Two things count, and only from the last 36 hours. The first is a photo with no meal after a 45-minute grace period. The second is a meal whose typed kcal is below 60% of what the model saw. Morsel's looks come from the balance of food groups, fibre and protein in `src/lib/balance.ts`. Calories are not an input. Photos stay on the phone in IndexedDB.

## The build, and where Kiro fit

Two agents built Feed It, and we want to be exact about the split. Claude Code wrote most of the app. That includes Morsel, the eat animation, the bite masks and the first drafts of the `.kiro/` folder: eight steering files, five feature specs, the hooks and a custom agent.

Kiro CLI 3.8.1 then ran ten logged sessions on 2 December 2026: seven between 06:33 and 07:05 UTC, and three more between 07:53 and 08:01 after a judge review. Each one was a single non-interactive prompt run with `kiro-cli chat --no-interactive --trust-all-tools`. Each log in `docs/kiro-logs/` holds the prompt, the tool calls, Kiro's summary and the exit code. All ten runs exited 0.

These are four moments from those logs.

### 1. A steering rule turned a feature into a bug report

Run 01 used our `morsel-keeper` custom agent. It can write only to `src/lib/**` and `src/copy.ts`, and it loads the safety steering as resources. We asked it to write fast-check property tests from the spec design docs, and to report rule conflicts instead of fixing them.

The rule that mattered was number 10 in `.kiro/steering/safety.md`:

> Only kcal typed below 60% of `seenKcal` makes Morsel curious, and the Review hint offers the original estimate back ("Use Morsel's estimate") without accusation.

With that rule loaded, Kiro looked at our remembered-corrections feature and flagged it:

> **Corrections can shave a meal (safety rule 10 and spec R1).** `applyCorrections` copies the stored kcal with no 60% honest-band guard.

Here is the bug in plain terms. A remembered low number could push a fresh meal under the 60% line. Morsel would get hungry without the user editing anything, and the app would quietly teach people to shave portions. Kiro did not change the code. It wrote the case as a test expected to fail: "I encoded this as `it.fails('R1…')`."

### 2. A bugfix spec whose tests failed first

Run 03 ran in spec mode. Kiro wrote `.kiro/specs/corrections-honesty-guard/` as `bugfix.md`, `design.md` and `tasks.md`, and used its built-in `bugfix-workflow` sub-agent three times. It changed no code. The spec cites the safety rules by number and states the expected behaviour as a checkable rule:

```
2.1 WHEN a remembered correction exists for an item, the model's current
kcal is greater than 0, and the stored kcal is below 60% of the model's
current kcal THEN the system SHALL apply only `name` and `group` from the
correction, ... and SHALL set `remembered: 'name-only'`.
```

Run 04 executed the tasks. Kiro wrote exploration tests first, and they failed on the unfixed code. It recorded the counterexamples in `tasks.md`:

> **Result (run before any fix):** 8 new tests failed as intended. C1: applied kcal 220 with `remembered: true` for model 380 (hunger link: 220 < 228).

Next came preservation tests, which passed on the old code. Then Kiro made the fix, and the suite finished at 84 passing tests. The same spec fixed two smaller bugs its tests had found. A negative protein value could lower a trait, and fat counted toward variety.

### 3. An honest "I didn't check"

Run 02 was a plain vibe-mode task that ran alongside run 01. Kiro built the History screen in 31 seconds. Its summary said what it had not checked:

> I haven't run it in a browser, so the layout at 390px is unchecked. I also didn't read the steering files in full, so the tone, design and safety wording is unchecked beyond the rules in your request.

The spec-driven bugfix took about six minutes across runs 03 and 04, and left a record of the counterexamples. The vibe run was faster, and it told us where to look next.

### 4. A hook that kept a spec in step

Claude Code wrote seven hook files with eight hooks, and Kiro fixed five of those files in run 07. The committed hook log is short:

```
2026-12-02T06:48:18.386Z SessionStart  -> PASS Tests  84 passed (84)
2026-12-02T06:52:38.875Z SessionStart  -> PASS Tests  89 passed (89)
```

These two lines come from the session-start hook at the start of runs 06 and 07. It tells Kiro whether it starts on a green test suite.

The more useful hook was `spec-tasks-sync`. When a spec's `requirements.md` is saved, it asks the agent to make `tasks.md` cover every acceptance criterion. In run 07 Kiro rewrote the hunger spec's requirements, the hook fired, and Kiro acted on it. Our prompt did not ask for this:

> I'll add the requirement references that task 1 and task 2 don't cover yet, which is what the hook asked for.

### Moment 5: Kiro found a hole in its own spec

Late in the build, a review pass with fresh eyes found two safety gaps. The care note only counted days with logs, so someone who simply stopped logging, which is a classic warning sign, never saw it. And a brand-new user met a "peckish" Morsel before logging anything, which reads like a creature nudging you to eat.

We gave both to Kiro as a feature. In spec mode it wrote `care-net-gaps`: six EARS requirements and ten properties, with tasks that put the tests first. Running as the `morsel-keeper` agent, it wrote the tests, watched 23 of them fail on the old code, and fixed `care.ts` and `hunger.ts`. Then it flagged a problem in the spec it had just written:

> Take a user whose only log is 8 days ago. A new meal yesterday switches the net on and gives up to 4 low days.

So someone coming back after a holiday would have been greeted with a care note about the holiday. We agreed with Kiro, and in the next run it changed the rule, wrote the failing example first, and updated the safety steering and the agent's own prompt to match.

### Moment 6: "too cute, and no reason to come back"

The day before the deadline, the owner used the live app and said it had no Halloween in it, was far too cute, and gave nobody a reason to open it twice. We kept the logging flow and changed four things: a candlelit cellar look, a new creature (a stitched felt puppet with a pumpkin stem, whose eyes glow when it's hungry), a "lights out" home screen when a plate goes unfed, and a nightly ritual borrowed from Gremlins and the hungry-ghost offerings: at midnight Morsel puts your day in a jar, sealed with wax if every plate was fed, and the next morning it shows you the jar and what it craves tonight.

The return loop is the risky part, because "come back every day" is exactly how a diet app turns into a streak machine. So the logic went to Kiro as a spec first. Spec mode wrote `midnight-feast` with properties like "eating on a day never changes that day's craving" and "releasing a photo never unseals a jar", and the `morsel-keeper` agent wrote `feast.ts` test-first (59 tests). Then Kiro pushed back on us: its task list marked the lights-out state and the midnight countdown as outside the approved requirements, and spelled out the limits they'd need (dim only the background and the lamp, never the text; a neutral pill about the day, never about a plate). We built both inside those limits.

## What went wrong, and what Kiro didn't do

- Our `copy-guard` hook blocks writes that mention streaks, "burn it off" or praise for eating under target. It never blocked a Kiro write during a logged run. An older version of the log had one block line, but no Kiro session covers that time, so we don't count it.
- In runs 04 and 06, Kiro edited `src/lib/` files with shell commands. Write-triggered hooks don't see shell edits, so the after-write test hook never ran on those changes. Kiro ran the tests itself.
- Four hooks have no recorded firing.
- No logged run called an MCP tool, though we configured two MCP servers.
- We used only Kiro CLI, not the Kiro IDE, Web or Crew.
- Kiro's spec mode generated one spec, the bugfix spec. Claude Code wrote the five feature specs, and they drifted. In run 07 Kiro found that the demo-mode spec described a `?demo=1` flag, a separate store and a Capture screen that never existed. Kiro rewrote all six specs to match the code.
- The bugfix had a loose end, and Kiro's run 04 summary pointed at it: "The name-only path actually applies your remembered portion, so that wording is slightly loose." Claude Code then amended criterion 2.1 so the portion also stays the model's. A note at the bottom of `bugfix.md` records that edit.

## Designing for people with a history of disordered eating

We wrote these rules into `.kiro/steering/safety.md` before writing the code, and several of them are now tests.

- **Hunger never comes from low intake.** A test proves that a day with zero logged kcal and no photos gives hunger 0.
- **Peckish is cosmetic.** Morsel can look peckish after a long gap between meals. In run 06 Kiro added property tests that a peckish or sleepy Morsel always has hunger level 0 and takes no bites.
- **No praise for eating less.** There are no streaks and no red "over" states. The daily target is labelled "Daily fuel" and drawn as a fill bar capped at 100%. The tone steering bans lines like "Great job staying under!" and suggests "Still room in the larder." instead.
- **Hide numbers.** One setting hides kcal and macro values on Today, Review and History. Morsel describes the day in words, from "Empty belly" to "Feasted".
- **A care check-in.** If 3 of the last 4 logged days total under 1000 kcal, Morsel shows a gentle note with links to Beat, NEDA and findahelpline.com. Dismissing it hides it for a week. In run 06 Kiro moved the links into one `CARE_LINKS` constant in `src/lib/care.ts` and added a test for them.
- **Appearance is balance, not body.** Morsel's size and shape never change.

## What we learned

- Write rules as numbered statements with thresholds, such as "below 60% of `seenKcal`". Kiro cited them by number and turned them into property tests.
- Ask the agent to report conflicts instead of fixing them. Run 01 found six, and most of them became the bugfix spec and the fixes in run 06.
- Property tests caught a safety bug we would not have found by clicking around the app.
- Specs drift from code. A reconciliation run like run 07 is worth scheduling.

## Screenshots to include

- `![Onboarding screen explaining Morsel's rules](screenshot-onboarding.png)` Caption: Onboarding says up front that Morsel cares about honest logs, not small numbers.
- `![Morsel eating a dal plate](screenshot-eat.png)` Caption: Each item is cut from the photo by its bounding box and flies into Morsel's mouth.
- `![The Larder with bitten thumbnails](screenshot-larder.png)` Caption: An unlogged photo makes Morsel hungry, and it nibbles the other thumbnails until you log it.
- `![Item editor with portion chips and a Name remembered chip](screenshot-editor.png)` Caption: Portion chips are honest declarations. Only typed numbers far below the estimate make Morsel curious.
- `![History screen with the 7-day strip](screenshot-history.png)` Caption: History, built by Kiro in vibe mode. Neutral columns, no red and no "over" state.
- `![The corrections-honesty-guard bugfix spec](screenshot-kiro-spec.png)` Caption: The bugfix spec Kiro wrote in spec mode, with the counterexamples its tests found.
- `![Hook events log and a Kiro run log](screenshot-hook-log.png)` Caption: The session-start hook recorded a green baseline at the start of runs 06 and 07.

## Links

- Live app: https://kiroween-feed-it.vercel.app
- Source: https://github.com/thExplorers42/feed-it
- What Kiro did and didn't do: `KIRO.md` in the repo
- Kiro run logs: `docs/kiro-logs/` in the repo
