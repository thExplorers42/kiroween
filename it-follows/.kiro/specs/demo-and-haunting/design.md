# Design: demo and haunting

## Overview

The haunting layer reads `FollowerState` from follower-engine and turns it into words, sound, colour and the occasional overlay. The demo layer produces `AppData` and moves a virtual clock. Both sit on top of the same pure functions; nothing here changes how It moves.

```
AppData ─► buildTrail ─► simulate(now = Date.now() + clockOffset) ─► FollowerState
                                                     │
          ┌──────────────────────┬───────────────────┼──────────────────┬────────────────┐
          ▼                      ▼                   ▼                  ▼                ▼
   whereLine / etaLine     proximity / bpmFor    Glimpse            Caught         MapView markers
   (src/lib/copy.ts)       (Heartbeat.tsx)       (Glimpse.tsx)      (Caught.tsx)   (MapView.tsx)
```

## Components and files

| File | Status | Role |
|---|---|---|
| `src/lib/demo.ts` | exists | `ROUTES`, `traceFor`, `seedDemo`, `DEMO_LIVE_ROUTE = 'blackford'` |
| `src/data/edinburgh-routes.json` | exists | 8 routes routed once with OSRM foot profile |
| `src/lib/copy.ts` | exists | `whereLine`, `etaLine` with calm variants |
| `src/lib/stats.ts` | exists | `whenPhrase`, `agoPhrase`, `restBank` |
| `src/lib/mapStyle.ts` | exists | night palette over OpenFreeMap dark, `streetNear` from loaded tiles |
| `src/components/Today.tsx` | exists | lead card, heartbeat, map focus chips, "Last seen" glimpse chip |
| `src/components/Heartbeat.tsx` | exists | canvas trace, Web Audio thump, `proximity`, `bpmFor` |
| `src/components/Glimpse.tsx` | exists | pitched label-free map at Its point with `Noise`, timestamp, REC |
| `src/components/Noise.tsx` | exists | VHS noise canvas |
| `src/components/Caught.tsx` | exists | caught overlay, `alertdialog`, Escape to close |
| `src/components/MapView.tsx` | exists | routes, covered trail, It and you markers |
| `src/components/DemoControls.tsx` | planned | skip time, simulate walk, reset demo |
| `src/hooks/useRecorder.ts` | exists | `startSimulated` plays back `blackford` at 90x |

## Demo seed

`seedDemo(now)` builds on `emptyData('demo')`, sets `paceMPerDay = 4200`, then follows `PLAN`:

| Day | Local hour | Route |
|---|---|---|
| -6 | 07:36 | oldtown |
| -5 | 18:12 | meadows |
| -4 | 12:24 | dean |
| -4 | 20:06 | canal |
| -3 | rest | none |
| -2 | 08:15 | arthur |
| -1 | 17:42 | leith |
| today | ends about 3.2 h before now | newtown |

Each walk is produced by `traceFor(coords, start, seed)`: walk the route at 1.35 m/s times a random factor in [0.9, 1.1] per segment, with about 1 m of jitter, using a seeded LCG so the output is deterministic for a given `now`. Steps are `distance / stride` times a factor in [0.96, 1.04]. Before each walk is appended, `shakeOffFor` is applied with the walks so far, exactly as the recorder would. The existing test asserts: 7 walks, at least one catch, not caught now, exactly one zero-step day in the last 7, streak of at least 2 at goal 1.

## Demo clock

`now = Date.now() + data.clockOffset`. Skip buttons add a fixed amount to `clockOffset` and save. The simulated walk calls `advanceClock(TICK * SPEED)` every 100 ms with `SPEED = 90`, so roughly 50 minutes of walking plays in about 35 seconds while It moves 90 times faster too. Reset calls `seedDemo(Date.now())`, which sets `clockOffset = 0`.

## Personal copy

`whereLine` picks the walk It is on via `itPoint.walkIndex`, names the street from `streetNear(map, lonLat, 45)` (vector tile features from the `transportation_name` source layer, no network), and the day from `agoPhrase(walk.start, now)`. `etaLine` uses `whenPhrase(now + eta, now)`: minutes under 90 min, hours under 5 h, then "tonight", "tomorrow morning", "Thursday evening", or "in N days". Each line has a calm variant chosen by the `calm` flag.

## Heartbeat

```
proximity(eta, caught) = caught ? 1 : clamp(1 - log10(1 + hours) / log10(49), 0, 1)
bpmFor(p, calm)        = calm ? 58 + 8p : 58 + 92p
```

At 48 h ETA the meter rests at 58 BPM; at 1 h it is about 141 BPM. The canvas draws a PQRST-like trace from a sum of Gaussians; amplitude grows with proximity. Sound is a pair of short low sine thumps per beat through a shared `AudioContext`, created lazily so it only starts after a gesture.

## Glimpse

A second MapLibre instance with the same style minus symbol layers (a camera does not see street names), centred on Its point at zoom 18.6, pitch 70, bearing `heading + 180` so the camera looks back along the trail at It. Without reduced motion, the camera drifts slowly (`easeTo` over 7 s). The overlay adds `Noise`, scanlines, a `MON DD YYYY` date and a running `HH:MM:SS` time, and REC. Automatic glimpses (planned in App) are gated by `settings.glimpses`, `!calm`, `!caught`, `!offMap`, and `now - lastGlimpseAt >= 6 h`.

## Caught overlay

Shown when `state.catches` exceeds the last acknowledged count (stored with the data so it shows once per catch). Uses `role="alertdialog"`, `aria-modal`, focuses the primary button on open, closes on Escape. Copy says It is standing where you stopped, that nothing is lost, and that 1 km in one go loses it. Calm variant: "It caught up with you." with no noise or scanlines.

## Calm mode

One flag, `settings.calm`. CSS: root gets a calm class or attribute that swaps the `--it` tokens to violet-grey and desaturates the map. Components: no glimpses, sound muted, `bpmFor` uses the gentle range, copy uses calm variants. The simulation is untouched.

## Error handling

- Style fetch fails (offline): `loadStyle` clears its cache so the next attempt retries; the lead card and history still work without a map.
- Glimpse with no tiles: the overlay shows noise and timestamp over a dark frame and can be closed.
- `AudioContext` blocked: thump catches and stays silent.
- Demo data corrupted in storage: `load('demo')` returns null and the app re-seeds.

## Testing strategy

- Existing demo seed test in `src/lib/__tests__/follower.test.ts`.
- Unit tests (planned) for `whenPhrase` and `agoPhrase` at boundaries (89 vs 91 minutes, midnight, 6 vs 7 days) and for `whereLine` and `etaLine` in calm and normal mode, asserting no em dash appears in any output.
- Unit tests (planned) for `proximity` and `bpmFor` (monotone in ETA, 58 at 48 h, max when caught).
- Manual walk-through with the Playwright MCP server at 390 px: demo loads, skip +1 day moves It, simulate walk extends the lead, caught overlay appears after enough skipping, calm mode removes red and glimpses, reduced motion stops animation.
