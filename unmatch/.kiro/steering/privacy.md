---
inclusion: fileMatch
fileMatchPattern: ["src/lib/**", "api/**", "src/screens/Onboarding.tsx", "src/screens/CheckMatch.tsx", "src/screens/CloneReport.tsx", "src/components/OvalCrop.tsx", "src/components/UncannyFace.tsx"]
---

# Privacy rules

The whole product is about not handing your face and habits to a stranger. The app must practise what it preaches.

## Photos

- The user's photo is read with `FileReader`/`createImageBitmap`, cropped and downscaled on a canvas, and held as an object URL (`Profile.photo`) in memory only.
- The photo is **never** sent over the network. No `fetch`, `XMLHttpRequest`, `navigator.sendBeacon`, `FormData` or WebSocket call may carry image data, base64 data URLs, blobs or canvas output.
- The photo is **never** persisted: no `localStorage`, `sessionStorage`, IndexedDB, Cache API, or service worker cache. Reloading the page forgets it.
- Revoke object URLs when the user restarts or leaves the reveal (`URL.revokeObjectURL`).
- The Profile tab states it in plain words ("Your photo never leaves this device, and nothing is saved when you close the tab."). Owner decision, 3 Dec 2026: no privacy or disclaimer copy in the landing page or onboarding flow.

## Share card

- The Clone Report card is drawn on a canvas and exported with `canvas.toBlob()` for `navigator.share({ files })` or a download link. It is never uploaded by the app.
- The card shows the user's first name, score and categories, never the raw photo unless the user turns on "Include my photo" (off by default).

## Pasted messages (Check a match)

- Analysed on the device by `src/lib/redflags.ts`. The UI says: "Checked on this device. Nothing is sent unless you ask for a second opinion."
- Only when the user taps "Get an AI second opinion" does text go to `/api/check`, capped at 4,000 characters, after replacing phone numbers, emails, URLs and long digit runs with placeholders on the client.
- Pasted text is never stored, logged or kept after the user leaves the screen.

## What goes to `/api/chat`

Only this, typed as `ChatRequest` in `src/lib/types.ts`:

- `beat` id, the user's latest message text, the last few chat turns (text only, capped at 6 turns).
- Profile text: first name, age, town, job, prompt answers, interests. Each field trimmed and length capped (name 40, town 60, job 60, each answer 200, interests 8 x 30).

Never: photos, image dimensions, device ids, precise location, IP echoed back, cookies.

## Server rules for `api/chat.ts` and `api/check.ts`

- Secrets come only from `process.env`. No keys, endpoints with keys, or tokens in source, tests or fixtures.
- Per-IP rate limit (sliding window, default 20 requests per 10 minutes for chat, 5 per 10 minutes for check) and a global hard cap per deployment instance (default 2,000 requests per day, shared). Over limit returns `429` with `{ fallback: true }`.
- Reject bodies over 8 KB (`/api/chat`) or 6 KB (`/api/check`) with `413`. Validate shape; reject unknown fields.
- Do not log message text or profile text. Log only beat id, status and latency.
- Model timeout 6 s. On timeout or any upstream error, return `200` with `{ fallback: true }` so the client plays the scripted line.
- No persistence. No database, no KV writes of user content. The rate limiter may store hashed IPs with a TTL only.

## Client fallback

- If `/api/chat` returns `fallback: true`, a non-2xx, or takes over 6.5 s, the client uses `src/lib/fallback.ts` for that beat. The user sees no error.
- Model output is shown as plain text, never as HTML.
