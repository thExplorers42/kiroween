# Design Document: GPX Import

## Overview

GPX import adds a pure parsing module, `src/lib/gpx.ts`, and a component, `src/components/GpxImport.tsx`, that together let a user bring walks recorded in another app into It Follows without any network request.

The module reads GPX text with `DOMParser`, extracts one `Candidate` per `trk`, classifies each candidate (`ready`, or a reason it is skipped), simplifies the accepted candidates' points with Douglas-Peucker, and removes duplicates against the user's existing GPS walks and against other candidates in the same import. The component drives file selection, shows a preview with checkboxes, shows the lead impact of the current selection, and on confirm hands plain `Walk` objects to `App.tsx` through a callback, exactly as `onAddSteps` already does for manual entries.

Everything stays synchronous and in memory. No candidate, point or file name is written to `localStorage` except as part of the final `Walk` objects the user confirms.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        FP[File picker] --> GI[GpxImport.tsx]
    end
    GI -- "File.text()" --> GP[gpx.ts: parseGpx]
    GP -- "ParsedFile[]" --> GI
    GI -- "selected Candidates" --> GP2[gpx.ts: candidatesToWalks]
    GP2 -- "Walk[]" --> GI
    GI -- "trail before/after" --> FOL[follower.ts: buildTrail, simulate]
    FOL -- "FollowerState x2" --> GI
    GI -- "onImport(Walk[])" --> APP[App.tsx]
    APP -- "setData, save" --> STORE[store.ts]
```

`gpx.ts` depends only on `types.ts`, `geo.ts` (`haversine`, `pathLength`) and `stats.ts` (`stepsFromDistance`, `walkTitle`). It does not import React or any component. `GpxImport.tsx` depends on `gpx.ts`, `follower.ts` and `stats.ts`/`copy.ts` for display, the same set of modules `Today.tsx` already uses for the lead card.

### Sequence: selecting files through confirming

```mermaid
sequenceDiagram
    actor User
    participant GI as GpxImport.tsx
    participant GP as gpx.ts
    participant FOL as follower.ts
    participant App as App.tsx

    User->>GI: tap "Import GPX"
    GI->>User: open file picker (multiple, accept=".gpx")
    User->>GI: choose file(s)
    loop each file
        GI->>GI: File.text() (skip if >25MB, catch read errors)
        GI->>GP: parseGpx(text, { now, existingWalks, strideM })
        GP-->>GI: ParsedFile { fileName, candidates: Candidate[] } | { fileName, error }
    end
    GI->>GI: merge ParsedFile[] into flat Candidate[], dedupe across files
    GI->>GI: build Preview state, ready candidates checked by default
    GI->>FOL: buildTrail(existingWalks), simulate(...) -> before
    GI->>GI: render Preview, errors, summary counts
    User->>GI: toggle checkboxes
    GI->>GP: candidatesToWalks(selected, strideM)
    GI->>FOL: buildTrail(existingWalks + selectedWalks), simulate(...) -> after
    GI->>GI: render Lead_Impact (before vs after)
    User->>GI: tap confirm
    GI->>App: onImportWalks(selectedWalks)
    App->>App: setData(d => ({...d, walks: [...d.walks, ...selectedWalks]}))
    App->>App: save(data) (existing useEffect)
    App->>GI: (re-render closes Preview, GpxImport clears its state)
    App->>User: toast "N walks added. X km."
```

## Components and Interfaces

### `src/lib/gpx.ts` (pure)

```ts
export type CandidateStatus =
  | 'ready' | 'too-fast' | 'too-short' | 'duplicate' | 'no-time' | 'invalid' | 'future';

export interface Candidate {
  /** Stable within one parse call; used for checkbox state and dedupe. */
  key: string;
  status: CandidateStatus;
  /** Present when status !== 'ready'; the exact copy string to show. */
  reason: string | null;
  name: string;
  start: number;
  end: number;
  /** Simplified points, set only when status === 'ready'. Empty otherwise. */
  points: Pt[];
  /** Haversine length of `points`; 0 when not ready. */
  distance: number;
  /** Computed from the original, unsimplified points, for display and the speed rule. */
  averageSpeedMps: number;
  sourceFileName: string;
  sourceTrackIndex: number;
}

export interface ParsedFile {
  fileName: string;
  /** Present on success, possibly empty. */
  candidates?: Candidate[];
  /** Present when the whole file failed to parse (malformed XML, wrong root, no tracks). */
  error?: string;
}

export interface ParseGpxOptions {
  /** Shared_Clock time; candidates ending after this are 'future'. */
  now: number;
  /** Existing walks with points, used for duplicate detection. Manual (points.length === 0) walks are ignored by the caller before passing this in, or filtered internally -- see Data Models. */
  existingWalks: Walk[];
  /** For stepsFromDistance when converting to Walk. */
  settings: Settings;
}

/** Parses one GPX file's text into zero or more candidates, or a file-level error. */
export function parseGpxFile(text: string, fileName: string, opts: ParseGpxOptions): ParsedFile;

/**
 * Re-runs duplicate detection across candidates already produced for several files
 * (Requirement 7.2, 7.3: duplicates across files, keep the earlier-starting one).
 * Mutates nothing; returns a new array with updated `status`/`reason` where a
 * later-starting 'ready' candidate overlaps an earlier 'ready' one.
 */
export function dedupeAcrossFiles(candidates: Candidate[]): Candidate[];

/** Converts 'ready' candidates (only) into Walk objects with unique `g-` ids. */
export function candidatesToWalks(candidates: Candidate[], existingIds: Set<string>, settings: Settings): Walk[];

/** Douglas-Peucker simplification with an adaptive tolerance to respect Max_Points. See "Simplification". */
export function simplify(points: Pt[], toleranceM: number, maxPoints: number): Pt[];

/** GPX 1.1 writer, the inverse of parseGpxFile's track reading. See Requirement 14. */
export function formatGpx(walks: Walk[]): string;
```

Why `parseGpxFile` takes `existingWalks` and `now` instead of being a two-step parse-then-classify pipeline: duplicate detection against existing walks and the `future` check both need context that is only available at import time, and Requirement 7.1 says a GPX-only duplicate check is not enough — a candidate must also be checked against the user's real walk history. Folding this into one function keeps `GpxImport.tsx` from re-deriving classification rules; the component only orchestrates, it does not classify.

`dedupeAcrossFiles` is separate from `parseGpxFile` because duplicate detection across files (Requirement 7.2–7.3) needs to see every file's candidates at once, whereas `parseGpxFile` only sees one file. The component calls `parseGpxFile` once per file, concatenates the results in file-selection order, then calls `dedupeAcrossFiles` once on the full list.

### `src/components/GpxImport.tsx`

```ts
interface Props {
  existingWalks: Walk[];
  settings: Settings;
  now: number; // Shared_Clock
  stalls: Stall[];
  onImport: (walks: Walk[]) => void;
}
```

Internal state (component-local, not `AppData`):

```ts
interface PreviewState {
  files: ParsedFile[];              // one entry per selected file, in selection order
  candidates: Candidate[];           // flattened + deduped across files
  selected: Set<string>;             // Candidate.key, ready candidates only
  parsing: boolean;
}
```

`GpxImport` renders:
1. The "Import GPX" chip button (same visual family as "Log steps by hand" in `Walks.tsx`), with `aria-expanded`.
2. One line of explanation before the native `<input type="file" accept=".gpx" multiple>`.
3. While `parsing`, a `role="status"` progress message.
4. The Preview sheet once `candidates.length > 0` or at least one file errored: list of candidates (checkbox + name + date + distance + steps for `ready`, reason text for others), summary counts, Lead_Impact block, Select all / Select none, Cancel / Confirm.

It computes Lead_Impact itself by calling `buildTrail` and `simulate` from `follower.ts` — the same functions `App.tsx` already uses for the main lead card — so the preview numbers and the live app numbers can never drift apart.

### `src/App.tsx` changes

- Add `onImportWalks` to the props passed into wherever `GpxImport` is rendered (the Walks tab, next to `Walks`):

```ts
const onImportWalks = (walks: Walk[]) => {
  setData((d) => ({ ...d, walks: [...d.walks, ...walks] }));
  flash(`${walks.length} walk${walks.length === 1 ? '' : 's'} added. ${fmtDist(walks.reduce((a, w) => a + w.distance, 0))}.`);
};
```

This mirrors the existing `onAddSteps` and the walk-save branch in `stopWalk` (`App.tsx` lines ~282–286): a new object, no mutation, the existing `useEffect(() => save(data), [data])` persists it, and `stalls`, `settings`, `clockOffset`, `lastTapeAt` are left untouched because the spread only replaces `walks`.
- `GpxImport` is placed inside `Walks.tsx` (or rendered by `App.tsx` next to `Walks`, passing `onImportWalks` down) on the same row as the existing "Log steps by hand" button, per Requirement 1.1.

## Data Models

### Candidate status and skip reasons (Requirement 2–4, 7)

| Status | Meaning | Reason copy |
|---|---|---|
| `ready` | Importable as a walk | `null` |
| `too-fast` | Average_Speed > 2.5 m/s | `Skipped: this looks like a run or a ride (average {speed} km/h).` |
| `too-short` | Path length < 100 m | `Skipped: shorter than 100 m.` |
| `duplicate` | Overlaps an existing GPS walk or an earlier `ready` candidate | `Skipped: you already have a walk at this time.` |
| `no-time` | Any trackpoint has no parseable `time` | `This track has no timestamps. It Follows needs times to place the walk.` |
| `invalid` | Fewer than 2 valid points, or zero elapsed time | `This track has too few points.` / `This track has no duration.` |
| `future` | Last timestamp is after Shared_Clock `now` | `This walk ends in the future.` |

Classification order (first match wins, each is checked against the *original*, unsimplified points except where noted):
1. Drop out-of-range lat/lon/non-finite points (Req 2.7); if fewer than 2 points remain → `invalid`.
2. If any remaining point has no parseable `time` → `no-time`.
3. Sort by timestamp, drop repeats of an earlier timestamp (Req 2.8).
4. If elapsed time (last.time − first.time) is 0 → `invalid`.
5. If last.time > `now` → `future`.
6. Compute `averageSpeedMps = pathLength(points) / elapsedSeconds` on the original points.
7. If `averageSpeedMps > 2.5` → `too-fast`.
8. If `pathLength(points) < 100` → `too-short`.
9. Otherwise → `ready`: simplify, compute `distance` from simplified points, run duplicate detection (this file's earlier `ready` candidates, in `parseGpxFile`; cross-file in `dedupeAcrossFiles`; existing walks in `parseGpxFile` since those are known up front).

This order matters for the acceptance criteria: a track that is both too-short and has bad timestamps should report the timestamp problem first since that's the more fundamental defect, and a track that is both too fast and too short reports `too-fast` (Requirement 4.1 is stated before 4.4, and a short sprint is more informative described as "a run" than "too short").

### Preview summary counts (Requirement 11.2)

Derived, not stored — computed from `candidates` whenever rendered:

```ts
interface PreviewSummary {
  readyCount: number;
  tooFastCount: number;
  duplicateCount: number;
  tooShortCount: number;
  // no-time + invalid + future, grouped as "unusable" per Req 11.2
  unusableCount: number;
}
```

### Lead_Impact (Requirement 9)

```ts
interface LeadImpact {
  before: FollowerState;   // simulate() on existing walks only
  after: FollowerState;    // simulate() on existing walks + selected candidates as Walk[]
  addedDistance: number;   // sum of distance of selected 'ready' candidates
  addedSteps: number;      // sum of steps of selected 'ready' candidates (stepsFromDistance)
}
```

Computed fresh on every selection change (Requirement 8.5) by calling `buildTrail`/`simulate` from `follower.ts` — no new simulation logic is written for this feature. `before` is computed once per preview open (existing walks don't change while the sheet is open); `after` recomputes on every checkbox toggle.

### GPX writer output model (Requirement 14)

`formatGpx(walks: Walk[])` produces:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="It Follows">
  <trk>
    <name>{escaped name}</name>
    <trkseg>
      <trkpt lat="{lat}" lon="{lon}"><time>{iso8601 UTC}</time></trkpt>
      ...
    </trkseg>
  </trk>
  ...
</gpx>
```

One `trk`/`trkseg` per `Walk`, points in the walk's stored order. This function exists only to support the round-trip property test (Requirement 14.2) and is not wired into any UI in this feature — there is no "export as GPX" button in scope here.

## The simplification algorithm

Simplification runs only on `ready` candidates, after the speed/distance checks (which use original points), and before `distance` is computed, so `distance` always equals the haversine length of the final, stored `points` (Requirement 5.5).

### Douglas-Peucker on a timestamped polyline

Standard Douglas-Peucker operates on 2D geometry; perpendicular distance here uses an equirectangular approximation local to the segment (consistent with the small-scale, city-size tracks this app imports), not full haversine, matching the geometric notion of "perpendicular distance" in the requirement. Timestamps are carried along with each retained point and never recomputed — a point is either kept whole (with its original `time`) or dropped entirely.

```ts
function simplify(points: Pt[], toleranceM: number, maxPoints: number): Pt[] {
  if (points.length <= 2) return points;
  let tol = toleranceM;
  let result = douglasPeucker(points, tol);
  // Requirement 5.4: if still too dense, increase tolerance and retry.
  while (result.length > maxPoints) {
    tol *= 1.5;
    result = douglasPeucker(points, tol);
  }
  return result;
}

function douglasPeucker(points: Pt[], tol: number): Pt[] {
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop()!;
    if (hi - lo < 2) continue;
    let maxDist = -1, maxIdx = -1;
    for (let i = lo + 1; i < hi; i++) {
      const d = perpendicularDistanceM(points[i], points[lo], points[hi]);
      if (d > maxDist) { maxDist = d; maxIdx = i; }
    }
    if (maxDist > tol) {
      keep[maxIdx] = 1;
      stack.push([lo, maxIdx], [maxIdx, hi]);
    }
  }
  const out: Pt[] = [];
  for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i]);
  return out;
}
```

`perpendicularDistanceM(p, a, b)` projects `p`, `a`, `b` to a local flat metre frame centred on `a` (`x = (lon - a.lon) * cos(a.lat) * R`, `y = (lat - a.lat) * R`, reusing the same `R = 6371008.8` constant as `geo.ts`), then computes the usual 2D point-to-segment perpendicular distance in that frame. This is accurate to well under a metre of error at city scale, which is far smaller than `Simplify_Tolerance` (5 m) itself, so it doesn't need to match `haversine` exactly — it only needs to rank candidate points correctly for the same purpose `haversine` serves elsewhere (distance in metres), and `geo.ts` is not modified.

### Adaptive tolerance for `Max_Points` (Requirement 5.4)

Raising `tol` by ×1.5 and re-running is simple, monotonic (a larger tolerance can only keep the same points or fewer, since Douglas-Peucker's keep set shrinks as `tol` grows), and guarantees termination because `douglasPeucker` with a large enough `tol` always converges to the two endpoints. The loop is bounded in practice (a candidate is capped at the GPX parse stage by file size, so pathological inputs are already limited) but a defensive cap of, say, 30 iterations guards against an infinite loop from floating point edge cases; if still over `maxPoints` after the cap, keep the last computed `result` (this cannot happen in normal operation since the two endpoints alone are always ≤ `maxPoints` given `Max_Points = 1500`).

### Idempotence (Requirement 5.7)

Running `douglasPeucker(result, tol)` on an already-simplified sequence `result` (simplified at the same `tol`) returns `result` unchanged: every surviving point's perpendicular distance to its now-closer neighbours is ≤ the distance it had to its original, farther-apart neighbours, so no point that satisfied `d <= tol` once can exceed `tol` after points were only removed, never moved. This is the property tested directly in Requirement 15.2.

### Endpoints and timestamp order (Requirement 5.2–5.3)

Enforced structurally: `keep[0]` and `keep[last]` are always set before recursion starts, and `out` is built by a single forward pass over the input in original order, so retained points are always a strictly increasing-index subsequence of the (already time-sorted, per classification step 3) input — ascending timestamp order is preserved for free.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Acceptance criteria prework

Prework was run via the `prework` tool (see tool call). Summary of classification:

- Parsing fields (2.2–2.8), speed/distance thresholds (4.1–4.5), duplicate detection (7.1–7.6), simplification (5.1–5.7), walk field derivation (6.1–6.5) and the writer round trip (14.2–14.4) are all **PROPERTY**: pure functions, wide input space, varying behavior.
- File-level errors (2.9–2.11, 3.1–3.2), UI wiring (1.*, 8.*, 9.*, 10.*, 11.*, 13.*) and the per-mode/privacy rules (10.3, 10.6, 12.*) are **EXAMPLE** or **INTEGRATION**/not computable (UI feel, aria roles) — these get unit/example tests, not property tests.
- 9.4–9.6 (lead-impact copy) are EXAMPLE: specific wording checks, not a universal property (the underlying `simulate` math is already covered by `follower.property.test.ts`).

### Property 1: Average speed rule partitions walks from runs/rides

For any Track whose original points yield a path length and elapsed time, the resulting Candidate has status `too-fast` if and only if `pathLength / elapsedSeconds > 2.5`, given at least 2 valid, time-ordered points with positive elapsed time.

**Validates: Requirements 4.1, 4.3**

### Property 2: Minimum distance rule

For any Track with `averageSpeedMps <= 2.5` and at least 2 valid points, the resulting Candidate has status `too-short` if and only if its original path length is below 100 m.

**Validates: Requirements 4.3, 4.4**

### Property 3: No ready candidate violates the walk thresholds

For all GPX inputs, every Candidate with status `ready` has `averageSpeedMps <= 2.5` and a `distance >= 100` (computed pre-simplification for the speed/distance check).

**Validates: Requirements 4.1, 4.3, 4.4**

### Property 4: Simplification preserves endpoints and timestamp order

For any non-empty list of time-ordered points and any positive tolerance, `simplify` returns a list whose first and last points equal the input's first and last points (including their original timestamps), whose points are a subsequence of the input in original order, and whose timestamps are strictly ascending whenever the input's were.

**Validates: Requirements 5.2, 5.3**

### Property 5: Simplification is idempotent

For any non-empty list of time-ordered points and any tolerance, simplifying the result of simplifying that list at the same tolerance returns the same list.

**Validates: Requirements 5.7**

### Property 6: Simplification respects the point cap

For any non-empty list of points and any starting tolerance, `simplify` returns at most `Max_Points` (1500) points.

**Validates: Requirements 5.4**

### Property 7: Stored distance matches stored points

For any Candidate with status `ready`, its `distance` equals the haversine path length of its own `points` within 1 metre.

**Validates: Requirements 5.5, 15.5**

### Property 8: Imported walk fields are internally consistent

For any `ready` Candidate converted with `candidatesToWalks`, the resulting Walk has `steps === stepsFromDistance(distance, settings)`, `stepSource === 'estimate'`, `start`/`end` equal to the first/last point's timestamp, an `id` starting with `g-` that is unique among the existing walks and the other converted walks, and a `name` equal to the track's `name` when present and non-blank, or `walkTitle(start)` otherwise.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5**

### Property 9: No two ready candidates (or a ready candidate and an existing GPS walk) overlap

For any set of parsed candidates from one or more files, after duplicate detection, no two candidates with status `ready` have overlapping time ranges, and no `ready` candidate's time range overlaps the time range of an existing Walk that has at least one point. Manual walks (no points) are never considered.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.6**

### Property 10: Re-importing the same file yields all duplicates

For any GPX text that produces at least one `ready` candidate when parsed against an empty walk history, parsing the same text again against a walk history that already contains the Walks built from that first parse yields candidates that are all `duplicate` (or otherwise non-`ready` for the same original reason).

**Validates: Requirements 7.5**

### Property 11: GPX writer/parser round trip

For any list of Walks with at least 2 points each in ascending time order and non-empty names made only of plain characters, formatting them with `formatGpx` and parsing the result back with `parseGpxFile` yields candidates whose points equal the originals (latitude/longitude within 1e-6 degrees, timestamps exactly equal to the millisecond) and whose names equal the originals after trimming.

**Validates: Requirements 14.2, 14.4**

### Property 12: Name escaping is safe and reversible

For any walk name (including one containing `&`, `<` or `>`), formatting then parsing returns the original name (after trimming surrounding whitespace).

**Validates: Requirements 14.3, 14.4**

### Redundancy review

- Property 1 and Property 3's speed clause overlap; Property 1 is kept as the precise iff-statement for the threshold itself, Property 3 is kept as the invariant over the *output set* of ready candidates (a different shape of guarantee — "nothing wrong ever gets through" vs. "the rule is exactly this"), so both stay.
- An initial idea to test "simplify never increases point count" was dropped: it is subsumed by Property 6 (the cap) together with the structural fact that `douglasPeucker` only removes points, which Property 4 already relies on implicitly — no separate property adds value.
- "distance is always rounded correctly" was folded into Property 8 rather than kept standalone, since `distance` itself is already covered by Property 7 and `steps` derives from it deterministically via `stepsFromDistance`, already tested elsewhere for other features.
- Properties 11 and 12 were kept separate even though 12 is a special case of 11's domain, because 12 isolates the escaping behavior (a common source of parser bugs) with its own generator biased toward special characters, while 11 uses a generator biased toward realistic walks (varying point counts, coordinate ranges, time spans).

## Error Handling

| Failure | Where | Behavior |
|---|---|---|
| Selected file > 25 MB | `GpxImport.tsx`, before reading | Skip the file, show its name with "This file is too large to import." (Req 1.5); do not call `parseGpxFile`. |
| `file.text()` rejects | `GpxImport.tsx` | Show the file name with "This file could not be read." (Req 1.6); continue with remaining files. |
| XML is not well-formed (`DOMParser` returns a `parsererror` document) | `parseGpxFile` | Return `{ fileName, error: "This file is not a valid GPX file." }` (Req 2.9). |
| Root element is not `gpx` | `parseGpxFile` | Same error message (Req 2.10). |
| Valid GPX, zero `trk` elements | `parseGpxFile` | Return `{ fileName, error: "No tracks found. This file has routes or waypoints only." }` (Req 2.11). |
| Every candidate across every file is `no-time` | `GpxImport.tsx` (aggregation) | Show "None of these files have timestamps, so nothing can be imported." (Req 3.3), no confirm button. |
| No `ready` candidate anywhere | `GpxImport.tsx` | Show every reason, no confirm button (Req 11.3). |
| `localStorage.setItem` throws in `save()` (quota) | `store.ts` (existing `try/catch`), unchanged | `App.tsx`'s state already holds the new walks in memory for the session even though the write silently failed (Req 10.9) — no change needed to `store.ts`, this is already its documented behavior. |
| User cancels the Preview | `GpxImport.tsx` | Discard `candidates`/`files`/`selected` state, close sheet, return focus to the "Import GPX" button (Req 8.10, 13.5), `AppData` untouched. |
| New file selection while Preview open | `GpxImport.tsx` | Replace all preview state wholesale rather than merging (Req 11.5). |

All error and status strings are rendered inside an element with `role="status"` (progress, summaries) or `role="alert"` (file errors) per Requirement 11.4 and 13.7, consistent with the existing `rec.error && <p className="error" role="alert">` pattern already used in `App.tsx`.

## Testing Strategy

### Unit tests — `src/lib/__tests__/gpx.test.ts`

Example-based, covering the scenarios Requirement 15.1 lists explicitly:
- A single track, one `trk`/`trkseg` → one `ready` candidate with expected fields.
- Multiple tracks in one file → candidates in file order (Req 2.5).
- Multiple `trkseg` in one track → joined into one candidate (Req 2.4).
- Missing timestamps → `no-time` with the exact reason string.
- A run (speed > 2.5 m/s) → `too-fast` with the rounded speed in the reason string (Req 4.2).
- A ride (much faster) → `too-fast`.
- A track under 100 m → `too-short`.
- A candidate overlapping an existing GPS walk → `duplicate`, and a manual (no-point) existing walk does NOT trigger a duplicate (Req 7.4).
- Malformed XML → file-level error.
- A file with only `rte`/`wpt`, no `trk` → "No tracks found..." error.
- A future-dated track → `future`.
- `candidatesToWalks` id uniqueness when existing walks already use `g-` ids.
- `formatGpx` escapes `&`, `<`, `>` in a name (concrete example alongside the property test).

Component-level tests for `GpxImport.tsx` are out of scope for `gpx.test.ts` (pure module only); component behavior (checkbox defaults, Select all/none, confirm disabled state, focus movement) is covered by colocated component tests using the project's existing React testing approach, if/when `GpxImport.tsx` is implemented — this design defers that test file's exact name to the tasks phase.

### Property tests — `src/lib/__tests__/gpx.property.test.ts`

Using `fast-check` (already a dev dependency), mirroring the style of `follower.property.test.ts`: a generator for synthetic tracks (random point counts, coordinate deltas scaled like the existing `gpsSpec`, random but monotonic timestamps), `numRuns: 100` minimum, one `it` per property.

Each test is tagged in a comment with:
**Feature: gpx-import, Property N: {property text}**

Mapping to the Correctness Properties section:
1. Property 1 → generate tracks with controlled distance/duration to hit both sides of the 2.5 m/s threshold.
2. Property 2 → generate tracks with controlled distance around the 100 m threshold, speed held walk-like.
3. Property 3 → generate arbitrary tracks, assert the invariant only on `ready` outputs.
4. Property 4 → generate arbitrary point lists and tolerances, check endpoints/subsequence/ordering.
5. Property 5 → generate arbitrary point lists and tolerances, simplify twice, compare.
6. Property 6 → generate large point lists, assert `result.length <= 1500`.
7. Property 7 → generate arbitrary GPX-like tracks, parse, compare `distance` to `pathLength(points)`.
8. Property 8 → generate arbitrary ready candidates and settings, convert, check all fields.
9. Property 9 → generate multiple overlapping/non-overlapping tracks plus existing walks (including manual ones), parse, assert no overlap among survivors.
10. Property 10 → generate a GPX document, parse twice in sequence, assert second-pass candidates are all non-ready.
11. Property 11 → generate Walk-like structures, round-trip through `formatGpx`/`parseGpxFile`.
12. Property 12 → generate names with `&`, `<`, `>` and other characters, round-trip.

### Integration point

`App.tsx`'s existing manual test coverage (none currently automated beyond `follower.test.ts`) is not expanded in this feature beyond what's listed; `onImportWalks` is a two-line pure state update in the same style as the existing `onAddSteps`/`stopWalk` handlers and is covered indirectly by the `gpx.test.ts` coverage of `candidatesToWalks` plus manual QA via the `chase-qa` skill.

### Running tests

`npx vitest run` (no `test` script needed per the tech steering note, though `package.json` already defines one: `npm test`). No network access required; `gpx.ts` makes none (Requirement 2.12, 12.1–12.2).
