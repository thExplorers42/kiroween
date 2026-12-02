# Design Document

## Revision: sodium brutalism

The UI was redesigned (sodium brutalism, `.kiro/steering/design-system.md`) after the first draft of this design. Changes from that draft:

| First draft | Now |
|---|---|
| `.app.tier-calm` and `.app.tier-off` override tokens with lavender (`--it`, `--it-hot`, `--you`) | No colour overrides. Both set `--glow: none`. Off also stops all animation. `src/index.css` already has these rules. |
| Ladder step 3 is a red vignette, `.map-edge-vignette`, `var(--it)` | Ladder step 3 is "lamps out": a black gradient painted into the existing `.map-edge` element, toward the side It is coming from |
| Echo heartbeat keyed on `proximity()` between 0.33 and 0.66, red-adjacent | Echo drawn in `--cold`, keyed on ETA from 36 h down to 12 h |
| Haunt control is `.haunt-option` buttons | Haunt control is the `.seg` segmented control with `.seg-note` |
| `scripts/ui-check.mjs` checks `bone`, `panel`, `muted`, `you`, `it-hot`, `on-you`, `on-it` | It checks `--sod`, `--hot`, `--mid`, `--cold`, `--on-sod` and tier rules |
| `.app.tier-full.lvl-near .map-edge` shows the edge at a fixed proximity | Removed. The ETA-driven state replaces it |

## Overview

The single `settings.calm` boolean becomes a three-value Haunt_Tier (`full`, `calm`, `off`) resolved by a pure module, `src/lib/tier.ts`, and chosen in Settings through a `.seg` control. The tier drives a root class, `data-tier` on `html`, an Effective_Calm boolean passed to the components that already branch on `calm`, and the two missing ladder steps: the cold echo heartbeat and lamps out on the map edge.

Nothing touches `follower.ts`, `AppData` or the network. The tier lives under its own `localStorage` key, outside `AppData`, so export, import, wipe and demo reset leave it alone (Requirements 3.7 to 3.9, 9.1, 9.2).

```mermaid
flowchart TD
    subgraph lib["src/lib (pure)"]
        T["tier.ts: resolveTier, autoReason, effectiveCalm, motionOff"]
        A["approach.ts: approachSector, approachText, sectorAnchor"]
        L["ladder.ts: echoStrength, echoOpacity, vignetteVisible, vignetteOpacity"]
    end
    subgraph edges["tier.ts impure edges"]
        LS["loadStoredTier / saveTier (localStorage)"]
        SIG["readSignals / watchSignals (matchMedia, hardwareConcurrency)"]
    end
    App["App.tsx"] --> T
    LS --> App
    SIG --> App
    App -->|"tier, calm, motionOff"| Components
    App -->|"bearing(you, It) + eta"| A
    App --> L
    L -->|"echo strength"| Heartbeat
    L -->|"opacity, sector, text"| MapView
```

### Why three small modules

- `tier.ts` is a per-device UI preference with its own key and browser APIs. `follower.ts` stays pure simulation.
- `approach.ts` maps a bearing to a compass sector, a sentence and an edge anchor. No React, no MapLibre.
- `ladder.ts` holds the numbers of the escalation ladder (36 h, 12 h, 0.35, 0.85) so tests and components share them.

`structure.md` says browser APIs in `src/lib` live only in `store.ts`, `steps.ts` and `mapStyle.ts`. `tier.ts` joins that list (impure edges at the bottom of the file, Requirement 9.3). `approach.ts` and `ladder.ts` have no browser APIs.

## Components and interfaces

### `src/lib/tier.ts`

```ts
export type HauntTier = 'full' | 'calm' | 'off';
export type AutoReason = 'signal' | 'calm-migration';
export interface ReducedSignals { reducedMotion: boolean; increasedContrast: boolean; lowPower: boolean }

export function detectReducedSignals(reducedMotion: boolean, increasedContrast: boolean, hardwareConcurrency: number | undefined): ReducedSignals;
export function parseTier(stored: unknown): HauntTier | null;
export function resolveTier(stored: string | null, signals: ReducedSignals, legacyCalm: boolean): HauntTier;
export function autoReason(stored: string | null, signals: ReducedSignals, legacyCalm: boolean): AutoReason | null;
export function effectiveCalm(tier: HauntTier): boolean;
export function motionOff(tier: HauntTier, reducedMotion: boolean): boolean;

// impure edges
export function loadStoredTier(): string | null;
export function saveTier(tier: HauntTier): void;
export function readSignals(): ReducedSignals;               // prefers-reduced-motion, prefers-contrast, hardwareConcurrency
export function watchSignals(cb: (s: ReducedSignals) => void): () => void;
```

`resolveTier`: a valid stored value wins; otherwise any signal gives `off`; otherwise `legacyCalm` gives `calm`; otherwise `full` (Requirements 1.1 to 1.5). `lowPower` is true only for a number at most 4 (1.6). `autoReason` is `signal`, `calm-migration` or null when a valid stored value exists or nothing triggered (1.13). `watchSignals` feature-detects `matchMedia` and listens to the two media queries (1.10). `loadStoredTier` and `saveTier` wrap `localStorage` in try and catch (1.2, 1.9). The literal names `prefers-reduced-motion`, `prefers-contrast` and `hardwareConcurrency` appear in the file (1.12).

### `src/lib/approach.ts`

```ts
export type Sector = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
export function approachSector(bearingDeg: number): Sector | null;   // NaN -> null; ties round clockwise
export function approachText(sector: Sector): string;               // "It is coming from the north-east."
export function sectorAnchor(sector: Sector): { x: number; y: number }; // percent of the map box, north is y 0
```

`approachSector` normalises with `((b % 360) + 360) % 360`, then `Math.floor((b + 22.5) / 45) % 8` (7.2). Infinity returns null as well.

### `src/lib/ladder.ts`

```ts
export const ECHO_FAR_MS = 36 * 3_600_000;
export const LAMPS_OUT_MS = 12 * 3_600_000;
export const LAMPS_OUT_MAX = 0.85;
export const ECHO_MAX_ALPHA = 0.35;

export function echoStrength(etaMs: number): number;   // 0 at >= 36 h or NaN or Infinity, 1 at <= 12 h, linear between
export function echoOpacity(strength: number): number; // strength * 0.35, clamped
export interface VignetteInput { tier: HauntTier; etaMs: number; caught: boolean; onMap: boolean; hasUserPoint: boolean; bearingDeg: number }
export function vignetteVisible(i: VignetteInput): boolean;
export function vignetteOpacity(etaMs: number): number; // 0 at >= 12 h, 0.85 at <= 0, linear, clamped
```

`echoStrength` is a function of ETA, not of `proximity()`, so the ladder bands in `design-system.md` (12 to 36 h) hold exactly (6.1, 6.9). `vignetteVisible` is a hard gate (7.3, 7.10, 7.11). `vignetteOpacity` is only read when the gate is open (7.6).

### `src/App.tsx`

- `chosen` state: `parseTier(loadStoredTier())`, `signals` state from `readSignals()` kept current with `watchSignals` (1.10).
- `tier = resolveTier(chosen, signals, data.settings.calm)` at render. Because the stored choice is state and the Auto_Tier is derived, the calm migration is recomputed on each load until the user picks (1.8) and follows a mode switch.
- `pickTier(next)`: `saveTier(next)` and `setChosen(next)`. If saving throws, the in-memory choice still applies (1.7, 1.9).
- `calm = effectiveCalm(tier)`. `reduced = signals.reducedMotion`. `off = motionOff(tier, reduced)`.
- Effective settings: `viewSettings = { ...data.settings, calm }`, memoised, given to `Today` and `Walks` (and so to `GpxImport`) in place of `data.settings`. It is never stored (3.4, 3.5). `calm` replaces `data.settings.calm` in `Recording`, `Caught`, `Tape`, `MapView`, the glimpse gate and the shake-off toast.
- Root class `app tier-${tier} ...`. An effect sets `document.documentElement.dataset.tier` (3.1 to 3.3).
- Automatic glimpses and the "Last seen" button need `calm` false (3.6).
- Reset demo and delete keep the tier because nothing in them touches it (3.7, 3.9). Export writes `data`, which has no tier (3.8).
- Lamps-out state: `you = live point ?? last point of last walk`, `bearingDeg = you && itPoint ? bearing(you, itPoint.lonLat) : NaN`, `visible = vignetteVisible({ tier, etaMs: st.eta, caught: st.caught, onMap: !!itPoint && !itPoint.offMap, hasUserPoint: !!you, bearingDeg })`. `st.eta` is computed from the Shared_Clock `now` (7.13).
- `echo = echoStrength(st.eta)` goes to `Today` for the heartbeat.

### `src/components/SettingsView.tsx`

The Calm mode `Toggle` is removed (2.1). A `HauntControl` in the "Feel" group renders:

```tsx
<div className="seg" role="radiogroup" aria-label="Haunt">
  <button role="radio" aria-checked tabIndex={selected ? 0 : -1} ...>Full</button> ...
</div>
<p className="seg-note">{description of selected}</p>
{autoReason === 'signal' && <p className="seg-note">Off was picked for your device. You can change it.</p>}
```

Arrow keys move selection among options (roving tabindex), Space and Enter select (2.7). `.seg button` already has `min-height: 48px` and the amber slab for `aria-checked='true'` (2.4, 2.5). "Heartbeat sound" and "Glimpses" show off and disabled when `tier !== 'full'` (2.8); `Toggle` gains a `disabled` prop. New props: `tier`, `autoReason`, `onTier`. Copy follows `design-tone.md` (2.10). The three description strings are in Requirement 2.3.

### `src/components/Heartbeat.tsx`

New props: `tier`, `echo` (0..1), `motionOff`. Reads `--cold` once from `getComputedStyle(canvas)` with a `#c7cdd1` fallback (6.4). The main trace and read-out are unchanged (6.7). When `tier === 'full'` and `echo > 0`, `draw()` strokes a second path from the same buffer shifted by `0.18` of a beat in samples, `strokeStyle` cold at alpha `echoOpacity(echo)`, `shadowBlur` 0 (6.2 to 6.4). No echo in calm or off (6.5). With `motionOff` it draws one static frame (echo included in full) and starts no frame loop (5.2, 6.6). In calm it keeps animating with no jitter, glow or sound (5.9). The canvas stays `aria-hidden`; no audio is added (6.7, 6.8). `echo` is continuous in ETA (6.9). The inline `matchMedia` call is removed (5.8). Because the effect used to run once, it now reads `motionOff` through a ref and restarts only when `motionOff` flips, so the tier switch needs no remount (5.7).

### `src/components/EdgeVignette.tsx` (new)

Renders the Map_Edge and its status line, replacing the bare `<div className="map-edge">` in `MapView`:

```tsx
<div className="map-edge" aria-hidden="true" style={{ opacity: visible ? opacity : 0, '--ex': `${x}%`, '--ey': `${y}%` }} />
<div className="sr-only" role="status">{visible && sector ? approachText(sector) : ''}</div>
```

CSS (`src/index.css`): `.map-edge { background: radial-gradient(circle farthest-side at var(--ex, 50%) var(--ey, 0%), #000, transparent 85%); }`. The anchor keeps its last value while fading out. The element already has `pointer-events: none` and the 1.2 s transition (7.7, 7.12), and sits inside `.map-wrap`, which is under the panel. The rule `.app.tier-full.lvl-near .map-edge` is deleted (7.14). Colour is black, no hue (7.5). The text changes only when its string changes, so staying inside one sector does not re-announce (7.9).

### `src/components/MapView.tsx`, `Noise.tsx`, `Glimpse.tsx`, `Tape.tsx`

- `MapView` gets `motionOff` and `vignette: { visible, opacity, sector }`. Camera durations use `motionOff ? 0 : 1200` and the live follow `motionOff ? 0 : 600` (5.6). The marker `calm` class uses Effective_Calm, so `--cold` stays the colour.
- `Noise` keeps its `still` prop and no longer calls `matchMedia`. Callers pass `still={motionOff}` (5.3, 5.8).
- `Glimpse` takes `motionOff` and skips the drift `easeTo` (5.4). `Tape` takes `motionOff` and shows the final frame without auto-play (5.5).

### `src/index.css`

Already present: tier-calm and tier-off `--glow: none`, the tier-off animation and transition stop, noise and scanline hiding, the `prefers-reduced-motion` block (4.1 to 4.5). Changes: delete `.app.tier-full.lvl-near .map-edge`; give `.map-edge` its gradient; add `.app.tier-off .it-ring { opacity: 0.4; transform: scale(1.3); }` so the ring is a static halo (4.6); scanlines also hidden in `tier-calm`. Existing `blink` is 2 s (4.7).

### `scripts/ui-check.mjs`

- Rule blocks are found by splitting selector lists, so `.app.tier-calm, .app.tier-off { ... }` is seen.
- Pairs (all three tiers): `--sod`, `--hot`, `--mid` on `--k`, `--k2`, `--k3` at 4.5; `--cold` on `--k` at 4.5; `--cold-dim` on `--k` at 4.5; `--on-sod` on `--sod` and on `--hot` at 4.5.
- Touch targets add `.seg button`, `.cmd`, `.slab`, `.stepper button`.
- Tier rules: the calm and off blocks must set `--glow: none` and no colour token; the off block must stop animation; the reduced-motion block must exist (4.1 to 4.8).

## Data model

No change to `AppData`, `Settings`, `Walk`, `Stall` or `Pt`. `Settings.calm` stays as the migration input to `resolveTier` and is never written by this feature. New state, none of it in `AppData`:

```ts
localStorage['itfollows:tier']: 'full' | 'calm' | 'off' | absent
chosen: HauntTier | null        // App state
signals: ReducedSignals         // App state, from matchMedia
```

## Correctness properties

Each is one fast-check test.

1. **Reduced-signal detection.** `lowPower` is true iff `hardwareConcurrency` is a number at most 4; the other fields pass through. Validates 1.3, 1.6.
2. **Tier priority.** A valid stored value wins; else any signal gives `off`; else `legacyCalm` gives `calm`; else `full`. Validates 1.1 to 1.5.
3. **Effective calm.** `effectiveCalm(t) === (t !== 'full')`. Validates 3.4.
4. **motionOff.** `motionOff(t, r) === (t === 'off' || r)`. Validates 5.1.
5. **Echo strength.** In `[0, 1]`; 0 at or above 36 h; 1 at or below 12 h; linear between; NaN and Infinity give 0; non-increasing in ETA. Validates 6.1, 6.9.
6. **Echo opacity.** `echoOpacity(s) = 0.35 s`, within `[0, 0.35]`. Validates 6.4.
7. **Sector.** Total on finite numbers, periodic by 360, NaN gives null. Validates 7.2.
8. **Approach text.** Matches `It is coming from the <name>.`, no em dash, no exclamation mark. Validates 7.8.
9. **Vignette gating.** Visible iff full tier, ETA under 12 h, not caught, on the map, has a user point and bearing not NaN. Validates 7.3, 7.10, 7.11.
10. **Vignette opacity.** In `[0, 0.85]`; 0 at or above 12 h; 0.85 at or below 0; non-increasing in ETA. Validates 7.6.

## Error handling

- `localStorage` throws on read: `loadStoredTier` returns null and resolution uses the Auto_Tier (1.2). On write: `saveTier` swallows it and the choice stays in memory (1.9).
- A garbage stored value is treated as absent (1.2).
- `matchMedia` missing: `readSignals` reports no signals and `watchSignals` returns a no-op (1.10).
- `hardwareConcurrency` undefined: not low power (1.6).
- User and It on the same point: bearing is NaN, so no Lamps_Out and no text (7.2, 7.11).
- Caught, off the map, or no walks: no Lamps_Out (7.11).
- A tier change while mounted: components read props every render and the map instance is only created in `MapView`'s empty-deps effect, so nothing remounts (5.7).
- Canvas context missing (tests, old browsers): Heartbeat and Noise return early.

## Testing strategy

- Property tests (fast-check, 100 runs or more): `tier.property.test.ts` (1 to 4), `ladder.property.test.ts` (5, 6, 9, 10), `approach.property.test.ts` (7, 8). Covers 8.6.
- Example tests: `tier.test.ts` (resolution table, throwing storage, autoReason; 8.1, 8.2), `approach.test.ts` (centres, boundaries, -90, 450; 8.4), `ladder.test.ts` (echo points, vignette cases; 8.3, 8.5).
- Component tests (Vitest, happy-dom, the `GpxImport.test.tsx` pattern; 8.7): the Haunt_Control (radios, selection, keys, disabled toggles, auto note), `EdgeVignette` (opacity, anchor, status text), `Heartbeat` (echo stroke in cold only in full with ETA in band, none in calm or beyond 36 h, no frame loop when `motionOff`), `Noise` (no frame loop when `still`).
- `node scripts/ui-check.mjs`, `npx tsc -b`, `npm run build`, `npm run lint`, `npx vitest run` (8.8, 8.9).
- Manual: Playwright MCP at 390 px in demo mode, skip time to put ETA under 12 h, check the dark edge side, the three tiers, and the Settings control (9.7).
