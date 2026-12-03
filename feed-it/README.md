# Feed It

**It eats exactly what you log. Feed it before midnight.**

Feed It is a photo food log haunted by Morsel, a stitched felt creature with a pumpkin stem and mismatched eyes. The app opens on the camera in a candlelit cellar. Snap your plate, check the list Morsel estimates (items, portions, calories), and feed it: the actual items, cut from your photo, fly into its mouth, and the photo gets pegged to today's line.

Skip a plate, or shave the portion to nothing, and the lights go out: Morsel's eyes start to glow and it eats your other photos off the line. Feed it the plate it saw and it spits them back out. At midnight, the day goes into a jar on its cellar shelf, sealed with wax if every plate was fed. The next morning it shows you the jar and tells you what it craves tonight.

**Live:** https://kiroween-feed-it.vercel.app · **Source:** https://github.com/thExplorers42/feed-it · Kiroween 2026, Costume Contest

<p>
  <img src="docs/screens/lights-out.png" width="240" alt="Lights out: Morsel eating your photos over a plate you never fed it" />
  <img src="docs/screens/reveal.png" width="240" alt="The morning after: yesterday's jar, sealed, and tonight's craving" />
  <img src="docs/screens/cellar.png" width="240" alt="The cellar: one jar per day" />
</p>

## Who it's for, and why

People who tried food tracking and quietly stopped. Tracking rarely fails because the maths is hard; it fails because people stop logging honestly, or stop opening the app. A spreadsheet doesn't notice either. Morsel does both jobs: it notices the plate you skipped, and it gives you a reason to open the app tomorrow (yesterday's jar, tonight's craving) that has nothing to do with eating less.

It is built so it can't become a diet-shaming tool:

- **Hunger comes only from honesty.** Unlogged photos (after a 45-minute grace period) and logs far below what the model saw. Eating little never makes Morsel hungry, and nothing is ever deleted.
- **The jars never measure amount.** A sealed jar means every plate you photographed was fed. Every non-empty jar is filled to the same line; the brine colour follows balance (plants, protein, fibre, variety). An empty day is a clean empty jar. No streaks, no scores, no day-to-day comparisons.
- **The record is not a score.** It notes when plates usually arrive, whether the day had more than one kind of food, and whether you came back to show Morsel a plate. A small honest plate still counts as showing up. Nothing in it praises eating less, and a blank page is about a plate Morsel never saw, not about a small meal.
- **The craving only ever adds.** "Something green", "some protein", "something with fibre", "a food it hasn't tasted lately". Ignore it and nothing happens.
- **Morsel takes your word.** Ate half? Pick ×0.5 or remove what you left. Only numbers typed far below what was seen make it hungry.
- **Hide numbers** switches the whole app to words. If logs are very low for several days, Morsel gently checks in with links to Beat, NEDA and findahelpline.com.
- **Photos stay on the device.** Only one downscaled copy is sent for analysis and isn't stored.
- **Works without a camera or a connection.** Camera blocked or missing: choose a photo, or borrow an example plate. Offline after the first visit: the app opens, and you fill in the list yourself.

## Try it in 30 seconds

1. Open the live link. It opens on the camera: tap **Turn on camera** and the shutter, or **Choose a photo**, or borrow one of the plates under "No plate handy?".
2. Check the list (portion chips ×0.5 … ×2, edit anything), then **Feed Morsel** and watch it eat. The photo is pegged to the line, and the line under it says what Morsel craves tonight.
3. Snap another plate and tap **Save photo, log later**: Morsel says when it gets hungry ("Hungry at 4:45 PM"). Leave it past then and the lights go out. Feed it the plate and they come back.
4. Come back after midnight: Morsel shows yesterday's jar, sealed or still open, and tonight's craving. The **Cellar** tab keeps four weeks of jars.
5. **Settings**: hide numbers, preview the care check-in, see corrections Morsel has remembered. (`?debug=1` adds a button that fills in a few example days, including one unfed plate, so you see the lights-out state and the morning-after jar at once.)

## How it works

| Piece | What it does |
|---|---|
| `src/lib/hunger.ts` | Pure honesty scoring: offences (unlogged after 45 min, logged < 60% of the model's estimate, within 36 h) → hunger level 0-3 → which photos get bitten, how deeply. |
| `src/lib/feast.ts` | Day jars, the daily craving, the morning-after reveal and the midnight rollover. Pure functions, no amounts. Specced and written test-first by Kiro (`.kiro/specs/midnight-feast`, 59 tests). |
| `src/lib/balance.ts` | Plants, protein, fibre and variety → Morsel's appearance. Calories are deliberately not an input. |
| `src/lib/care.ts` | Low-intake check-in: 3 of the last 4 finished days under max(1000, half your Daily fuel), where a day with nothing logged counts too, but only from your earliest log in the last week, so coming back after a break never triggers it. Written by Kiro from the `care-net-gaps` spec. |
| `src/lib/corrections.ts` | Your edits to an item are remembered and applied next time, with an honesty guard. |
| `api/analyze.ts` | Vercel function → Azure AI Foundry `gpt-5-mini` (vision). Returns items with portion, grams, kcal, macros, fibre, food group, confidence and a bounding box. Per-IP rate limit, daily cap, and an editable offline fallback. |
| `src/components/Morsel.tsx` | The creature: six stitched-puppet poses (`public/morsel/`), made with FLUX.2-pro from one reference figure (`scripts/art/night/`) and cut out by `scripts/art/cutout.py`. |
| `src/components/Jar.tsx`, `FeastReveal.tsx`, `src/screens/History.tsx` | The jars, the morning-after reveal and the cellar shelves. |
| `src/screens/Home.tsx`, `src/lib/camera.ts` | The camera line: live viewfinder, shutter, clothesline, the craving, Morsel, and the lights-out state when a plate goes unfed. The camera hook (denied, no camera, background tab, races) was specced and built by Kiro. |
| `public/sw.js`, `src/lib/offline.ts` | Offline after the first visit. Never caches `/api/`. The worker also shows a local notification when the open page asks. Also Kiro's, extended for whispers. |
| `src/lib/ledger.ts` | The record: usual hours, what kinds of food were on today's plate, and whether you came back. No kcal input. |
| `src/lib/notices.ts`, `src/lib/whisper.ts` | One local whisper for a plate still out by evening, one near midnight, and one when a run of shown days goes blank. Install prompt included. |
| `src/components/EatAnimation.tsx`, `BittenThumb.tsx` | Items cut from your photo by bounding box fly into its mouth; SVG masks take bites out of thumbnails. |

The borrowable plates are bundled photos whose analyses were produced once by the same model and saved (`src/data/sample-analyses.json`), so they work offline and without a camera.

## Install and whispers

Feed It is an installable PWA: `manifest.webmanifest` (standalone, scope `/`, 192 and 512 icons), a service worker with a fetch handler, and an in-app install prompt when the browser offers one. On iPhone the prompt says to use Share, then Add to Home Screen. After the first visit the installed app opens offline.

If the browser can notify, Morsel asks once, in its own words, after the first logged plate (or once the app is installed). The whispers are local. They fire only while Feed It is open, including a home-screen app that is still running:

- a plate still unlogged by evening, after the 45-minute grace
- midnight close, and a plate still waiting
- a run of days you showed a plate, then a day you didn't

One of each. A small honest plate never causes one. Saying "I didn't eat this" counts as showing up. Settings explains this and can turn the ask on if it was dismissed.

A whisper while the phone is fully closed would be Web Push. That needs a VAPID key pair you generate yourself, a place to store each browser's push subscription, and a sender that posts to the browser push service when a plate is still out. This repo has no push server and no keys. Do not add placeholder keys.

## Run locally

```bash
npm install
npm test            # 250 unit and property tests (vitest + fast-check)
npm run dev         # UI only; the analysis falls back to editable placeholders
vercel dev          # UI + /api/analyze, with AZURE_FOUNDRY_OPENAI_V1 and AZURE_FOUNDRY_KEY set
```

Stack: Vite, React 18, TypeScript, `motion`, `idb-keyval`, Vercel Functions, Azure AI Foundry.

## Built with Kiro

Specs, steering, hooks, a custom agent, a skill and MCP config live in [`.kiro/`](.kiro). [KIRO.md](KIRO.md) is the honest account of what Kiro did, with the CLI logs in [`docs/kiro-logs/`](docs/kiro-logs).

## License

MIT. Sample meal photos were generated with FLUX.2-pro for this project.
