# Requirements: Demo mode

## Introduction

Hackathon judges may have no camera, a laptop, or a bad network. "Demo mode" is not a separate mode: it is a set of bundled sample plates with saved analyses, plus a sample day that fills the log, so anyone can try the full loop (pick a meal, review items, feed Morsel, see bites and healing) without a camera, without calling the model, and without extra setup. Sample data lives in the same store as real data.

## Glossary

- **Sample**: a bundled meal photo in `public/samples/` (breakfast, lunch, snack, dinner, latenight, dal) with a saved analysis in `src/data/sample-analyses.json`, titled in `TITLES` in `src/data/samples.ts`.
- **Sample photo**: a Photo whose `src` starts with `/samples/` and whose analysis has `source: 'sample'`. Real photos have no `src` and live as Blobs in IndexedDB.
- **Sample day**: the Photos and Meals returned by `buildDemo(now)`.

## Requirement 1: Entering the demo

**User story:** As a judge, I want to try the app instantly without a camera, so that I can evaluate it in under a minute.

### Acceptance criteria

1. WHEN the app is opened for the first time THE SYSTEM SHALL show onboarding with "Show me with a sample day" on the last card and "Skip to a sample day" on the earlier cards.
2. WHEN the user chooses a sample day THE SYSTEM SHALL call `loadDemo()`, which adds the sample day's Photos and Meals and marks onboarding done.
3. THE SYSTEM SHALL offer "Load a sample day" in Settings at any time.
4. WHEN `loadDemo()` runs THE SYSTEM SHALL replace earlier sample photos and their meals and SHALL keep the user's real photos, meals and settings.
5. THE SYSTEM SHALL NOT use a separate store, a `?demo=1` flag, a demo badge, or a demo clock.

## Requirement 2: Sample plates

**User story:** As a judge, I want realistic sample meals with real item crops, so that I see what the model analysis looks like.

### Acceptance criteria

1. THE SYSTEM SHALL bundle 6 sample photos (JPEG, 900 px square, about 180-310 KB each) in `public/samples/`: breakfast, lunch, snack, dinner, latenight and dal.
2. THE SYSTEM SHALL store for each sample an analysis with `source: 'sample'`, items with `group`, `fibre`, per-item `confidence` and a bbox inside the unit square, and an `estimateKcal` that is the item sum.
3. THE samples together SHOULD cover the core groups veg, fruit, protein, grain and dairy, so judges can see each trait appear.
4. THE Feed sheet SHALL show the samples as a tappable list under "No camera? Try a sample plate".
5. WHEN the user picks a sample THE SYSTEM SHALL store a Photo with `src` and `aspect: 1`, give the items fresh ids with `seenAs` and `seenKcal` set from the saved analysis, and open Review immediately.
6. WHEN Review opens a sample photo THE SYSTEM SHALL use the saved analysis and SHALL NOT call `/api/analyze`.
7. WHEN the user takes or chooses a real photo THE SYSTEM SHALL analyze it normally via `/api/analyze`.

## Requirement 3: Showing the honesty mechanic quickly

**User story:** As a judge, I want to see Morsel nibble and heal without waiting 45 minutes, so that I understand the core idea.

### Acceptance criteria

1. THE sample day SHALL contain three honest past days (two logged plates each), two logged plates from 7.5 and 5.5 hours ago, and one photographed plate from 4.2 hours ago that is not logged.
2. THE sample day's times SHALL be relative to the moment it is loaded, so the 36-hour honesty window always applies and Morsel is already hungry.
3. WHEN the user logs the unlogged sample plate THE SYSTEM SHALL heal the bites exactly as it would for a real photo.
4. THE sample day SHALL NOT seed a low-intake history, so the care note does not appear by default.
5. THE SYSTEM SHALL give no way to skip ahead in time; the pure functions take the real clock.
6. THE SYSTEM SHALL let the user remove everything with "Erase everything".

## Requirement 4: Offline and resilience

**User story:** As a judge on a flaky connection, I want the sample flow to work without the model, so that the demo never fails.

### Acceptance criteria

1. WHILE only samples are used THE SYSTEM SHALL make no request to `/api/analyze`.
2. THE SYSTEM SHALL NOT ship a service worker; the app shell and sample images need the network on first load. (Offline after first load is not guaranteed.)
3. WHEN a real photo's analysis fails THE SYSTEM SHALL fall back to editable placeholders instead of an error.
