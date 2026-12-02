# Implementation Plan: Haunt Tiers

## Overview

TypeScript throughout. Work goes bottom-up: pure logic in `src/lib` (`tier.ts`, `approach.ts`, `ladder.ts`) with tests, then CSS and `scripts/ui-check.mjs`, then component wiring, then component tests, docs and the final gates. The look stays as it is: sodium brutalism, no new hues. See the "Revision: sodium brutalism" notes at the top of `requirements.md` and `design.md`.

Tick a task only when its code exists. `fast-check` is already a dev dependency.

## Tasks

- [x] 1. Tier module
  - [x] 1.1 Implement `src/lib/tier.ts`
    - Pure: `detectReducedSignals`, `parseTier`, `resolveTier`, `autoReason`, `effectiveCalm`, `motionOff`.
    - Impure edges at the bottom: `loadStoredTier`, `saveTier`, `readSignals`, `watchSignals`. `localStorage` access in try and catch.
    - Include the literal names `prefers-reduced-motion`, `prefers-contrast` and `hardwareConcurrency`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 1.13, 5.1, 9.2, 9.4_
  - [x]* 1.2 Property tests in `src/lib/__tests__/tier.property.test.ts`: signal detection, tier priority, Effective_Calm, motionOff
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 3.4, 5.1, 8.6_
  - [x]* 1.3 Example tests in `src/lib/__tests__/tier.test.ts`: full resolution table, `autoReason`, throwing `localStorage`
    - _Requirements: 1.2, 1.9, 1.13, 8.1, 8.2_

- [x] 2. Approach module
  - [x] 2.1 Implement `src/lib/approach.ts`: `approachSector`, `approachText`, `sectorAnchor`
    - _Requirements: 7.2, 7.8, 9.4_
  - [x]* 2.2 Property tests in `src/lib/__tests__/approach.property.test.ts`: sector total and periodic, text form
    - _Requirements: 7.2, 7.8, 8.6_
  - [x]* 2.3 Example tests in `src/lib/__tests__/approach.test.ts`: eight centres, eight boundaries, -90, 450, NaN
    - _Requirements: 7.2, 8.4_

- [x] 3. Ladder module
  - [x] 3.1 Implement `src/lib/ladder.ts`: `echoStrength`, `echoOpacity`, `vignetteVisible`, `vignetteOpacity` and their constants
    - _Requirements: 6.1, 6.4, 6.9, 7.3, 7.6, 7.10, 7.11, 9.4_
  - [x]* 3.2 Property tests in `src/lib/__tests__/ladder.property.test.ts`: echo range, endpoints and monotonicity, echo opacity, vignette gating, vignette opacity range and monotonicity
    - _Requirements: 6.1, 6.4, 6.9, 7.3, 7.6, 7.10, 7.11, 8.6_
  - [x]* 3.3 Example tests in `src/lib/__tests__/ladder.test.ts`: echo at 12, 24, 36 h and beyond; vignette at 12 h, just under, 0, caught, off the map, calm, off
    - _Requirements: 8.3, 8.5_

- [x] 4. Checkpoint: `npx vitest run` passes

- [x] 5. Styles and UI check
  - [x] 5.1 Update `src/index.css`
    - Delete `.app.tier-full.lvl-near .map-edge`. Give `.map-edge` its black radial gradient from `--ex` and `--ey`.
    - Add the static halo for `.it-ring` under `tier-off`. Hide scanlines in `tier-calm` too.
    - Leave the tier blocks free of colour tokens.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 7.4, 7.5, 7.7, 7.12, 7.14_
  - [x] 5.2 Update `scripts/ui-check.mjs` to the new tokens
    - Pairs: `--sod`, `--hot`, `--mid` on `--k`, `--k2`, `--k3`; `--cold` on `--k`; `--on-sod` on `--sod` and `--hot`.
    - Find rules in selector lists. Add `.seg button` and other targets. Check the tier rules.
    - _Requirements: 2.5, 4.1, 4.2, 4.3, 4.5, 4.7, 4.8, 8.8_

- [x] 6. Wire the tier through the components
  - [x] 6.1 `Heartbeat.tsx`: props `tier`, `echo`, `motionOff`; cold echo trace; static frame when `motionOff`; drop `matchMedia`
    - _Requirements: 5.2, 5.7, 5.8, 5.9, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_
  - [x] 6.2 `Noise.tsx`, `Glimpse.tsx`, `Tape.tsx`: take `motionOff`, drop `matchMedia`
    - _Requirements: 5.3, 5.4, 5.5, 5.7, 5.8_
  - [x] 6.3 `EdgeVignette.tsx` and `MapView.tsx`: lamps-out edge, status text, `motionOff` camera durations
    - _Requirements: 5.6, 5.7, 5.8, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 7.12_
  - [x] 6.4 `App.tsx`: tier state, root class, `data-tier`, Effective_Calm, lamps-out state, echo, glimpse gate
    - _Requirements: 1.7, 1.8, 1.9, 1.10, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9, 7.1, 7.3, 7.13, 9.1, 9.7_
  - [x] 6.5 `SettingsView.tsx`: replace the Calm toggle with the `.seg` Haunt control
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 3.8_

- [x] 7. Component tests
  - [x]* 7.1 Haunt control, `EdgeVignette`, `Heartbeat` echo, `Noise` still mode, in `src/components/__tests__/`
    - _Requirements: 2.2, 2.4, 2.6, 2.7, 2.8, 2.9, 5.2, 5.3, 6.2, 6.5, 6.6, 7.7, 7.8, 7.9, 8.7_

- [x] 8. Documentation
  - [x] 8.1 Add `itfollows:tier` to `.kiro/steering/tech.md` and `privacy.md`; list the new files in `structure.md`
    - _Requirements: 9.2, 9.3_

- [x] 9. Final checkpoint
  - Run `node scripts/ui-check.mjs`, `npx vitest run`, `npx tsc -b`, `npm run lint` and `npm run build`. Check 390 px with the Playwright MCP server.
  - _Requirements: 8.8, 8.9, 9.1, 9.5, 9.6_
