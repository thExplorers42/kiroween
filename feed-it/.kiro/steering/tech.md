---
inclusion: always
---

# Tech

## Stack

- Vite 5 + React 18 + TypeScript (strict, `noUnusedLocals`). No UI framework, no router.
- Plain CSS with design tokens as CSS custom properties (see `design.md`). No Tailwind, no CSS-in-JS.
- `motion` (the `motion/react` package) for the eat animation. Reduced motion is a `reduce-motion` class on `<html>` (from the Calmer motion setting or the system preference) plus a `@media (prefers-reduced-motion: reduce)` block in `app.css`.
- `idb-keyval` for IndexedDB: one store (`feed-it`, `kv`) holding `photos`, `meals`, `settings`, `corrections`, and `blob:<photoId>` entries.
- `vitest` (environment `node`) for unit tests of pure logic in `src/lib/`, with `fast-check` for property tests. There are no React component tests and no `api/` tests.
- Serverless: one Vercel Node function, `api/analyze.ts` (`maxDuration` 60 in `vercel.json`).
- Deployed as Vercel project `kiroween-feed-it`.
- `vercel.json` sets `Permissions-Policy: camera=(self)` and `X-Content-Type-Options: nosniff`.

## Model call

- Azure AI Foundry, OpenAI-compatible v1 endpoint, chat completions with an `image_url` part (base64 data URL). Model name from `FEED_IT_MODEL`, default `gpt-5-mini`. The request sends `reasoning_effort: 'low'` and `response_format: { type: 'json_object' }`, with the key in an `api-key` header.
- The URL is built as `${AZURE_FOUNDRY_OPENAI_V1}chat/completions`, so the variable must end with a slash.
- Env vars, set only in Vercel (or the shell for `scripts/cache-samples.mts`):
  - `AZURE_FOUNDRY_OPENAI_V1` (base URL, trailing slash)
  - `AZURE_FOUNDRY_KEY`
  - `FEED_IT_MODEL` (optional, default `gpt-5-mini`)
  - `FEED_IT_DAILY_CAP` (optional, default 400)
- Never prefix model env vars with `VITE_`. Nothing model-related may reach the client bundle.
- Response (HTTP 200) from `normalize()` or `offline()`:
  ```ts
  { source: 'model' | 'offline'; items: FoodItem[]; estimateKcal: number; note: string; reason?: 'no-key' | 'model-error' | 'ip-minute' | 'ip-day' | 'daily-cap' }
  ```
  `source: 'sample'` is added client-side for bundled plates. `estimateKcal` is the sum of item kcal for `model`, and 0 for `offline`.
- Each item: `name, portion, grams, kcal, protein, carbs, fat, fibre, group, confidence, bbox`. The server gives ids `m0, m1, ...`; the client replaces them and sets `seenAs` to the model's name.
- Validation on the server (`normalize`): at most 8 items; `kcal` 0-4000, `protein` 0-400, `carbs` 0-800, `fat` 0-400, `fibre` 0-150, `grams` 0-5000, all rounded non-negative integers; `name` and `portion` cut to 60 characters, `note` to 200; `group` outside the nine values becomes `other`; `confidence` clamped 0-1, default 0.5 when missing or not a number; `bbox` clamped to the unit square (scales of 0-100 and 0-1000 are tolerated), minimum side 0.04, `null` if malformed.

## Server guards (`api/analyze.ts`)

Checks run in this order:

1. Method must be POST, else 405.
2. Same-origin check: an `Origin` header is required, and its host must equal the request host, `localhost`, or match `kiroween-feed-*.vercel.app`. Otherwise 403.
3. `image` must be a string of at most 2,000,000 characters matching `data:image/(jpeg|png|webp);base64,...`. Otherwise 400 with `{ error }`.
4. Missing `AZURE_FOUNDRY_OPENAI_V1` or `AZURE_FOUNDRY_KEY`: offline fallback, `reason: 'no-key'`.
5. Limits, in memory per instance and reset at UTC midnight: 400 requests a day for the instance (`FEED_IT_DAILY_CAP`) gives `daily-cap`; 60 per IP per rolling 24 h gives `ip-day`; 8 per IP per rolling 60 s gives `ip-minute`. The IP is the first hop of `x-forwarded-for`. Each of these returns the offline fallback.
6. The model call has a 25 s `AbortController` timeout. Any model error, timeout or non-JSON reply returns the offline fallback with `reason: 'model-error'`.
7. All of 4-6 return HTTP 200 with `source: 'offline'`: two editable placeholder items ("Main dish" 450 kcal, "Side or drink" 150 kcal, `bbox: null`, `confidence: 0`), `estimateKcal: 0` so no honesty check applies, and a plain note. The client never sees a 500 for these cases.
8. `cache-control: no-store` on every response.
9. Never log the key, the image, or request bodies. The only log line is `console.error('analyze failed:', <class>)` where class is `model <status>`, `timeout` or `parse-or-network`.

## Client image handling

- `analyzePhoto` downscales to at most 768 px on the long edge as JPEG at quality 0.78 (`src/lib/image.ts`) and sends only that copy. Re-encoding through a canvas strips EXIF.
- The stored photo is a JPEG Blob downscaled to at most 1280 px at quality 0.85, kept in IndexedDB under `blob:<id>`.
- The client has no request timeout of its own. Review aborts the request when the screen closes. If the request fails for any reason other than an abort, `analyzePhoto` returns local placeholders (`source: 'offline'`, `estimateKcal: 0`).

## Commands

- `npm run dev` / `npm run build` (`tsc -b && vite build`) / `npm run preview`
- `npm test` (vitest run), `npx vitest run src/lib/hunger.test.ts` for one file
- `npm run typecheck` (`tsc --noEmit -p .`)
- `vercel dev` to run `api/` locally
- `node --experimental-strip-types scripts/cache-samples.mts [key ...]` to refresh sample analyses (needs the two Azure env vars)

## Conventions

- Dates: day keys are local-date strings `YYYY-MM-DD` from `src/lib/day.ts`. Never compare raw `Date` objects for "same day".
- Remembered corrections are applied on the client after analysis (`applyCorrections` in `Review.tsx`), never sent to the server.
- Time is injected (`now`) into the pure functions so tests are deterministic.
- User-facing strings go in `src/copy.ts`.
- No analytics, no third-party trackers. The only third-party request is Google Fonts (Fraunces, Manrope) from `index.html`.
