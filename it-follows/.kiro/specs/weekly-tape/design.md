# Design: weekly tape

## Overview

A pure function builds everything the tape needs from `AppData` and `now`. The component only plays it back.

```
AppData + now ─► buildTape(walks, stalls, pace, now) ─► Tape { window, frames[], days[], closest, catches, banked }
                                                            │
                                     Tape.tsx: MapLibre replay + lead chart + stats + Noise overlay
```

## Data model (`src/lib/tape.ts`, planned)

```ts
export interface TapeFrame {
  t: number;              // replay moment
  youDist: number;
  itDist: number;
  lead: number;
  caught: boolean;
  it: [number, number] | null;  // pointAt(trail, itDist)?.lonLat
  offMap: boolean;
}

export interface TapeDay {
  key: string;            // dayKey
  start: number;
  leadAtEnd: number;      // lead at end of day, or at now for today
  steps: number;
  distance: number;
  caught: boolean;        // a catch happened this day
  stall: 'shook-off' | 'rest-day' | null;
}

export interface Tape {
  from: number;           // startOfDay(now) - 6 days
  to: number;             // now
  frames: TapeFrame[];    // 240 frames, evenly spaced
  days: TapeDay[];        // 7
  closest: { t: number; lead: number; walkIndex: number; lonLat: [number, number] | null } | null;
  catches: { count: number; totalMs: number };
  banked: { walked: number; steps: number; leadChange: number; restEarned: number; restSpent: number };
}
```

## Algorithms

### Frames

`trail = buildTrail(walks)` once. For `i` in `0..239`, `t = from + i * (to - from) / 239`, `s = simulate(trail, stalls, pace, t)`, `p = pointAt(trail, s.itDist)`. Each `simulate` call replays all walk and stall events up to `t`, so 240 frames over a typical history is a few milliseconds. `simulate` is deterministic and independent of query order (follower-engine P5), which is what makes sampling valid.

Routes drawn progressively: at replay time `t`, show walks with `end <= t` in full and the walk in progress up to the last point with timestamp `<= t`.

### Closest call

Take the frame with the smallest `lead` where `!caught` and `youDist > 0`. Refine by sampling one-minute steps across the two neighbouring frame intervals and keeping the minimum. Place it with `pointAt` and, in the component, `streetNear` from loaded tiles. Time phrase from `agoPhrase` / weekday plus part of day.

### Catches

Walk the frames; a rising edge of `caught` starts a catch, a falling edge or `to` ends it. For better precision, use `caughtSince` from the first caught frame as the start time. Count and sum durations.

### Per-day lead

For each of the 7 days, `simulate` at `min(endOfDay, now)` and record `lead`. Steps and distance come from `lastDays(walks, now, 7)`. Mark `caught` if any catch started within the day, `stall` if any stall starts within the day (rest-day wins over shook-off for display).

### Banked

`walked` and `steps` from `lastDays`. `leadChange = simulate(to).lead - simulate(from).lead`. `restEarned` and `restSpent` from `restBank` restricted to the window (filter walks and stalls by time before calling).

## Playback (`src/components/Tape.tsx`, planned)

- A MapLibre instance with the shared style from `loadStyle()`, sources `routes`, `covered`, `it` per `map-style.md`. Fit bounds to all walk points in the window once.
- `requestAnimationFrame` loop maps elapsed ms (0 to 20,000) to a frame index; updates sources at most every 100 ms.
- Overlay: `Noise`, scanlines, tape label "WK 48 · 23 NOV to 29 NOV" style (no em dash; use "to"), running timestamp, REC dot, play or pause on tap, a 7-segment day scrubber.
- Lead chart: SVG, 7 bars of `leadAtEnd`, catch and stall markers, current day highlighted, `<title>` and a visually hidden list for screen readers.
- Calm mode: no noise or scanlines, `--it` tokens, neutral copy.
- Reduced motion: no autoplay; show final frame and let the scrubber step day by day.

## Error handling

- No walks in window: `frames` still computed (all zeros), component shows the quiet-week card.
- All walks manual: no map positions; hide the map and show only chart and stats.
- Style load fails: chart and stats still render; map area shows noise only.
- Very large histories: `buildTape` runs in under 50 ms for 2,000 walks; if slower, memoise by `walks.length`, `stalls.length` and day.

## Testing strategy

- Unit tests (planned) in `src/lib/__tests__/tape.test.ts` against `seedDemo(now)`: 7 days, the rest day shows a catch, `closest` is defined or `catches.count >= 1`, `leadChange` matches two direct `simulate` calls, frames are monotone in `itDist`.
- Property (planned, fast-check): for random walk sets, `frames[i].itDist` is non-decreasing and `frames[i].lead >= 0` (reuses follower-engine generators).
- Manual: Playwright MCP at 390 px in demo mode, open the tape from history, check autoplay length, pause, scrubber, calm mode and reduced motion.
