# Draft: We folded our Kiro specs into a paper ghost

*Written as part of the Kiroween 2026 hackathon. Draft for the team to edit into their own voice before publishing.*

## The problem

Here is a real kind of error message from a council benefits form: `HB-VAL-0113: NINO fails checksum mask`. It is technically correct. It is also useless to the person reading it on a phone at 11pm.

The odd part is that the team who built that form almost certainly wrote down the rule somewhere. With Kiro, they wrote it as an acceptance criterion:

```markdown
3. IF the National Insurance number does not match two letters, six digits and a final letter A to D
   once spaces are removed, THEN THE Form SHALL show the error "HB-VAL-0113: NINO fails checksum mask".
   - Fix: Type it as two letters, six numbers, then A, B, C or D, like QQ 12 34 56 C.
   - Field: #nino
```

The spec knows exactly what to tell the user. The user never sees it.

## What we built

Familiar is a small open-source kit. `familiar build` reads a web app's `.kiro/` folder and writes a manifest; a web component reads that manifest at runtime. The result is a paper ghost in the corner of the app that:

- gives a short tour, one stop per requirement whose task is ticked in `tasks.md`;
- offers a field's rule when you sit on it too long or hit the same error twice;
- rewrites error messages into a joke plus the literal fix from the spec, keeping the original one tap away.

The ghost's personality comes from a steering file, `ghost-voice.md`, which Kiro also reads when you edit error copy. One ghost, Wisp, lives in both demo apps, a rent help form and a candle shop checkout, and each app's own steering decides what it jokes about. The two apps share nothing but the kit.

(Screenshot: the benefits form before and after, with the "original" toggle open.)

## Kiro moments that shaped it

**Spec mode found a bug in our compiler.** We asked Kiro CLI in spec mode to write the shop's payment spec. It wrote the requirements with a Glossary section first, as Kiro does, then ran our `familiar check` and reported "0 tour steps". Our parser stopped reading requirements once it entered a Glossary. Kiro said so, offered two fixes, and declined to edit the kit because it was outside the app. We fixed the parser and added a regression test.

**A hook made "edit the spec, the ghost changes" true.** Each demo app has a v1 hook:

```json
{ "name": "Recompile the ghost when a spec or steering file changes",
  "trigger": "PostFileSave", "matcher": "\\.kiro/(specs|steering)/.*\\.md$",
  "action": { "type": "command", "command": "npm run -s familiar" } }
```

We asked Kiro to improve one Fix line and told it not to run any build. The manifest was rebuilt anyway, by the hook, and the new fix was live.

**Kiro built the second app from its tasks, and QA caught a misunderstanding.** Kiro executed the shop's cart, delivery and payment tasks, with property tests. It also re-implemented the ghost's rewrite inside the shop, so the ghost never saw the coded error. We wrote that up as a Kiro bugfix spec (current, expected and unchanged behaviour) and Kiro fixed it.

(Screenshot: `kiro-log/` transcript and the bugfix.md.)

**Steering changed the copy.** The `error-copy.md` steering file says the fix is literal and joke-free, and the ghost's voice file lists what it must never joke about. Fixes Kiro wrote with these files active came out imperative, with an example and under 26 words.

## The paper

We gave the ghost a physical medium: it is an origami sheet. It folds into an arrow to point at a field, crumples when an error appears and smooths out with the fix. Every motion is a rotation about a crease with a small overshoot. Accessibility came first: proactive hints never take focus, Escape and "Nap" always work, and there are full, calm and off motion tiers.

## What we measured

Every spec'd error in both demos, scored before and after: on the benefits form, 0 % of the original messages said what to do next; 100 % of the ghost's do. Reading ease went from 40 to 87.

## What we learned

Writing the Fix line next to the acceptance criterion improved our error copy before any model touched it. The spec turned out to be the best place to keep help text, because it is the one document a Kiro team keeps up to date.

Repository: https://github.com/thExplorers42/familiar · Try it: https://kiroween-familiar.vercel.app
