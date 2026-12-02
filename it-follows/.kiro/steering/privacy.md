---
inclusion: always
---

# Privacy

Location history is sensitive. A list of someone's daily walks shows where they live, work and sleep. The rule is simple: **location data never leaves the device.**

## Rules

- All data lives in `localStorage` on the device (`itfollows:v1:real`, `itfollows:v1:demo`, `itfollows:v1:mode`, and `itfollows:tier`, which holds only `full`, `calm` or `off`). There is no backend, no account, no sync.
- No analytics, telemetry, crash reporting, A/B testing, ad SDKs or third-party scripts. No Vercel Analytics or Speed Insights.
- The only network requests the app may make at runtime:
  1. Map style, tiles, glyphs and sprites from `tiles.openfreemap.org`.
  2. Font files from Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`).
  3. Its own static assets from the deployment origin.
- Map tile requests reveal the area being viewed to the tile server, as any map does. Do not add anything else to those requests (no query parameters carrying user data).
- No `fetch`, `XMLHttpRequest`, `navigator.sendBeacon`, `WebSocket`, `EventSource` or image pixel that carries walks, points, steps, settings or any part of `AppData`.
- No reverse geocoding service. Street names for the lead card come from features already in the loaded vector tiles (`map.queryRenderedFeatures`), or are omitted.
- OSRM was used once, offline, to build `src/data/edinburgh-routes.json`. The app never calls a routing service.
- Export writes a JSON file through a download link (`Blob` + `URL.createObjectURL`). Import reads a file the user picks. Neither touches the network.
- Delete data removes the current mode's key with `wipe(mode)` and resets state. Offer it plainly in Settings with a confirm step.
- Demo data and real data never mix. Switching modes never copies walks across.
- Ask for permissions (location, motion) only when the user taps "Start walk", never on load. Explain in one line why before the browser prompt.
- The service worker (planned) caches the app shell only. It must not cache or upload user data.

## Reviewing changes

Any new network call needs a line in this file explaining what it sends and why. If it would send location, it does not ship.
