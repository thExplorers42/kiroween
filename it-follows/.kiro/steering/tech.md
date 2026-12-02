---
inclusion: always
---

# Tech stack

## Runtime

- **Vite 8** with `@vitejs/plugin-react`. Static output, deployed to Vercel (project `kiroween-it-follows`).
- **React 19** function components and hooks. No state library; app state is one `AppData` object (see `src/lib/types.ts`) held in React state and written to localStorage.
- **TypeScript 7** (`tsc -b` runs before `vite build`). Strict types; no `any` in `src/lib`.
- **MapLibre GL 6** rendering OpenFreeMap's `dark` style (`https://tiles.openfreemap.org/styles/dark`). No API key. Map tiles are the only network traffic the app makes.
- **PWA** (planned): web app manifest and a service worker so the app can be installed to the home screen. The service worker caches the app shell only, not tiles from other origins and never user data.

## Tooling

- **Vitest 5** for unit tests in `src/lib/__tests__/`. Run once with `npx vitest run` (there is no `test` script in `package.json` yet).
- **fast-check** (planned dev dependency) for property tests of the follower simulation in `src/lib/__tests__/follower.property.test.ts`.
- **oxlint** via `npm run lint`.
- Build: `npm run build`. Dev: `npm run dev`.

## Browser APIs used

- `navigator.geolocation.watchPosition` with `enableHighAccuracy: true` for recording.
- `DeviceMotionEvent` for step detection. On iOS 13+ call `DeviceMotionEvent.requestPermission()` from a user gesture first.
- `navigator.wakeLock.request('screen')` while recording, released on stop and re-requested on `visibilitychange`.
- `localStorage` for all data. Keys: `itfollows:v1:demo`, `itfollows:v1:real`, `itfollows:v1:mode`, `itfollows:tier` (the Haunt tier for this device: only `full`, `calm` or `off`).
- Web Audio for the heartbeat (off by default; `settings.sound`).

## Constraints

- No backend, no accounts, no analytics, no third-party scripts. See `privacy.md`.
- All simulation is pure and derived from timestamps (`src/lib/follower.ts`). Never store Its position; compute it from walks, stalls, pace and `now`.
- Time in the app is `Date.now() + data.clockOffset`. `clockOffset` is non-zero only in demo mode (time skip). Every component that needs "now" must use the shared clock, never `Date.now()` directly.
- Coordinates are `[lon, lat]` (GeoJSON order) everywhere. A recorded point is `Pt = [lon, lat, timestampMs]`.
- Distances are metres, durations are milliseconds, pace is metres per day.
- Mobile first: design and test at 390 px wide. Respect safe-area insets.

## Data files

- `src/data/edinburgh-routes.json`: 8 walking routes (`oldtown`, `meadows`, `dean`, `arthur`, `leith`, `newtown`, `blackford`, `canal`) as `{ id, name, coords: [lon, lat][] }`. Routed once with the OSRM foot profile and committed. The app never calls OSRM at runtime. To regenerate, use the manual steering file `#regenerate-demo-routes`.
