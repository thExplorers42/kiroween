# Familiar: demo video script (2:50)

Format: 1920x1080 screen recording, browser at 1280x800 plus phone frames at 390x844. Voice-over optional; every beat has on-screen text so it works muted. No music with lyrics; no copyrighted music.

| Time | Picture | On-screen text | Voice-over (optional) |
|---|---|---|---|
| 0:00 | Benefits form, NINO field already typed wrong. Press Tab. `HB-VAL-0113: NINO fails checksum mask` appears. The paper ghost in the corner crumples into a ball. | "This is a real kind of form." | "Council forms reply to mistakes with validator codes." |
| 0:05 | The ball smooths back into the ghost. The error now reads "That National Insurance number is wearing the wrong coat. **Type it as two letters, six numbers, then A, B, C or D, like QQ 12 34 56 C.**" Tap "original" to show the code. | "Same error. A smile, then the fix. The original is one tap away." | |
| 0:12 | Cut to the landing page hero: the printed `requirements.md` letter-folds into the ghost. | **Your Kiro specs already describe how your app should be used. Familiar folds them into a ghost that teaches it.** | "Familiar reads your Kiro specs and turns them into a guide." |
| 0:22 | Split screen: left `apps/benefits/.kiro/specs/about-you/requirements.md` with the HB-VAL-0113 criterion and its `- Fix:` line highlighted; right the rewritten error. | "The fix comes from the acceptance criterion. The joke comes from the ghost's steering file." | |
| 0:32 | Back on the form: clear storage, reload. The ghost offers a tour. Press "Show me around". It folds down; a paper arrow with its eyes folds up beside "About you". Next, Next: the arrow refolds at each section. Zoom on "from .kiro/specs/about-you · requirement 2". | "The tour is the spec: one stop per requirement with a ticked task." | |
| 0:52 | Idle on the savings field (use `?familiar-idle=5`). The ghost unfolds: "Savings giving you the chills?" with the £16,000 rule and the glossary term "Capital". | "Stuck? It notices, and explains the field's rule and jargon. It never steals focus." | |
| 1:05 | Kiro on screen: open `requirements.md`, change the postcode Fix line, save. Show the hook output "Recompile the ghost when a spec or steering file changes" and `familiar build` printing. Reload the form, trigger the postcode error: the new fix shows. | "A Kiro hook recompiles the ghost on every spec save." | "Edit the spec, and the ghost changes what it says." |
| 1:25 | Phone frame: the candle shop checkout. Use card 4000 0000 0000 0002. "Your card was declined" becomes Wisp's line plus the fix. Then a bad postcode. | "Second app, same skeleton. Same ghost, different jokes, from that app's own ghost-voice.md." | |
| 1:45 | Show `apps/shop/.kiro/specs/` and the Kiro CLI transcript in `kiro-log/` scrolling: spec mode writing payment requirements, then "Execute all tasks". | "Kiro wrote the shop's specs in spec mode and built it from tasks.md." | |
| 2:00 | Landing page "Hand me your worst error": paste `Error 0x80070057: The parameter is incorrect.` Show the live rewrite and "Live rewrite from the LLM". | "Unknown errors get a live rewrite, rate limited, with an offline fallback." | |
| 2:12 | Accessibility: keyboard only, Alt+Shift+G opens the menu, Motion full/calm/off, Nap, Escape. Show the screen reader text for a rewritten error (VoiceOver rotor or the accessibility tree). | "Keyboard and screen reader friendly. Reduced motion respected. Easy to silence." | |
| 2:25 | The numbers section of the landing page: 0 % → 100 % "say what to do next", reading ease 38 → 87. | "Every spec'd error, scored before and after." | |
| 2:35 | Kiro power: `power/familiar` folder, `plugin.json`, the MCP tool list, a Kiro chat calling `familiar_explain`. Then the three-line install. | "Ships as a Kiro power with an MCP server. Three lines to add it to your app." | |
| 2:45 | End card: the paper ghost waving, URLs. | "Familiar · github.com/thExplorers42/familiar · kiroween-familiar.vercel.app" | |

## Capture notes

- Start logged out of nothing: the apps need no login. Clear localStorage before the tour beats.
- Record the hero fold at full motion; it lasts about 4 s.
- For the Kiro beat, use the Kiro IDE or `kiro-cli` with the hooks in `apps/benefits/.kiro/hooks/familiar.json`.
- Keep each hold to 2-3 s; the whole video stays under 3 minutes.
