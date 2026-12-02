# Familiar: product brief

## One-sentence pitch

Your Kiro specs already describe how your app should be used. Familiar turns them into a ghost that teaches it.

## Audience

1. **Small teams building with Kiro** who ship forms and checkouts but have no UX writer and no budget for a product-tour SaaS. Civic-tech teams, indie shops, internal-tool builders.
2. **Their users**: the person filling in a housing benefit claim at 11pm, or buying a candle on a phone, who hits `HB-VAL-0113: NINO fails checksum mask` and gives up.

## Problem

- Product tours cost money (seat-priced SaaS) and drift away from the product the week after launch, because someone has to rewrite them by hand.
- Error messages get written by whoever wrote the validator. They name the rule, not the fix.
- Meanwhile the team already wrote down, precisely, how every screen should behave: the acceptance criteria in `.kiro/specs/*/requirements.md`. That knowledge never reaches the user.

## What Familiar does

`familiar build` reads a host app's `.kiro/` folder and compiles it into `familiar.manifest.json`:

| Kiro source | Becomes |
|---|---|
| `### Requirement N` + `<!-- familiar: anchor="#id" -->` | a tour step pinned to that part of the page |
| User story "so that ..." | the "why it matters" line |
| `WHEN x, THE system SHALL show the y section` | "this part only appears if x" |
| `IF x, THEN THE system SHALL show "ERR..."` + `- Fix:` | an error the ghost recognises, with the author's fix |
| `tasks.md` checkboxes + `_Requirements: 2.1_` | only shipped requirements get toured |
| `steering/ghost-voice.md` | the ghost's name, voice, banned jokes, fallback quips |
| `steering/*.md` `## Glossary` | jargon decoder |

A drop-in web component (`<familiar-ghost>`, one script tag, no framework, about 19 KB gzipped) reads the manifest and:

- offers a short tour on first visit, spotlighting each section the spec names;
- notices when you are stuck (idle on an empty field, the same error twice) and floats over with the rule for that field;
- rewrites every error into a funny line plus a plain fix, with the original one tap away.

Known errors are rewritten at build time (LLM, cached in git, so the demo is instant and deterministic). Unknown runtime errors go to a tiny serverless endpoint with rate limiting, a hard cap and an offline fallback.

A Kiro agent hook in each app reruns `familiar build` whenever a spec or steering file is saved. Edit an acceptance criterion, and the ghost says the new rule.

## Art direction: the medium is the costume

The ghost is a sheet of paper: an origami bedsheet ghost. It guides by folding itself into what you need. On a tour it folds down and a paper arrow with its eyes folds up beside the field. On an error it crumples into a ball, then smooths itself out with the fix. Its speech balloon is a cream card that unfolds from a crease. The medium explains the product: Familiar literally folds a spec page into a guide, and the landing page opens with a printed `requirements.md` letter-folding itself into the ghost.

Paper laws (from the papercraft skill): flat facets, matte, a thin cut edge, coloured shadows on the host page, motion only by rotating about creases with a small overshoot. The kit stays light (SVG plus CSS 3D, no three.js) because it drops into any app. Host apps stay plain and real so the paper ghost is the only crafted object on the page. Look target: `design/look-target.png`.

## Core loop

Write or edit a spec in Kiro → hook compiles the manifest → the ghost in the app tours, hints and rewrites from it → the user finishes the form.

## The 3-minute demo story

1. (0:00) A council housing benefit form. Cryptic error: `HB-VAL-0113: NINO fails checksum mask`. The paper ghost in the corner crumples, smooths out, and the error now reads "That National Insurance number is wearing the wrong coat. Type it as two letters, six numbers, then A, B, C or D." The user fixes it and the ghost hops.
2. (0:15) Title card: "Your Kiro specs already describe how your app should be used. Familiar turns them into a ghost that teaches it."
3. (0:25) Tour: the ghost folds into a paper arrow at each section; each balloon cites `from .kiro/specs/about-you · requirement 2`.
4. (0:55) Stuck detection: idle on an empty field, the ghost unfolds with that field's rule and the jargon from steering.
5. (1:15) Split screen in Kiro: edit an EARS line in `requirements.md`, the hook runs `familiar build`, reload, the ghost says the new rule.
6. (1:45) Second app built from the same kit: an indie candle shop checkout. Card declined, bad postcode. Same ghost engine, different voice from that app's `ghost-voice.md`.
7. (2:20) Accessibility: keyboard only, screen reader announcement, "original" toggle, "Nap" button, reduced motion.
8. (2:40) Numbers: error-copy audit before vs after, and the 3-line install.

## What judges remember

The spec is the tour. Change one line of `requirements.md` and the ghost changes what it says. The spooky part is the feature: the ghost is the help system.

## Skeleton Crew fit

- `kit/`: the skeleton. Web component + compiler CLI + serverless handler + Kiro power and MCP server.
- `apps/benefits/`: Rentwise, help with rent and council tax (a long, jargon-heavy public form).
- `apps/shop/`: Wick & Co., a candle shop checkout.

Each app has its own `.kiro/` that its ghost reads. The two apps share no code except the kit.
