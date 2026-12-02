# Implementation Plan

## Overview

Test-first plan for `requirements.md`. Each implementation task follows the tests that describe it. Files owned by this plan: `src/lib/camera.ts`, `src/lib/camera.test.ts`, `src/lib/offline.ts`, `src/lib/offline.test.ts`, `public/sw.js` and these three spec files.

## Tasks

- [x] 1. Spec
  - [x] 1.1 Write `requirements.md` (EARS)
  - [x] 1.2 Write `design.md`
  - [x] 1.3 Write `tasks.md`
- [x] 2. Camera tests first (`src/lib/camera.test.ts`, Requirements 1 to 5)
  - [x] 2.1 `classifyCameraError`: table of names, plus a property that it never throws and only returns `denied` or `unavailable`
  - [x] 2.2 `cameraSupported`: secure and insecure, missing `mediaDevices`, missing `getUserMedia`, no window
  - [x] 2.3 `useCamera` start: constraints, attach, muted, playsInline, play, status `live`
  - [x] 2.4 Errors: denied, unavailable, unsupported without calling `getUserMedia`, retry after denied
  - [x] 2.5 `autoStart`: granted starts; prompt, denied, throwing and missing `permissions` stay idle
  - [x] 2.6 Hidden and visible: release, resume, no resume after `stop()`, hidden while starting
  - [x] 2.7 Races: unmount, `stop()` during start, StrictMode double mount, double start
  - [x] 2.8 `capture`: JPEG at 0.9 and native size, `null` when not live, empty frame, no context, no blob
- [x] 3. Implement `src/lib/camera.ts` until 2 passes
- [x] 4. Offline tests first (`src/lib/offline.test.ts`, Requirements 6 and 7)
  - [x] 4.1 `cacheStrategy` table, including `/api/` and non-GET bypass, and a property that `/api/*` is always `bypass`
  - [x] 4.2 `registerOffline`: not in dev, no `serviceWorker`, registers after `load`, swallows errors
  - [x] 4.3 `useOnline`: initial value, events, listener removal
  - [x] 4.4 `public/sw.js` in `node:vm`: precache list, versioned cache name, `/api/` and non-GET never answered, `strategyFor` equals `cacheStrategy`, navigation fallback to `/`, old caches deleted, `skipWaiting` and `clients.claim`
- [x] 5. Implement `src/lib/offline.ts` and `public/sw.js` until 4 passes
- [x] 6. Check
  - [x] 6.1 `npx vitest run` clean
  - [x] 6.2 `npm run typecheck` clean, or errors only in files this plan does not own
- [ ] 7. Manual, in a real browser on the built app (not run in this session)
  - [ ] 7.1 `npm run build && npm run preview`, load once, go offline in devtools, reload: shell, Morsel and sample plates load
  - [ ] 7.2 Network panel shows no `/api/` entry served from the service worker
  - [ ] 7.3 Switch tabs: the camera indicator turns off, and comes back on return
  - [ ] 7.4 Block the camera: status `denied`. Open on plain http on a LAN IP: status `unavailable`
