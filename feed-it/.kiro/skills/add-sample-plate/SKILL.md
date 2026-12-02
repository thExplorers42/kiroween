---
name: add-sample-plate
description: Add a new bundled demo plate (sample meal photo with a saved offline analysis) to Feed It. Use when asked to add, replace or refresh a demo sample, run cache-samples, or edit src/data/samples.ts, sample-analyses.json or public/samples.
compatibility: Node 22+ (the script runs with --experimental-strip-types). Needs AZURE_FOUNDRY_OPENAI_V1 and AZURE_FOUNDRY_KEY in the shell and network access to Azure Foundry.
metadata:
  project: feed-it
---

# Add a sample plate

A sample is three things that must agree on one `<key>` (lowercase, no spaces, e.g. `ramen`):

| Piece | File |
|---|---|
| Photo | `public/samples/<key>.jpg` |
| Saved model analysis | `src/data/sample-analyses.json` (key `<key>`) |
| Display title | `TITLES` in `src/data/samples.ts` |

`SAMPLES` is built from `Object.keys(TITLES)` filtered to keys that have an analysis. A title without an analysis silently disappears from the sheet, and an analysis without a title is never shown.

Demo mode must work offline, so the analysis is produced once with the real model and committed. The app never calls the model for samples.

Do not edit app code beyond the `TITLES` line. Never print or commit the Azure key.

## 1. Add the photo

- Path: `public/samples/<key>.jpg`. JPEG only.
- Square, about 900 px per side (existing samples are 900x900; the demo builder sets `aspect: 1`).
- Under 350 KB (existing ones are 180-310 KB). Check and shrink if needed:
  ```bash
  sips -g pixelWidth -g pixelHeight public/samples/<key>.jpg
  ls -l public/samples/<key>.jpg
  sips -s format jpeg -s formatOptions 70 -z 900 900 public/samples/<key>.jpg   # only if too large; -z squashes, so crop to square first
  ```
- A plain plate on a table, food clearly separated, works best for bboxes. Use an image you have the right to ship (generated or your own).

## 2. Generate the analysis

The script reads the photo, calls `analyzeImage` from `api/analyze.ts`, tags the result `source: 'sample'`, and merges it into `src/data/sample-analyses.json`. It retries up to 5 times, 15 s apart.

```bash
AZURE_FOUNDRY_OPENAI_V1=... AZURE_FOUNDRY_KEY=... \
  node --experimental-strip-types scripts/cache-samples.mts <key>
```

- Pass the key explicitly. With no arguments it re-runs **every** sample and overwrites the existing analyses, which changes demo numbers for plates that were already reviewed.
- If the env vars are missing, ask the user for them. Do not guess, and do not write the JSON by hand to get around it, unless the user supplies an analysis.
- The output line shows `<key> <estimateKcal> kcal, <n> items`. If it keeps printing retries, stop and report the error.
- Run `git diff --stat src/data/sample-analyses.json`. Only the new `<key>` entry should be added. The file is re-serialised with 1-space indent, so unrelated churn means something is wrong.

## 3. Add the title

In `src/data/samples.ts`, add one entry to `TITLES`, short and plain, matching the others ("Dal, rice & roti"):

```ts
const TITLES: Record<string, string> = {
  ...
  ramen: 'Ramen & gyoza',
}
```

Order of keys is the order in the Feed sheet. Strings elsewhere live in `src/copy.ts`; sample titles are the one exception and stay in `TITLES`.

## 4. Sanity-check the items

Open the new entry in `src/data/sample-analyses.json` and check every item:

- **Names:** short, everyday, match what is visible. No duplicates, no cutlery or napkins. At most 8 items.
- **bbox:** `[x, y, w, h]`, all four in 0-1, `x + w <= 1` and `y + h <= 1`, w and h above roughly 0.1, and the box sits on that item. A `null` bbox or an off-plate box makes the circular crop that flies into Morsel's mouth wrong. Overlaps between neighbours are fine.
- **group:** one of `veg fruit protein grain dairy treat drink fat other`, and it is the right one (the group drives Morsel's sprouts and belly pattern, so a salad marked `other` is a visible mistake).
- **kcal and macros:** plausible for the portion and `grams`. Rough check: kcal is near `4*protein + 4*carbs + 9*fat` (within about 20%), a single plate totals roughly 200-1200 kcal, a drink is not 0 unless it is water or black coffee. `fibre` is grams and non-negative.
- **No lowballing:** the model's `estimateKcal` is what the honesty check compares logs against, and the prompt says "Do not lowball; include oils, dressings and sauces". Fix an estimate that is clearly low (missing oil, sauce, dressing, a drink) rather than keeping it. The demo must never model the idea that smaller is better.
- **estimateKcal:** equals the item kcal sum (or very close), and is at least 150, otherwise the under-logging check ignores the plate.
- **confidence:** 0-1, and a sensible spread (hidden oil or unclear portions lower).

If an item is wrong, either rerun step 2 (the model is not deterministic) or edit the JSON values directly, keeping the shape the other entries use. Say in your report which values you hand-edited.

Quick scripted check (read-only):

```bash
node -e '
const d=require("./src/data/sample-analyses.json")["<key>"];
for(const i of d.items){const b=i.bbox;const ok=!b||(b.length===4&&b.every(v=>v>=0&&v<=1)&&b[0]+b[2]<=1.001&&b[1]+b[3]<=1.001);
console.log(ok?"ok ":"BAD",i.name,i.group,i.kcal,"kcal",b)}
console.log("sum",d.items.reduce((s,i)=>s+i.kcal,0),"estimate",d.estimateKcal)'
```

## 5. Test

```bash
npx vitest run
```

All tests must pass. Also run `npm run build` (it runs `tsc -b`) if you touched `samples.ts` beyond the `TITLES` line.

## 6. Check it in the Feed sheet

```bash
npm run dev
```

In the browser: Today, open the Feed sheet ("What are we eating?", `src/components/FeedSheet.tsx`), and confirm:

1. The new plate appears with its title and a sharp square photo.
2. Picking it opens Review with the photo, bbox overlays on the right foods, and the item list matching the JSON.
3. "Feed it" shows each item's circular crop flying to Morsel's mouth.
4. With hide-numbers on in Settings, no kcal or macro value renders.

Stop the dev server when done.

## Report

List the files changed (`public/samples/<key>.jpg`, `src/data/sample-analyses.json`, `src/data/samples.ts`), the item table with kcal, any hand edits, and test results. Do not commit unless asked.
