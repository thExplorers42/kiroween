# Design Document

## Overview

Three small units under the Camera line screen, none of which touch the honesty, balance or care modules.

| Unit | File | Role |
|---|---|---|
| Camera | `src/lib/camera.ts` | `useCamera` hook, `classifyCameraError`, `cameraSupported` |
| Offline helpers | `src/lib/offline.ts` | `registerOffline`, `useOnline`, pure `cacheStrategy` |
| Service worker | `public/sw.js` | Precache, per-URL strategy, version cleanup |

### Out of scope

`src/screens/*`, `src/components/*`, `src/styles/*`, `src/copy.ts`, `analyze.ts`, `image.ts`, `db.ts`. The screen decides what to show for each `CameraStatus` (shutter, "allow camera" prompt, or "choose a photo / sample plate" fallback) and what to do with the Blob from `capture()`.

## Camera

### Types and functions

```ts
export type CameraStatus = 'idle' | 'starting' | 'live' | 'denied' | 'unavailable'
export function classifyCameraError(err: unknown): CameraStatus
export function cameraSupported(): boolean
export function useCamera(opts?: { autoStart?: boolean }): {
  status: CameraStatus
  videoRef: React.RefObject<HTMLVideoElement>
  start(): Promise<void>
  stop(): void
  capture(): Promise<Blob | null>
}
```

`classifyCameraError` reads `err.name` defensively (a non-object gives `unavailable`). Names `NotAllowedError`, `SecurityError`, `PermissionDeniedError` give `denied`. Everything else gives `unavailable`.

### State machine

```
idle --start--> starting --stream--> live
                   |                  |-- hidden --> idle (resume flag set)
                   |-- reject --> denied | unavailable
live/starting --stop()/unmount--> idle
idle (resume flag) --visible--> start()
```

### Race guards

- `aliveRef`: set true in the mount effect, false in its cleanup. This makes StrictMode's mount, cleanup, mount sequence safe, because the second mount sets it true again.
- `genRef`: a counter bumped by `stop()`, by unmount and by a hidden event. `start()` captures the value before `await getUserMedia`. If it changed, or `aliveRef` is false, the arriving Stream's tracks are stopped and no state is set.
- `startingRef`: `start()` returns at once while a request is in flight or a Stream is held, so a double `autoStart` (StrictMode) asks once.
- `resumeRef`: true when the page was hidden while live or starting. Cleared by an explicit `stop()` and by unmount.
- A status effect attaches the Stream when the `<video>` mounts after the Stream arrived.
- `play()` rejections are swallowed. A pause caused by a new load is not a camera failure.

### Autostart

`navigator.permissions?.query({ name: 'camera' as PermissionName })` in try/catch. Only `granted` starts. Firefox and Safari throw or lack the API, which leaves the screen `idle` with the shutter acting as the permission prompt. This keeps the browser prompt tied to a user tap.

### Capture

Create a canvas, size it to `videoWidth` by `videoHeight`, `drawImage`, then `canvas.toBlob(cb, 'image/jpeg', 0.9)` wrapped in a promise. Any missing piece resolves `null`. The caller passes the Blob to the existing downscale and storage path.

### Testing the hook without a DOM

Vitest runs in `node` and the repo has no React test renderer. The test file mocks `react` with a small hook runtime (`useState`, `useRef`, `useEffect`, `useCallback`) that supports re-render, effect cleanup and unmount, and stubs `window`, `navigator` and `document`. The module's exports stay exactly the four listed.

## Offline

### `cacheStrategy`

```ts
export type Strategy = 'network-first' | 'cache-first' | 'stale-while-revalidate' | 'bypass'
export function cacheStrategy(req: { url: string; method?: string; mode?: string }, origin: string): Strategy
```

Order of rules:

1. Method not GET gives `bypass`.
2. Host `fonts.googleapis.com` or `fonts.gstatic.com` gives `stale-while-revalidate`.
3. Other origin than `origin` gives `bypass`.
4. Path starting `/api/` gives `bypass`.
5. `mode === 'navigate'` gives `network-first`.
6. Path starting `/assets/`, `/morsel/`, `/samples/`, or an icon (`/icon.svg`, `/icon-*.png`) or `/manifest.webmanifest` gives `cache-first`.
7. Anything else gives `bypass`.

`public/sw.js` cannot import TypeScript, so it carries the same function as `strategyFor`. A test loads `sw.js` into a `node:vm` context with a fake `self` and compares `strategyFor` with `cacheStrategy` over fixed URLs and a fast-check property over random paths.

### Service worker

- `CACHE = 'feed-it-v1'`. Bump the suffix when the precache list changes. Activate deletes every `feed-it-*` key that differs.
- Install: `cache.addAll(PRECACHE)`, then fetch `/`, read the `/assets/...` URLs from its HTML and add them (errors ignored), then `skipWaiting()`. Without this step the hashed JS and CSS of the first visit would not be cached, because they load before the worker controls the page.
- Navigations: `fetch` first and refresh the cached `/`. On failure serve cached `/`. The app is a single page, so every navigation maps to `/`.
- Cache-first: cache hit, else fetch and `put` when `res.ok`.
- Fonts: serve the cached copy if any, always start a refresh, cache `ok` or opaque responses. The first font load of a first visit is not precached, so offline-first-visit uses system fonts. That is accepted.
- `/api/` and non-GET are never passed to `respondWith`, so the browser handles them directly.
- `analyze.ts` already turns a failed `/api/analyze` into placeholders. Sample analyses are in the JS bundle, so they work offline once the bundle is cached.

### `registerOffline` and `useOnline`

`registerOffline` returns early unless `import.meta.env.PROD` and `'serviceWorker' in navigator`. It registers after `load` (immediately if the document is already `complete`) inside try/catch and a `.catch`. `useOnline` is `useState(navigator.onLine)` plus an effect with `online` and `offline` listeners, and re-reads the value on mount.

## Safety check

- No new data leaves the device. `capture()` returns a Blob and does nothing else.
- The camera is released when the tab is hidden, on stop and on unmount.
- No hunger, balance, care, kcal or copy change.
- `/api/` responses are never stored, so analyses cannot be replayed from a cache.
