# Requirements Document

## Introduction

GPX import lets a user bring past walks from other trackers (Strava, Garmin, Apple Health exports through third-party apps, OsmAnd) into It Follows, so that It starts with the user's real path history instead of an empty trail. Everything happens on the device: the app reads a file the user picks, parses it with `DOMParser`, and shows a preview. The user chooses which walks to keep, sees what the import changes in the lead, and confirms. Nothing is uploaded and no network request is added.

The feature has two parts. A pure module `src/lib/gpx.ts` turns GPX text into candidate walks and decides which are kept, skipped or duplicates. A component `src/components/GpxImport.tsx` sits in the Walks tab next to "Log steps by hand" and drives the file picker, the preview and the confirmation. The app shell (`src/App.tsx`) receives the confirmed walks through a callback and adds them to the current mode's `AppData` with a new object, in the same way `onAddSteps` does.

Imported walks count in the chase from their real timestamps. A long history can put It far behind the user, or can mean It has already caught the user. The preview shows the lead before and after the import so that the change is never a surprise. Being caught after an import is never punishing: nothing is deleted and no streak or score is lost.

## Glossary

- **GPX_Parser**: the pure functions in `src/lib/gpx.ts` that parse GPX text and classify the tracks found. It uses `DOMParser` and has no other browser dependency.
- **GPX_Importer**: the component `src/components/GpxImport.tsx`, shown in the Walks tab.
- **App_Shell**: `src/App.tsx`, which holds `AppData` in React state and saves it.
- **Follower**: the simulated pursuer called "It", computed by `simulate` in `src/lib/follower.ts`.
- **Lead**: metres of the user's path history that the Follower has not covered yet (`FollowerState.lead`).
- **GPX_File**: a file in GPX 1.0 or 1.1 format chosen by the user. Only `trk`, `trkseg` and `trkpt` elements are read. Routes (`rte`) and waypoints (`wpt`) are ignored.
- **Track**: one `trk` element in a GPX_File. One Track becomes at most one Candidate. Multiple `trkseg` elements in a Track are joined in document order.
- **Trackpoint**: one `trkpt` element with `lat`, `lon` and a `time` child.
- **Candidate**: a Walk-shaped result built from a Track, with a status and a reason.
- **Status**: one of `ready`, `too-fast`, `too-short`, `duplicate`, `no-time`, `invalid` or `future`. Only a `ready` Candidate can be selected for import.
- **Average_Speed**: the Candidate's path length in metres divided by the elapsed seconds from its first to its last Trackpoint.
- **Walking_Speed_Limit**: 2.5 metres per second. A Track whose Average_Speed is above this value is a run or a ride, not a walk.
- **Minimum_Walk_Distance**: 100 metres of path length.
- **Simplification**: reduction of the number of points in a Candidate while keeping its first point, its last point and the shape of the path within a tolerance in metres.
- **Simplify_Tolerance**: 5 metres, the maximum perpendicular distance between the original path and the simplified path.
- **Max_Points**: 1500 points per Candidate after Simplification.
- **Shared_Clock**: the time `Date.now() + data.clockOffset`.
- **Preview**: the list of Candidates with date, distance and checkboxes, plus the Lead impact summary.
- **Lead_Impact**: the Lead, caught state and ETA before the import and after it, both computed with `simulate` at the Shared_Clock time for the currently selected Candidates.
- **Pt**: `[lon, lat, timestampMs]`. All coordinates in this feature are `[lon, lat]`.
- **Overlapping**: two time ranges `[startA, endA]` and `[startB, endB]` overlap when `startA <= endB` and `startB <= endA`.

## Requirements

### Requirement 1: Choose files to import

**User Story:** As a walker with a history in another tracker, I want to pick one or more GPX files from my device, so that I can bring my past walks into It Follows.

#### Acceptance Criteria

1. THE GPX_Importer SHALL show an "Import GPX" button in the Walks tab on the same row as the "Log steps by hand" button.
2. WHEN the user activates the "Import GPX" button, THE GPX_Importer SHALL open a file picker that accepts `.gpx` files and allows selecting multiple files.
3. WHEN the user selects files, THE GPX_Importer SHALL read each file as text on the device and pass the text to the GPX_Parser.
4. THE GPX_Importer SHALL give the "Import GPX" button a touch target of at least 44 by 44 CSS pixels and an accessible name.
5. WHERE a selected file is larger than 25 MB, THE GPX_Importer SHALL skip that file and show its file name with the message "This file is too large to import."
6. IF reading a selected file fails, THEN THE GPX_Importer SHALL show the file name with the message "This file could not be read." and continue with the remaining files.

### Requirement 2: Parse GPX tracks

**User Story:** As a walker, I want my GPX files read correctly, so that the walks I see in the preview match what I recorded.

#### Acceptance Criteria

1. WHEN the GPX_Parser receives GPX text, THE GPX_Parser SHALL parse the text with `DOMParser` as `application/xml` and return one Candidate per `trk` element.
2. THE GPX_Parser SHALL read each Trackpoint as a Pt of `[lon, lat, timestampMs]`, where `timestampMs` is the milliseconds since the Unix epoch of the ISO 8601 `time` value.
3. WHEN a `time` value has no time zone designator, THE GPX_Parser SHALL read the value as UTC.
4. WHEN a Track has more than one `trkseg`, THE GPX_Parser SHALL join the segments in document order into one Candidate.
5. WHEN a GPX_File has more than one `trk`, THE GPX_Parser SHALL return the Candidates in the order of the Tracks in the file.
6. THE GPX_Parser SHALL ignore `rte`, `rtept` and `wpt` elements.
7. WHEN a Trackpoint has a `lat` outside -90 to 90, a `lon` outside -180 to 180, or a value that is not a finite number, THE GPX_Parser SHALL drop that Trackpoint.
8. WHEN the Trackpoints of a Track are not in ascending time order, THE GPX_Parser SHALL sort them by timestamp and drop later Trackpoints that repeat an earlier timestamp.
9. IF the text is not well-formed XML, THEN THE GPX_Parser SHALL return a parse error with the message "This file is not a valid GPX file."
10. IF the root element is not `gpx`, THEN THE GPX_Parser SHALL return a parse error with the message "This file is not a valid GPX file."
11. IF a valid GPX_File contains no `trk` element, THEN THE GPX_Parser SHALL return the message "No tracks found. This file has routes or waypoints only."
12. THE GPX_Parser SHALL not make any network request and SHALL not write to storage.

### Requirement 3: Require timestamps

**User Story:** As a walker, I want a clear message when a file has no times, so that I know why it cannot be used.

#### Acceptance Criteria

1. IF a Track has any Trackpoint without a parseable `time` value, THEN THE GPX_Parser SHALL give that Candidate the Status `no-time` and the reason "This track has no timestamps. It Follows needs times to place the walk."
2. IF a Track has fewer than 2 valid Trackpoints after dropping invalid ones, THEN THE GPX_Parser SHALL give that Candidate the Status `invalid` and the reason "This track has too few points."
3. WHEN every Track in every selected file has the Status `no-time`, THE GPX_Importer SHALL show the message "None of these files have timestamps, so nothing can be imported."
4. THE GPX_Parser SHALL not invent timestamps for Trackpoints that have none.
5. WHEN a Track has Trackpoints whose last timestamp is later than the Shared_Clock time, THE GPX_Parser SHALL give that Candidate the Status `future` and the reason "This walk ends in the future."

### Requirement 4: Walks only

**User Story:** As a walker, I want runs and rides left out, so that It only follows the walks I took on foot.

#### Acceptance Criteria

1. WHEN the Average_Speed of a Track is above the Walking_Speed_Limit, THE GPX_Parser SHALL give that Candidate the Status `too-fast`.
2. WHEN a Candidate has the Status `too-fast`, THE GPX_Importer SHALL show the reason "Skipped: this looks like a run or a ride (average {speed} km/h)." with the average speed rounded to one decimal place.
3. WHEN the Average_Speed of a Track is at or below the Walking_Speed_Limit and its path length is at least the Minimum_Walk_Distance, THE GPX_Parser SHALL treat the Track as a walk.
4. WHEN a Track has a path length below the Minimum_Walk_Distance, THE GPX_Parser SHALL give that Candidate the Status `too-short` and the reason "Skipped: shorter than 100 m."
5. IF a Track has zero elapsed time between its first and last Trackpoint, THEN THE GPX_Parser SHALL give that Candidate the Status `invalid` and the reason "This track has no duration."
6. WHEN at least one Candidate has the Status `too-fast`, THE GPX_Importer SHALL show the count of skipped runs and rides in the Preview summary.
7. THE GPX_Importer SHALL list `too-fast` Candidates in the Preview without a checkbox that can be selected.

### Requirement 5: Simplify dense tracks

**User Story:** As a walker, I want large tracks reduced, so that the app stays fast and storage stays small.

#### Acceptance Criteria

1. WHEN a Candidate has a Status of `ready`, THE GPX_Parser SHALL simplify its points so that the path stays within the Simplify_Tolerance of the original path.
2. THE GPX_Parser SHALL keep the first and last Trackpoint of every simplified Candidate with their original timestamps.
3. THE GPX_Parser SHALL keep the timestamps of the retained points unchanged and in ascending order.
4. WHEN a simplified Candidate still has more than Max_Points points, THE GPX_Parser SHALL increase the tolerance until the Candidate has at most Max_Points points.
5. THE GPX_Parser SHALL compute the distance of a Candidate as the haversine path length of its simplified points, so that the stored `distance` equals the length of the stored `points`.
6. THE GPX_Parser SHALL compute Average_Speed and the Minimum_Walk_Distance check from the original, unsimplified points, before Simplification.
7. FOR ALL point sequences, simplifying a simplified sequence with the same tolerance SHALL produce the same sequence (idempotence).

### Requirement 6: Steps and walk fields

**User Story:** As a walker, I want imported walks to count as steps, so that my history and weekly chart include them.

#### Acceptance Criteria

1. THE GPX_Parser SHALL set the `steps` of each imported Walk to `stepsFromDistance(distance, settings)` using `settings.strideM` of the current mode.
2. THE GPX_Parser SHALL set `stepSource` of each imported Walk to `estimate`.
3. THE GPX_Parser SHALL set `start` and `end` of each imported Walk to the timestamps of its first and last retained point.
4. THE GPX_Parser SHALL set the `name` of each imported Walk to the `name` child of the `trk` element when the element is present and not blank, and to `walkTitle(start)` otherwise.
5. THE GPX_Parser SHALL give each imported Walk an `id` that is unique among the existing walks and the other imported walks, and begins with `g-`.
6. WHEN the user changes the stride length in settings after an import, THE App_Shell SHALL leave the steps of existing imported Walks unchanged.

### Requirement 7: Remove duplicates

**User Story:** As a walker, I want walks I already have to be skipped, so that I do not count the same walk twice.

#### Acceptance Criteria

1. WHEN the time range of a Candidate is Overlapping with the time range of an existing Walk that has at least one point, THE GPX_Parser SHALL give that Candidate the Status `duplicate` and the reason "Skipped: you already have a walk at this time."
2. WHEN the time range of a Candidate is Overlapping with the time range of an earlier Candidate that has the Status `ready`, THE GPX_Parser SHALL give the later Candidate the Status `duplicate`, so that the same walk in two files is imported once.
3. WHEN two Candidates are Overlapping, THE GPX_Parser SHALL keep the one that starts earlier, and the one that comes first in file order when starts are equal.
4. THE GPX_Parser SHALL not compare Candidates against manual Walks that have no points.
5. WHEN the user imports the same GPX_File twice, THE GPX_Parser SHALL give every Candidate in the second import the Status `duplicate`.
6. THE GPX_Parser SHALL treat a Candidate whose time range touches the time range of another walk at a single instant as Overlapping.

### Requirement 8: Preview and selection

**User Story:** As a walker, I want to see what was found and choose what to keep, so that I stay in control of my history.

#### Acceptance Criteria

1. WHEN parsing finishes with at least one Candidate, THE GPX_Importer SHALL show a Preview listing every Candidate with its name, its date and time in the local time zone, its distance formatted with `fmtDist`, and its estimated steps formatted with `fmtInt`.
2. THE GPX_Importer SHALL show a checkbox for every `ready` Candidate, selected by default.
3. THE GPX_Importer SHALL show every Candidate that is not `ready` with its reason text and without a selectable checkbox.
4. THE GPX_Importer SHALL sort the Preview by start time, newest first, matching the order of the walk list.
5. WHEN the user changes a checkbox, THE GPX_Importer SHALL update the Lead_Impact within the same interaction.
6. THE GPX_Importer SHALL offer "Select all" and "Select none" controls for the `ready` Candidates.
7. WHEN no `ready` Candidate is selected, THE GPX_Importer SHALL disable the confirm button.
8. WHEN more than one file was selected, THE GPX_Importer SHALL show the file name of each Candidate's source file next to that Candidate.
9. THE GPX_Importer SHALL give every checkbox a label that includes the Candidate name and date, and a touch target of at least 44 by 44 CSS pixels.
10. WHEN the user chooses "Cancel", THE GPX_Importer SHALL close the Preview and leave `AppData` unchanged.

### Requirement 9: Show what the import changes in the lead

**User Story:** As a walker, I want to know how the import changes the chase before I confirm, so that I am not surprised by where It is.

#### Acceptance Criteria

1. THE GPX_Importer SHALL compute the Lead_Impact by calling `simulate` on `buildTrail` of the existing walks, and again on `buildTrail` of the existing walks plus the selected Candidates, with the current stalls, the current `settings.paceMPerDay` and the Shared_Clock time.
2. THE GPX_Importer SHALL show the Lead before the import and the Lead after the import, formatted with `fmtDist`.
3. THE GPX_Importer SHALL show the number of metres and steps the selected Candidates add to the trail.
4. WHEN the Lead after the import is greater than 0 and the Follower is not caught, THE GPX_Importer SHALL show the distance the Follower is behind the user and the ETA phrase from `etaLine`, in the same personal style as the lead card.
5. WHEN the Follower is caught after the import, THE GPX_Importer SHALL show a kind message that says It has caught up with the imported history and that walking 1 km shakes It off, and SHALL keep the confirm button enabled.
6. WHEN the Follower is caught after the import, THE GPX_Importer SHALL state that no walk, streak or score is lost.
7. WHERE `settings.calm` is true, THE GPX_Importer SHALL show neutral, factual wording for the Lead_Impact with no threat in it.
8. THE GPX_Importer SHALL provide the normal and calm wording for every Lead_Impact message in `src/lib/copy.ts`, next to each other.
9. WHEN the existing walks are empty, THE GPX_Importer SHALL show the Lead before the import as 0 m and describe the result as the start of the trail.
10. THE GPX_Importer SHALL base the Lead_Impact on the position of the Follower at the Shared_Clock time and never on `Date.now()` alone.
11. THE GPX_Importer SHALL not apply or create any stall (shake-off or rest day) for imported walks.

### Requirement 10: Confirm and save

**User Story:** As a walker, I want a clear confirm step, so that the import only happens when I say so.

#### Acceptance Criteria

1. WHEN the user confirms the import, THE GPX_Importer SHALL call a callback of the App_Shell with the selected Candidates as Walk objects.
2. WHEN the App_Shell receives imported Walk objects, THE App_Shell SHALL create a new `AppData` object whose `walks` contains the existing walks plus the imported walks, and SHALL save it, without mutating the existing `AppData` object.
3. THE App_Shell SHALL add imported walks to the data of the current mode only, so that demo data and real data never mix.
4. WHEN the import is saved, THE App_Shell SHALL show a message with the number of walks added and the distance added, for example "3 walks added. 12.4 km."
5. WHEN the import is saved, THE GPX_Importer SHALL close the Preview.
6. WHEN the import is saved, THE App_Shell SHALL leave `stalls`, `settings`, `clockOffset` and `lastTapeAt` unchanged.
7. WHEN the import is saved, THE Walks tab SHALL list the imported walks in chronological position among the other walks, using their real timestamps.
8. WHEN the import is saved, THE Follower, the week chart, the streak and the rest bank SHALL be derived from the new walks in the same way as for recorded walks.
9. IF saving to `localStorage` fails because storage is full, THEN THE App_Shell SHALL keep the new walks in memory for the session.

### Requirement 11: Errors and mixed results

**User Story:** As a walker importing many files, I want problems reported per file, so that one bad file does not block the rest.

#### Acceptance Criteria

1. WHEN a selected file produces a parse error, THE GPX_Importer SHALL show the file name with the error message and continue with the remaining files.
2. THE GPX_Importer SHALL show a summary line with the number of walks ready, and the numbers skipped as runs or rides, as duplicates, as too short, and as unusable.
3. WHEN no `ready` Candidate exists across all files, THE GPX_Importer SHALL show the reasons for each skipped item and no confirm button.
4. THE GPX_Importer SHALL show errors in text, in an element announced to assistive technology with `role="status"` or `role="alert"`.
5. WHEN the user starts a new selection while a Preview is open, THE GPX_Importer SHALL replace the previous Preview with the new results.
6. THE GPX_Importer SHALL not request location, motion or any other browser permission.

### Requirement 12: Privacy

**User Story:** As a walker, I want my location history to stay on my device, so that importing walks does not expose where I live.

#### Acceptance Criteria

1. THE GPX_Importer SHALL read files only through the browser file picker and `File.text()` and SHALL not send file contents, Trackpoints or derived data over the network.
2. THE GPX_Parser SHALL not use `fetch`, `XMLHttpRequest`, `navigator.sendBeacon`, `WebSocket` or `EventSource`.
3. THE GPX_Importer SHALL not call any geocoding or routing service.
4. THE GPX_Importer SHALL not store file contents or file names outside the imported Walk objects in the current mode's `localStorage` key.
5. WHEN the import finishes or is cancelled, THE GPX_Importer SHALL discard the parsed text and Candidates it holds in memory.

### Requirement 13: Interface, copy and accessibility

**User Story:** As a walker, I want the import to feel like the rest of the app, so that it is easy to use on a phone.

#### Acceptance Criteria

1. THE GPX_Importer SHALL use sentence case, no em dashes and no exclamation marks in all of its text.
2. THE GPX_Importer SHALL use only the colour tokens from `src/index.css` and the formatters `fmtDist`, `fmtDuration` and `fmtInt` from `src/lib/stats.ts`.
3. THE GPX_Importer SHALL lay out the Preview for a 390 px wide screen with a primary confirm action reachable at the bottom, respecting `env(safe-area-inset-bottom)`.
4. THE GPX_Importer SHALL make the "Import GPX" button expandable with `aria-expanded`, matching the "Log steps by hand" button.
5. WHILE the Preview is open, THE GPX_Importer SHALL move keyboard focus into the Preview and return focus to the "Import GPX" button when the Preview closes.
6. THE GPX_Importer SHALL show one line of explanation before the file picker: "Walks only. Everything stays on this device."
7. WHILE parsing is running, THE GPX_Importer SHALL show a progress message with `role="status"` and keep the page responsive for files up to 25 MB.

### Requirement 14: Serializing walks back to GPX

**User Story:** As a developer, I want a GPX writer that matches the parser, so that parsing is verified by round trip.

#### Acceptance Criteria

1. THE GPX_Parser module SHALL export a function that formats a list of Walk objects as a GPX 1.1 document with one `trk` per Walk, one `trkseg` per `trk`, and one `trkpt` with `time` per point.
2. FOR ALL generated walks with at least 2 points in ascending time order, parsing the formatted GPX text SHALL produce points equal to the original points with latitude and longitude within 1e-6 degrees and timestamps equal to the millisecond (round-trip property).
3. THE GPX_Parser module SHALL escape the characters `&`, `<` and `>` in walk names when formatting.
4. FOR ALL walk names, parsing a document formatted from a walk with that name SHALL return the same name after trimming surrounding white space.

### Requirement 15: Testing

**User Story:** As a developer, I want the parsing logic covered by tests, so that changes cannot silently break imports.

#### Acceptance Criteria

1. THE GPX_Parser SHALL have example tests in `src/lib/__tests__/gpx.test.ts` for a single track, multiple tracks, multiple segments, missing timestamps, a run, a ride, a track shorter than 100 m, a duplicate of an existing walk, malformed XML and a file with waypoints only.
2. THE GPX_Parser SHALL have property tests with `fast-check` in `src/lib/__tests__/gpx.property.test.ts` for the round trip, Simplification idempotence, Simplification preserving endpoints and timestamps, and the speed rule.
3. THE GPX_Parser property tests SHALL verify that no `ready` Candidate has an Average_Speed above the Walking_Speed_Limit, a distance below the Minimum_Walk_Distance, or points that are out of time order.
4. THE GPX_Parser property tests SHALL verify that no two `ready` Candidates in one result are Overlapping with each other or with an existing Walk that has points.
5. THE GPX_Parser property tests SHALL verify that `distance` of every `ready` Candidate equals the haversine path length of its points within 1 m.
6. THE GPX_Parser property tests SHALL verify that importing walks never decreases the total trail distance and never makes the Follower position exceed the user's walked distance.
7. THE test suite SHALL run with `npx vitest run` without network access.
