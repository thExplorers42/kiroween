---
inclusion: always
---

# Tech

## Stack

- Vite + React 18 + TypeScript (strict). No UI framework.
- Plain CSS with design tokens as CSS custom properties (see `design.md`). No Tailwind, no CSS-in-JS.
- `motion` (the `motion/react` package) for animation. Every animation must have a reduced-motion path.
- `idb-keyval` for IndexedDB storage of photos (Blobs), meals, and settings.
- `vitest` for unit tests of pure logic, with `fast-check` (dev dependency) for property tests of the correctness properties in each spec's design.md. Pure logic lives in `src/lib/` and never imports React or touches IndexedDB directly.
- Serverless: one Vercel Node function, `api/analyze.ts`.
- Deployed as Vercel project `kiroween-feed-it`.

## Model call

- Azure AI Foundry, deployment `gpt-5-mini`, chat completions with an image content part (base64 data URL).
- Env vars, set only in Vercel: `AZURE_FOUNDRY_ENDPOINT`, `AZURE_FOUNDRY_KEY`, `AZURE_FOUNDRY_DEPLOYMENT` (default `gpt-5-mini`), optional `ANALYZE_DAILY_CAP`.
- Never prefix model env vars with `VITE_`. Nothing model-related may reach the client bundle.
- Ask for JSON output (`response_format: { type: "json_object" }`) and validate the shape on the server before returning. Clamp numbers, drop invalid bboxes to `null`.
- Response contract:
  ```ts
  { items: FoodItem[]; confidence: number; source: "model" | "fallback" | "sample"; reason?: "no-key" | "cap" | "rate" | "model-error" | "bad-image" | "timeout" | "offline" }
  ```
- Each item: `name, portion, kcal, protein_g, carbs_g, fat_g, fibre (g), group, confidence (0-1), bbox`. `group` is one of `veg | fruit | protein | grain | dairy | treat | drink | fat | other`; unknown values become `other`. Item `confidence` defaults to the overall confidence when missing.

## Server guards (`api/analyze.ts`)

- Per-IP rate limit: 8 requests per minute, in-memory sliding window keyed by `x-forwarded-for` first hop.
- Per-instance daily hard cap (default 300), resets at UTC midnight.
- Request body limit ~1.5 MB; reject non-JPEG/PNG/WebP data URLs.
- Deterministic fallback when the key is missing, cap is hit, rate limit is hit, or the model errors or times out (20 s): editable placeholder items with `source: "fallback"` and a `reason`. The client never sees a 500 for these cases.
- Never log the key, the image data, or full request bodies. Log only status, reason, latency, and item count.

## Client image handling

- Downscale to max 768 px on the long edge, JPEG quality ~0.8, via canvas (`src/lib/image.ts`). Strip EXIF by re-encoding.
- Store the original-resolution Blob (capped at 2048 px) locally; send only the downscaled copy.

## Commands

- `npm run dev` / `npm run build` / `npm run preview`
- `npm test` (vitest run), `npx vitest run src/lib/hunger.test.ts` for one file
- `npm run typecheck` (`tsc --noEmit`)
- `vercel dev` to run `api/` locally

## Conventions

- Dates: day keys are local-date strings `YYYY-MM-DD` from `src/lib/day.ts`. Never compare raw `Date` objects for "same day".
- Remembered corrections are applied on the client after analysis (`src/lib/corrections.ts`), never sent to the server.
- Time is injected (`now: number`) into pure functions so tests are deterministic.
- All user-facing strings live in `src/copy.ts`. Components import strings; they do not inline them.
- No analytics, no third-party trackers.
