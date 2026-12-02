# Feed It

**Snap your meal. Morsel eats it. Skip one and it nibbles your photos.**

Feed It is a photo food log with a small clay creature in it. The app opens on the camera. Snap your plate, check the list Morsel estimates (items, portions, calories), and feed it: the actual items, cut from your photo, fly into Morsel's mouth, and the photo gets pegged to today's clothesline. Snap a plate and never feed it, or shave the portion to nothing, and Morsel gets hungry: it grabs your other photos off the line and takes bites out of them. Feed it the missing plate and it hands them back.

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
- **Its body never changes with what you eat.** Morsel's poses show its mood (waiting, chewing, dozing, nibbling a photo); it never gets thinner, smaller or sadder. Balance (plants, protein, fibre, variety) is shown as plain meters.
- **Morsel takes your word.** Ate half? Pick ×0.5 or remove what you left, and that's honest. The Larder marks the plate "Ate less" so the declaration stays visible. Only numbers typed far below what was seen make it hungry. We chose trust over policing on purpose: a tracker that argues with you about portions is the kind people with a history of disordered eating should avoid.
- **Hide numbers** switches the whole app to words: no calories, grams, bars or plate sizes.
- **No streaks, no red "over" states, no praise for small days.** If logs are very low for several days, Morsel gently checks in with links to Beat, NEDA and findahelpline.com.
- **Photos stay on the device.** Only one downscaled copy is sent for analysis and isn't stored.
- **Works without a camera or a connection.** Camera blocked or missing: choose a photo, or borrow one of the example plates. Offline after the first visit: the app opens, and you fill in the list yourself.

## Try it in 30 seconds

1. Open the live link. It opens on the camera: tap **Turn on camera** and the shutter, or **Choose a photo**, or borrow one of the plates under "No plate handy?".
2. Check the list (portion chips ×0.5 … ×2, edit anything), then **Feed Morsel** and watch it eat. The photo is pegged to the line.
3. Snap another plate and tap **Save photo, log later**: Morsel says when it gets hungry ("Hungry at 4:45 PM"). Leave it past then and it starts biting your other photos. Feed it the plate and it hands them back.
4. Come back the next day: yesterday's line is still up and Morsel remembers what you left.
5. **Settings**: hide numbers, preview the care check-in, see corrections Morsel has remembered. (`?debug=1` adds a button that fills in a few example days, including one unfed plate.)

## How it works

| Piece | What it does |
|---|---|
| `src/lib/hunger.ts` | Pure honesty scoring: offences (unlogged after 45 min, logged < 60% of the model's estimate, within 36 h) → hunger level 0-3 → which photos get bitten, how deeply. |
| `src/lib/balance.ts` | Plants, protein, fibre and variety → Morsel's appearance. Calories are deliberately not an input. |
| `src/lib/care.ts` | Low-intake check-in: 3 of the last 4 finished days under max(1000, half your Daily fuel), where a day with nothing logged counts too, but only from your earliest log in the last week, so coming back after a break never triggers it. Written by Kiro from the `care-net-gaps` spec. |
| `src/lib/corrections.ts` | Your edits to an item are remembered and applied next time, with an honesty guard. |
| `api/analyze.ts` | Vercel function → Azure AI Foundry `gpt-5-mini` (vision). Returns items with portion, grams, kcal, macros, fibre, food group, confidence and a bounding box. Per-IP rate limit, daily cap, and an editable offline fallback. |
| `src/components/Morsel.tsx` | The creature: six clay poses (`public/morsel/`), made from a FLUX.2-pro character sheet and cut out by `scripts/art/`. |
| `src/screens/Home.tsx`, `src/lib/camera.ts` | The Camera line: live viewfinder, shutter, clothesline, Morsel. The camera hook (denied, no camera, background tab, races) was specced and built by Kiro. |
| `public/sw.js`, `src/lib/offline.ts` | Offline after the first visit. Never caches `/api/`. Also Kiro's. |
| `src/components/EatAnimation.tsx`, `BittenThumb.tsx` | Items cut from your photo by bounding box fly into its mouth; SVG masks take bites out of thumbnails. |

The borrowable plates are bundled photos whose analyses were produced once by the same model and saved (`src/data/sample-analyses.json`), so they work offline and without a camera.

## Run locally

```bash
npm install
npm test            # 190+ unit and property tests (vitest + fast-check)
npm run dev         # UI only; the analysis falls back to editable placeholders
vercel dev          # UI + /api/analyze, with AZURE_FOUNDRY_OPENAI_V1 and AZURE_FOUNDRY_KEY set
```

Stack: Vite, React 18, TypeScript, `motion`, `idb-keyval`, Vercel Functions, Azure AI Foundry.

## Built with Kiro

Specs, steering, hooks, a custom agent, a skill and MCP config live in [`.kiro/`](.kiro). [KIRO.md](KIRO.md) is the honest account of what Kiro did, with the CLI logs in [`docs/kiro-logs/`](docs/kiro-logs).

## License

MIT. Sample meal photos were generated with FLUX.2-pro for this project.
