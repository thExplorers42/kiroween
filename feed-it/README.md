# Feed It

**It eats exactly what you log. Lie to it, and it gets hungry.**

Feed It is a photo food tracker with a pet that lives in your phone. Snap a meal, check the list a vision model gives you, and feed it to **Morsel**. Morsel eats exactly what you logged: the actual items, cut from your photo, fly into its mouth. Photograph a plate and never log it, or shave the portion to nothing, and Morsel gets hungry. It wanders into your photo gallery and starts nibbling the thumbnails. Log the missing meal honestly and it spits them back out.

**Live:** https://kiroween-feed-it.vercel.app · **Source:** https://github.com/thExplorers42/feed-it · Kiroween 2026, Costume Contest

<p>
  <img src="docs/screens/today.png" width="240" alt="Morsel hungry, with the plate it noticed" />
  <img src="docs/screens/review.png" width="240" alt="Editable item list with confidence and portions" />
  <img src="docs/screens/larder.png" width="240" alt="The photo gallery, with bite marks" />
</p>

## Who it's for, and why

People who tried food tracking and quietly stopped. Tracking rarely fails because the maths is hard; it fails because people stop logging honestly, or stop logging at all. A spreadsheet doesn't notice when you skip the messy dinner. Morsel does, and it makes honesty the game instead of the number.

It is built so it can't become a diet-shaming tool:

- **Hunger comes only from honesty.** Unlogged photos (after a 45-minute grace period) and logs far below what the model saw. Eating little never makes Morsel hungry, and nothing is ever deleted.
- **Its look comes from balance, not calories.** Sprouts for veg, a glossy coat for fibre, sturdier horns for protein, spots for variety. It never gets thinner, smaller or sadder.
- **Morsel takes your word.** Ate half? Pick ×0.5 or remove what you left, and that's honest. The Larder marks the plate "Ate less" so the declaration stays visible. Only numbers typed far below what was seen make it hungry. We chose trust over policing on purpose: a tracker that argues with you about portions is the kind people with a history of disordered eating should avoid.
- **Hide numbers** switches the whole app to words: no calories, grams, bars or plate sizes.
- **No streaks, no red "over" states, no praise for small days.** If logs are very low for several days, Morsel gently checks in with links to Beat, NEDA and findahelpline.com.
- **Photos stay on the device** (IndexedDB). Only one downscaled copy is sent for analysis and isn't stored.

## Try it in 30 seconds

1. Open the live link and tap **Skip to a sample day**. Morsel is already chewing on your photos: last night’s spaghetti dinner was photographed and never logged.
2. Tap **Log it** on the spaghetti, then **Feed Morsel**. Watch it eat, and watch the bite marks heal in the **Larder**.
3. Tap **Feed** and pick a sample plate (no camera needed), or take a real photo. Try a portion chip (×0.5 … ×2), or drop the calories to a third and see Morsel notice.
4. **Settings**: hide numbers, preview the care check-in, see corrections Morsel has remembered.

## How it works

| Piece | What it does |
|---|---|
| `src/lib/hunger.ts` | Pure honesty scoring: offences (unlogged after 45 min, logged < 60% of the model's estimate, within 36 h) → hunger level 0-3 → which photos get bitten, how deeply. |
| `src/lib/balance.ts` | Plants, protein, fibre and variety → Morsel's appearance. Calories are deliberately not an input. |
| `src/lib/care.ts` | Low-intake check-in: 3 of the last 4 finished days under max(1000, half your Daily fuel), where a day with nothing logged counts too, but only from your earliest log in the last week, so coming back after a break never triggers it. Written by Kiro from the `care-net-gaps` spec. |
| `src/lib/corrections.ts` | Your edits to an item are remembered and applied next time, with an honesty guard. |
| `api/analyze.ts` | Vercel function → Azure AI Foundry `gpt-5-mini` (vision). Returns items with portion, grams, kcal, macros, fibre, food group, confidence and a bounding box. Per-IP rate limit, daily cap, and an editable offline fallback. |
| `src/components/Morsel.tsx` | The creature, hand-drawn SVG. |
| `src/components/EatAnimation.tsx`, `BittenThumb.tsx` | Items cut from your photo by bounding box fly into its mouth; SVG masks take bites out of thumbnails. |

Demo mode uses six bundled sample photos whose analyses were produced once by the same model and saved (`src/data/sample-analyses.json`), so it works offline and without a camera.

## Run locally

```bash
npm install
npm test            # 60+ unit and property tests (vitest + fast-check)
npm run dev         # UI only; the analysis falls back to editable placeholders
vercel dev          # UI + /api/analyze, with AZURE_FOUNDRY_OPENAI_V1 and AZURE_FOUNDRY_KEY set
```

Stack: Vite, React 18, TypeScript, `motion`, `idb-keyval`, Vercel Functions, Azure AI Foundry.

## Built with Kiro

Specs, steering, hooks, a custom agent, a skill and MCP config live in [`.kiro/`](.kiro). [KIRO.md](KIRO.md) is the honest account of what Kiro did, with the CLI logs in [`docs/kiro-logs/`](docs/kiro-logs).

## License

MIT. Sample meal photos were generated with FLUX.2-pro for this project.
