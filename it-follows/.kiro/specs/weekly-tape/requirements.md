# Requirements: weekly tape

## Introduction

The weekly tape is a recap of the last 7 days of the chase, presented as found footage. It replays the week on the map: your routes appear as you walked them and It follows along them at its pace. Beside the replay sit a per-day lead chart, the closest call of the week, and the distance you banked. The screen lives in `src/components/Tape.tsx` (planned); the data comes from a pure module `src/lib/tape.ts` (planned).

## Glossary

- **Tape window**: the 7 local days ending today, from `startOfDay(now) - 6 days` to `now`.
- **Frame**: one sampled moment of the replay with your distance, Its distance and Its map position.
- **Closest call**: the moment in the window with the smallest lead, excluding moments when caught (those are reported as catches).
- **Distance banked**: net change in lead over the window, `lead(now) - lead(windowStart)`, plus the total distance walked in the window.

## Requirement 1: Opening the tape

**User story:** As a walker, I want a weekly recap ready when the week turns, so that I can see how the chase went.

### Acceptance criteria

1. THE SYSTEM SHALL offer the tape from the history screen at any time.
2. WHEN at least 7 days have passed since `lastTapeAt` and there is at least one walk in the window THE SYSTEM SHALL show a small "New tape" prompt on the map screen.
3. WHEN the user finishes or closes the tape THE SYSTEM SHALL set `lastTapeAt` to now and save.
4. IF there are no walks in the window THEN THE SYSTEM SHALL show a short empty tape that says the week was quiet, without blame.

## Requirement 2: Replay

**User story:** As a walker, I want to watch It walk my week, so that the chase feels like a story.

### Acceptance criteria

1. WHEN the tape plays THE SYSTEM SHALL replay the window in about 20 seconds, sampling frames with `simulate` at evenly spaced times.
2. THE SYSTEM SHALL draw your routes progressively as their walks happen in replay time, in bone, and Its covered trail in red.
3. THE SYSTEM SHALL move Its marker along the trail using `pointAt` for each frame, and hold it at the last known point during off-map stretches.
4. THE SYSTEM SHALL show the replay date and time as a running tape timestamp, with REC.
5. WHEN the user taps the replay THE SYSTEM SHALL pause or resume it, and offer a scrubber to jump to any day.
6. WHILE `prefers-reduced-motion: reduce` is set THE SYSTEM SHALL not autoplay; it SHALL show the end state with day-by-day steps the user can tap through.

## Requirement 3: Per-day lead chart

**User story:** As a walker, I want to see my lead day by day, so that I can see which days helped and which let It close in.

### Acceptance criteria

1. THE SYSTEM SHALL show one bar or point per day with the lead at the end of that day (or at now for today).
2. THE SYSTEM SHALL mark days with a catch, and days with a shake-off or rest-day stall.
3. THE SYSTEM SHALL highlight the current replay day while the tape plays.
4. THE SYSTEM SHALL label values with `fmtDist` and give the chart a text alternative listing each day's lead.

## Requirement 4: Closest call

**User story:** As a walker, I want to know my closest call of the week, so that I remember the tense moment.

### Acceptance criteria

1. THE SYSTEM SHALL find the smallest lead in the window from the sampled frames, refined to the nearest minute.
2. THE SYSTEM SHALL show the closest call as a place and a time ("It came within 140 m, on Leith Walk, Thursday night").
3. IF It caught the user in the window THEN THE SYSTEM SHALL say how many times and for how long in total, instead of a closest call figure.

## Requirement 5: Distance banked

**User story:** As a walker, I want to see how much distance I put between me and It this week, so that walking feels rewarded.

### Acceptance criteria

1. THE SYSTEM SHALL show total distance walked and total steps in the window.
2. THE SYSTEM SHALL show the change in lead from the start of the window to now, as a gain or a loss, in kind words for a loss.
3. THE SYSTEM SHALL show rest days banked and spent in the window.

## Requirement 6: Found-footage presentation and calm mode

**User story:** As a walker, I want the tape to look like recovered footage, and to be gentle in calm mode.

### Acceptance criteria

1. THE SYSTEM SHALL style the tape with VHS noise, scanlines, a tape label with the week's dates, and IBM Plex Mono numbers.
2. WHILE calm mode is on THE SYSTEM SHALL drop noise and scanlines, use violet-grey for It, and use neutral copy.
3. THE SYSTEM SHALL never flash more than 3 times per second.
4. THE SYSTEM SHALL compute the whole tape on the device with no network calls other than map tiles.
