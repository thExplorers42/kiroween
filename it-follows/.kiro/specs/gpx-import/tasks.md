# Implementation Plan: GPX Import

## Overview

The plan builds the pure module `src/lib/gpx.ts` first, with its example and property tests, then the component `src/components/GpxImport.tsx` and its placement in `Walks.tsx`, then the `onImportWalks` wiring in `App.tsx`. Language is TypeScript, as in the design. Property tests use `fast-check` in `src/lib/__tests__/gpx.property.test.ts`, in the style of `follower.property.test.ts`. Example tests go in `src/lib/__tests__/gpx.test.ts`. Run tests with `npx vitest run`.

## Tasks

- [ ] 1. Types, constants and simplification in `src/lib/gpx.ts`
  - [ ] 1.1 Create `src/lib/gpx.ts` with types, constants and `simplify`
    - Export `CandidateStatus`, `Candidate`, `ParsedFile` and `ParseGpxOptions` as in the design
    - Add constants: Walking_Speed_Limit 2.5 m/s, Minimum_Walk_Distance 100 m, Simplify_Tolerance 5 m, Max_Points 1500, 25 MB file limit
    - Implement `simplify(points, toleranceM, maxPoints)` with iterative Douglas-Peucker, local equirectangular perpendicular distance, tolerance growth by 1.5 and an iteration cap of 30
    - Keep first and last points with original timestamps; output is an in-order subsequence of the input
    - Use `import type` for types; no React, no network APIs, no `any`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 12.2_

  - [ ]* 1.2 Write property test for simplification endpoints and order
    - Create `src/lib/__tests__/gpx.property.test.ts` with a shared generator for time-ordered point lists
    - **Property 4: Simplification preserves endpoints and timestamp order**
    - **Validates: Requirements 5.2, 5.3**

  - [ ]* 1.3 Write property test for simplification idempotence
    - **Property 5: Simplification is idempotent**
    - **Validates: Requirements 5.7**

  - [ ]* 1.4 Write property test for the point cap
    - **Property 6: Simplification respects the point cap**
    - **Validates: Requirements 5.4**

- [ ] 2. Parsing, classification, duplicates, walk conversion and GPX writer
  - [ ] 2.1 Implement `parseGpxFile` in `src/lib/gpx.ts`
    - Parse with `DOMParser` as `application/xml`; detect `parsererror` and non-`gpx` root, and return "This file is not a valid GPX file."
    - Return "No tracks found. This file has routes or waypoints only." when there is no `trk`; ignore `rte`, `rtept` and `wpt`
    - Read `trkpt` as `[lon, lat, ms]`; treat times without a zone designator as UTC; drop out-of-range or non-finite points; sort by time and drop repeated timestamps; join `trkseg` elements in order
    - Classify in the design order: `invalid` (too few points, no duration), `no-time`, `future` (against `opts.now`), `too-fast` (reason with speed in km/h to one decimal), `too-short`, then `ready`
    - Compute speed and the 100 m check from the original points, then simplify `ready` candidates and set `distance` from the simplified points
    - Set `name` from the `trk` `name` child or `walkTitle(start)`; set `key`, `sourceFileName`, `sourceTrackIndex` and `averageSpeedMps`
    - Do not invent timestamps; do not write to storage
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 3.1, 3.2, 3.4, 3.5, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.5, 5.6, 6.4_

  - [ ] 2.2 Implement duplicate detection and `dedupeAcrossFiles`
    - In `parseGpxFile`, mark a `ready` candidate `duplicate` when its time range overlaps (inclusive) an existing walk with at least one point, or an earlier `ready` candidate in the same file; ignore manual walks with no points
    - Export `dedupeAcrossFiles(candidates)` that returns a new array; the earlier start wins, and file order breaks ties
    - Use the reason "Skipped: you already have a walk at this time."
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [ ] 2.3 Implement `candidatesToWalks`
    - Convert only `ready` candidates into `Walk` objects with `steps` from `stepsFromDistance(distance, settings)`, `stepSource: 'estimate'`, `start` and `end` from the first and last point
    - Generate ids that begin with `g-` and are unique among `existingIds` and the other new walks
    - Do not touch `settings`, and never recompute steps for existing walks
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [ ] 2.4 Implement `formatGpx`
    - Output a GPX 1.1 document with one `trk` per walk, one `trkseg` per `trk`, and one `trkpt` with ISO 8601 UTC `time` per point
    - Escape `&`, `<` and `>` in names
    - Do not wire it into any UI
    - _Requirements: 14.1, 14.3_

  - [ ]* 2.5 Write example tests in `src/lib/__tests__/gpx.test.ts`
    - Cover a single track, multiple tracks, multiple segments, missing timestamps, a run, a ride, a track under 100 m, a duplicate of an existing walk, a manual existing walk that is not a duplicate, malformed XML, waypoints only, a future track, `candidatesToWalks` id uniqueness, and `formatGpx` escaping
    - Use a stub clock value passed through `opts.now`; no network
    - _Requirements: 15.1, 15.7, 2.9, 2.11, 3.1, 4.2, 7.4_

  - [ ]* 2.6 Write property test for the speed rule
    - **Property 1: Average speed rule partitions walks from runs/rides**
    - **Validates: Requirements 4.1, 4.3, 15.2**

  - [ ]* 2.7 Write property test for the minimum distance rule
    - **Property 2: Minimum distance rule**
    - **Validates: Requirements 4.3, 4.4**

  - [ ]* 2.8 Write property test for ready candidate invariants
    - **Property 3: No ready candidate violates the walk thresholds**
    - Also assert that `ready` points are in ascending time order
    - **Validates: Requirements 4.1, 4.3, 4.4, 15.3**

  - [ ]* 2.9 Write property test for stored distance
    - **Property 7: Stored distance matches stored points**
    - **Validates: Requirements 5.5, 15.5**

  - [ ]* 2.10 Write property test for imported walk fields
    - **Property 8: Imported walk fields are internally consistent**
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5**

  - [ ]* 2.11 Write property test for overlap freedom
    - **Property 9: No two ready candidates (or a ready candidate and an existing GPS walk) overlap**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.6, 15.4**

  - [ ]* 2.12 Write property test for re-importing the same file
    - **Property 10: Re-importing the same file yields all duplicates**
    - **Validates: Requirements 7.5**

  - [ ]* 2.13 Write property test for the GPX round trip
    - **Property 11: GPX writer/parser round trip**
    - **Validates: Requirements 14.2, 14.4, 15.2**

  - [ ]* 2.14 Write property test for name escaping
    - **Property 12: Name escaping is safe and reversible**
    - **Validates: Requirements 14.3, 14.4**

  - [ ]* 2.15 Write property test for trail and follower invariants
    - Additional property from Requirement 15.6 (not numbered in the design): importing walks never decreases total trail distance from `buildTrail`, and the `simulate` follower position never exceeds the user's walked distance
    - **Validates: Requirements 15.6**

- [ ] 3. Checkpoint - pure module complete
  - Run `npx vitest run`, `npm run lint` and `npm run build`; ensure all pass, ask the user if questions arise.

- [ ] 4. Build the `GpxImport` component
  - [ ] 4.1 Add lead impact wording to `src/lib/copy.ts`
    - Add functions for the lead impact messages with normal and calm variants side by side: start of trail, lead behind with ETA (reuse `etaLine`), caught with "walking 1 km shakes It off", and "no walk, streak or score is lost"
    - Calm wording is neutral with no threat; sentence case, no em dashes, no exclamation marks
    - _Requirements: 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 13.1_

  - [ ] 4.2 Create `src/components/GpxImport.tsx` with file reading and preview
    - Named export with props `existingWalks`, `settings`, `now`, `stalls`, `onImport`
    - "Import GPX" chip button with `aria-expanded`, at least 44 px touch target and accessible name, plus the line "Walks only. Everything stays on this device."
    - `<input type="file" accept=".gpx" multiple>`; skip files over 25 MB ("This file is too large to import."); catch read failures ("This file could not be read."); read with `File.text()`; call `parseGpxFile` per file, then `dedupeAcrossFiles`
    - Show a `role="status"` progress message while parsing, and file errors in `role="alert"`
    - Show the "None of these files have timestamps, so nothing can be imported." message when every candidate is `no-time`
    - Preview sorted newest first with name, local date and time, `fmtDist`, `fmtInt` steps, source file name when more than one file, reason text for non-`ready` items, and no checkbox for them
    - Checkboxes for `ready` items, selected by default, labelled with name and date, at least 44 px; Select all, Select none, Cancel
    - Summary line with counts for ready, runs or rides, duplicates, too short and unusable
    - Replace the preview when a new selection is made; move focus into the preview, and return focus to the button on close; discard parsed text and candidates on cancel or finish
    - No fetch, geocoding or permission requests
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 3.3, 4.2, 4.6, 4.7, 8.1, 8.2, 8.3, 8.4, 8.6, 8.8, 8.9, 8.10, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 12.1, 12.3, 12.4, 12.5, 13.1, 13.2, 13.4, 13.5, 13.6, 13.7_

  - [ ] 4.3 Add lead impact and confirm to `GpxImport.tsx`
    - Compute `before` once per preview with `buildTrail` and `simulate` on existing walks, and `after` on every checkbox change with existing walks plus `candidatesToWalks` output, using `stalls`, `settings.paceMPerDay` and the `now` prop (shared clock), with no new stall
    - Show lead before and after with `fmtDist`, added metres and steps, behind-distance and ETA text, the caught message with the kind text and no-loss statement, and calm wording when `settings.calm`; keep confirm enabled when caught
    - Disable confirm when nothing is selected; hide confirm when no `ready` candidate exists
    - On confirm, call `onImport` with the selected walks and close the preview
    - _Requirements: 8.5, 8.7, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.9, 9.10, 9.11, 10.1, 10.5, 11.3_

  - [ ] 4.4 Add styles in `src/index.css`
    - Style the preview sheet for 390 px wide, with the confirm action at the bottom respecting `env(safe-area-inset-bottom)`
    - Use only existing colour tokens
    - _Requirements: 13.2, 13.3, 8.9_

  - [ ]* 4.5 Write component tests for `GpxImport`
    - Cover checkbox defaults, Select all and none, disabled confirm, no checkbox on skipped items, error messages with role attributes, and the calm and caught wording
    - Use the project's existing test setup; add a DOM test environment only if it is missing
    - _Requirements: 8.2, 8.3, 8.6, 8.7, 9.5, 9.7, 11.4_

- [ ] 5. Place the importer in the Walks tab
  - Edit `src/components/Walks.tsx` to render `GpxImport` on the same row as "Log steps by hand", passing `existingWalks`, `settings`, `now`, `stalls` and `onImport` through new props
  - _Requirements: 1.1, 13.4_

- [ ] 6. Wire `onImportWalks` in `src/App.tsx`
  - Add `onImportWalks(walks)` that calls `setData` with a new object `{ ...d, walks: [...d.walks, ...walks] }`, leaving `stalls`, `settings`, `clockOffset` and `lastTapeAt` unchanged, so the existing save effect writes to the current mode's key only
  - Flash "N walk(s) added. X km." using `fmtDist`
  - Pass the callback, shared-clock `now`, `stalls` and `settings` to `Walks`
  - Do not add network calls; a storage failure keeps the walks in memory through the existing `save` behaviour
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.6, 10.7, 10.8, 10.9, 6.6_

- [ ] 7. Final checkpoint - Ensure all tests pass
  - Run `npx vitest run`, `npm run lint` and `npm run build`; ensure all pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design
- Unit tests validate specific examples and edge cases
- No code is implemented by this planning workflow; open this file and start tasks one at a time

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1"] },
    { "id": 2, "tasks": ["1.3", "2.2"] },
    { "id": 3, "tasks": ["1.4", "2.3"] },
    { "id": 4, "tasks": ["2.4", "2.6"] },
    { "id": 5, "tasks": ["2.5", "2.7"] },
    { "id": 6, "tasks": ["2.8"] },
    { "id": 7, "tasks": ["2.9"] },
    { "id": 8, "tasks": ["2.10"] },
    { "id": 9, "tasks": ["2.11"] },
    { "id": 10, "tasks": ["2.12"] },
    { "id": 11, "tasks": ["2.13"] },
    { "id": 12, "tasks": ["2.14"] },
    { "id": 13, "tasks": ["2.15"] },
    { "id": 14, "tasks": ["3"] },
    { "id": 15, "tasks": ["4.1", "4.2"] },
    { "id": 16, "tasks": ["4.3", "4.4"] },
    { "id": 17, "tasks": ["4.5", "5"] },
    { "id": 18, "tasks": ["6"] },
    { "id": 19, "tasks": ["7"] }
  ]
}
```
