# Requirements Document

## Introduction

Feed It gets a new first screen, "Camera line": a live camera viewfinder with one big shutter, and today's meal photos hanging on a clothesline beside it. This spec covers the logic and plumbing under that screen: the camera hook, the offline shell and the service worker. Screens, components, styles and `src/copy.ts` are built separately and are out of scope.

Rules from `steering/product.md` and `steering/safety.md` still hold: photos stay on the device, only one downscaled JPEG per analysis leaves it, and nothing here touches hunger, balance or care logic.

## Glossary

- **Camera_Module**: `src/lib/camera.ts`. Exports `CameraStatus`, `classifyCameraError`, `cameraSupported` and `useCamera`.
- **Offline_Module**: `src/lib/offline.ts`. Exports `registerOffline`, `useOnline` and the pure strategy helper `cacheStrategy`.
- **Service_Worker**: `public/sw.js`, plain JavaScript, no build step.
- **CameraStatus**: `'idle' | 'starting' | 'live' | 'denied' | 'unavailable'`.
- **Stream**: the `MediaStream` from `getUserMedia`.
- **Shell**: `/`, the hashed files under `/assets/`, the icons and the manifest.
- **Morsel_Art**: `/morsel/{content,open,chewing,hungry,sleepy,peckish}.webp`.
- **Sample_Plates**: `/samples/{breakfast,lunch,snack,dinner,latenight,dal}.jpg`.
- **Strategy**: one of `network-first`, `cache-first`, `stale-while-revalidate`, `bypass`.

## Requirements

### Requirement 1: Live viewfinder

**User Story:** As a person about to eat, I want the camera already looking at my plate, so that one tap takes the photo.

#### Acceptance Criteria

1. WHEN `start()` is called and the browser supports the camera, THE Camera_Module SHALL set status `starting` and request `{ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }`.
2. WHEN the Stream arrives, THE Camera_Module SHALL attach it to `videoRef` as `srcObject` with `muted` and `playsInline` set, call `play()`, and set status `live`.
3. WHEN `start()` is called while status is `starting` or `live`, THE Camera_Module SHALL NOT call `getUserMedia` again.
4. WHEN `autoStart` is true and `navigator.permissions.query({ name: 'camera' })` resolves `granted`, THE Camera_Module SHALL call `start()` on mount.
5. IF `autoStart` is true and the permission state is not `granted`, or the query throws or is missing, THEN THE Camera_Module SHALL stay `idle` and SHALL NOT call `getUserMedia`.
6. WHEN `stop()` is called, THE Camera_Module SHALL stop every track of the Stream and set status `idle`.

### Requirement 2: Permission denied

**User Story:** As a person who tapped "Block", I want the app to say so plainly and still let me use photos, so that I am not stuck.

#### Acceptance Criteria

1. IF `getUserMedia` rejects with `NotAllowedError`, `SecurityError` or `PermissionDeniedError`, THEN THE Camera_Module SHALL set status `denied`.
2. WHEN status is `denied` and `start()` is called again, THE Camera_Module SHALL request the camera again, so a person who changed the browser setting can retry.

### Requirement 3: No camera, insecure context, unsupported browser

**User Story:** As a judge on a laptop without a webcam or on plain http, I want the app to move on to choosing a photo or a sample plate, so that the first 30 seconds still work.

#### Acceptance Criteria

1. `cameraSupported()` SHALL return `window.isSecureContext && !!navigator.mediaDevices?.getUserMedia`, and `false` when `window` or `navigator` does not exist.
2. IF `cameraSupported()` is false, THEN `start()` SHALL set status `unavailable` and SHALL NOT call `getUserMedia`.
3. IF `getUserMedia` rejects with `NotFoundError`, `DevicesNotFoundError`, `OverconstrainedError`, `NotReadableError`, `AbortError`, `TypeError`, any other error, or a non-error value, THEN THE Camera_Module SHALL set status `unavailable`.
4. `classifyCameraError` SHALL never throw, whatever it is given.

### Requirement 4: Tab in the background

**User Story:** As a person who switches apps, I want the camera light to go off, so that the app never holds the camera while I am not looking at it.

#### Acceptance Criteria

1. WHEN `document` becomes hidden while the Stream is live, THE Camera_Module SHALL stop every track and set status `idle`.
2. WHEN `document` becomes visible and the camera had been live when it was hidden, THE Camera_Module SHALL call `start()` again.
3. WHEN `document` becomes hidden while status is `starting`, THE Camera_Module SHALL discard the Stream when it arrives and resume on visible.
4. WHEN `stop()` is called by the screen, THE Camera_Module SHALL NOT resume on the next visible event.
5. WHEN the component unmounts, THE Camera_Module SHALL stop every track and remove its listeners.
6. IF a Stream arrives after unmount, or after `stop()` was called during the request, THEN THE Camera_Module SHALL stop its tracks and SHALL NOT set state.
7. WHEN React StrictMode mounts, unmounts and mounts the hook again, THE Camera_Module SHALL end with at most one live Stream and a working listener.

### Requirement 5: Capture to a photo

**User Story:** As a person who tapped the shutter, I want the photo to be the frame I saw, so that the meal on the line is the meal I fed.

#### Acceptance Criteria

1. WHEN `capture()` is called while the Stream is live and the video has a non-empty frame, THE Camera_Module SHALL draw the frame to a canvas of `videoWidth` by `videoHeight` and resolve a JPEG `Blob` at quality 0.9.
2. IF the camera is not live, or `videoWidth` or `videoHeight` is 0, or the canvas gives no 2D context or no Blob, THEN `capture()` SHALL resolve `null`.
3. THE Camera_Module SHALL NOT upload, store or log the frame. Storing and downscaling stay with the existing `image.ts` and `db.ts`.

### Requirement 6: Works offline after the first visit

**User Story:** As a judge on a flaky network, I want the app to open and show Morsel and the sample plates with no connection, so that the demo never shows a browser error page.

#### Acceptance Criteria

1. WHEN the page loads in a production build in a browser with service workers, THE Offline_Module SHALL register `/sw.js` after the window `load` event, and SHALL swallow any error.
2. IF `import.meta.env.PROD` is false or `'serviceWorker' in navigator` is false, THEN `registerOffline()` SHALL do nothing.
3. WHEN the Service_Worker installs, THE Service_Worker SHALL precache `/`, the Morsel_Art, the Sample_Plates, the icons and the manifest, and the `/assets/` files that `/` references.
4. WHEN the Service_Worker activates, THE Service_Worker SHALL delete every cache whose name starts with `feed-it-` and is not the current version, then claim clients. The install step SHALL call `skipWaiting`.
5. WHEN a navigation request fails because the network is down, THE Service_Worker SHALL answer with the cached `/`.
6. WHEN a same-origin GET request is for `/assets/`, `/morsel/`, `/samples/`, an icon or the manifest, THE Service_Worker SHALL answer from the cache first and fill the cache from the network on a miss.
7. WHEN a GET request is for `fonts.googleapis.com` or `fonts.gstatic.com`, THE Service_Worker SHALL answer from the cache when it has one and refresh the cache from the network in the background.
8. `useOnline()` SHALL return `navigator.onLine`, and SHALL update when the window fires `online` or `offline`. Where `navigator` does not exist it SHALL return `true`.
9. `cacheStrategy` in the Offline_Module and the decision in `public/sw.js` SHALL agree for every URL, and a test SHALL run `sw.js` to prove it.

### Requirement 7: Analysis offline, and never caching the API

**User Story:** As a person with no signal, I want to log my meal anyway, and I never want to see a stale analysis of a different plate.

#### Acceptance Criteria

1. THE Service_Worker SHALL NOT cache, and SHALL NOT respond to, any request whose path starts with `/api/`.
2. THE Service_Worker SHALL NOT handle any request whose method is not GET.
3. THE Service_Worker SHALL NOT handle cross-origin requests other than the two font hosts.
4. WHEN `/api/analyze` is unreachable, THE app SHALL use the existing behaviour of `src/lib/analyze.ts`: editable placeholder items with `source: 'offline'` and `estimateKcal: 0`, so no honesty check applies. This spec adds no new analysis code.
5. WHILE the browser is offline, THE Sample_Plates SHALL still load and the saved sample analyses (bundled in the JS) SHALL still apply.
