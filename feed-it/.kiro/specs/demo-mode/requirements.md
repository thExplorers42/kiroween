# Requirements: Demo mode

## Introduction

Hackathon judges may have no camera, a laptop, or a bad network. Demo mode lets anyone try the full loop (pick a meal, review items with boxes, feed Morsel, see bites and healing) using bundled sample photos with cached analyses, without calling the model and without touching real data.

## Glossary

- **Sample**: a bundled meal photo in `public/samples/` with a cached `AnalyzeResponse` in `src/data/samples.ts`.
- **Demo store**: a separate IndexedDB store used only while demo mode is on.
- **Demo clock**: an offset added to `Date.now()` in demo mode so judges can skip ahead in time.

## Requirement 1: Entering demo mode

**User story:** As a judge, I want to try the app instantly without a camera, so that I can evaluate it in under a minute.

### Acceptance criteria

1. WHEN the app is opened with `?demo=1` THE SYSTEM SHALL turn on demo mode.
2. WHEN the app is opened for the first time with no stored data THE SYSTEM SHALL offer "Try with sample meals" on the Today screen alongside the capture button.
3. THE SYSTEM SHALL provide a demo mode toggle in Settings.
4. WHILE demo mode is on THE SYSTEM SHALL show a small, persistent "Demo" badge in the header.
5. WHEN demo mode is turned on THE SYSTEM SHALL switch all reads and writes to the demo store, leaving real data untouched; WHEN it is turned off THE SYSTEM SHALL switch back.

## Requirement 2: Sample meals

**User story:** As a judge, I want realistic sample meals with real item boxes, so that I see what the model analysis looks like.

### Acceptance criteria

1. THE SYSTEM SHALL bundle at least 4 sample photos (≤ 768 px JPEG, ≤ 150 KB each) in `public/samples/` covering a breakfast, a lunch plate with several items, a snack, and a dinner.
2. THE SYSTEM SHALL store, for each sample, an `AnalyzeResponse` with `source: "sample"`, realistic items (including `group`, `fibre`, and per-item `confidence`), and bboxes that match the photo; together the samples SHALL cover every core group so judges can see each Morsel trait appear.
3. WHILE demo mode is on THE Capture screen SHALL show the samples as a tappable grid in addition to the normal capture button.
4. WHEN the user picks a sample THE SYSTEM SHALL store a Photo (with `sampleId`) in the demo store and open Review.
5. WHEN Review analyzes a sample photo THE SYSTEM SHALL return the cached analysis after a short themed delay (about 700 ms) and SHALL NOT call `/api/analyze`.
6. WHEN the user captures a real photo while demo mode is on THE SYSTEM SHALL analyze it normally via `/api/analyze`, storing it in the demo store.

## Requirement 3: Showing the honesty mechanic quickly

**User story:** As a judge, I want to see Morsel nibble and heal without waiting 45 minutes, so that I understand the core idea.

### Acceptance criteria

1. WHILE demo mode is on THE SYSTEM SHALL show a "Skip ahead 1 hour" control on Today that adds 1 hour to the demo clock.
2. THE demo clock offset SHALL be passed as `now` into `computeHunger` and `shouldShowCareNote`; the pure functions SHALL NOT know about demo mode.
3. WHEN the demo clock moves past a skipped photo's grace period THE SYSTEM SHALL show the bite exactly as it would in real use.
4. THE SYSTEM SHALL provide a "Reset demo" action that clears the demo store and the clock offset.
5. THE SYSTEM SHALL NOT seed any low-intake history in the demo, so the care note does not appear by default.

## Requirement 4: Offline and resilience

**User story:** As a judge on a flaky connection, I want demo mode to work offline after the first load, so that the demo never fails.

### Acceptance criteria

1. WHILE demo mode is on and only samples are used THE SYSTEM SHALL make no network requests after the initial page and sample image load.
2. THE SYSTEM SHALL preload sample images when the sample grid is shown.
3. IF a sample image fails to load THEN THE SYSTEM SHALL hide that sample from the grid instead of showing a broken image.
