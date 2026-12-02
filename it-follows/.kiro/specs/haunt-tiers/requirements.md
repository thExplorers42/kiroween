# Requirements Document

## Revision: sodium brutalism

The UI was redesigned while this spec was first written (see `.kiro/steering/design-system.md`, look target `docs/look-target/frames.png`). This revision changes the spec to match.

- There are no lavender or violet tokens. Calm and off keep the medium: one amber wavelength, with It in `--cold` (`#c7cdd1`). `src/index.css` already sets `--glow: none` for `.app.tier-calm` and `.app.tier-off`, stops all animation under `.app.tier-off`, and has a `prefers-reduced-motion` block. The tiers add no colour overrides.
- Ladder step 3 is "lamps out", not a red vignette. A black gradient fills the existing `.map-edge` element in `MapView.tsx`, on the side It is coming from, when ETA is under 12 hours. Full tier only. A visually hidden sentence says the same.
- Ladder step 2 is a faint second heartbeat drawn in `--cold`, fading in as ETA falls from 36 hours to 12 hours.
- The Haunt control is the `.seg` segmented control (`.seg`, `.seg button[aria-checked]`, `.seg-note`), replacing the Calm mode toggle in `SettingsView.tsx`.
- `scripts/ui-check.mjs` checks the new tokens (`--sod`, `--hot`, `--mid`, `--cold`, `--on-sod` on `--k`, `--k2`, `--k3`, `--sod`, `--hot`).

## Introduction

It Follows has one effects switch today: the "Calm mode" toggle (`settings.calm`). The haunted-ui skill and the design-system steering file require three effects tiers (full, calm, off), chosen in Settings under the name "Haunt", remembered per device, and applied automatically when the device asks for less motion. They also define an escalation ladder. The app implements the proximity change, the dark numeral near the end, and the caught screen. Steps 2 and 3 are missing.

This feature does two things.

1. It replaces the Calm mode toggle with a three-tier Haunt setting. A new `src/lib/tier.ts` resolves, stores and exposes the tier. The root element carries the tier as a class and as `data-tier` on `html`. Calm drops glow, sound, footage and the escalation effects. Off also drops all motion.
2. It adds the two missing ladder steps: the cold echo heartbeat (step 2) and the lamps-out map edge with its text equivalent (step 3).

Nothing here changes the follower simulation, the stored walk data, or the network behaviour of the app. `scripts/ui-check.mjs` expects `src/lib/tier.ts` and must pass when this feature is done.

## Glossary

- **App**: The It Follows web app, including the shell in `src/App.tsx`.
- **Follower**: The thing the product calls "It". Its position is derived from timestamps by `src/lib/follower.ts`.
- **Haunt_Tier**: One of the strings `full`, `calm` or `off`.
- **Tier_Module**: `src/lib/tier.ts`. It resolves, loads, saves and describes the Haunt_Tier. Its pure functions take plain values. Its impure edges read `localStorage`, `matchMedia` and `navigator.hardwareConcurrency`.
- **Tier_Store_Key**: The `localStorage` key `itfollows:tier`. It holds the Haunt_Tier the user chose on this device. It is not part of `AppData` and not part of exports.
- **Auto_Tier**: The Haunt_Tier the Tier_Module computes when the Tier_Store_Key holds no valid value.
- **Reduced_Signals**: Any of: `prefers-reduced-motion: reduce` matches, `prefers-contrast: more` matches, or `navigator.hardwareConcurrency` is a number less than or equal to 4.
- **Effective_Calm**: The boolean `tier !== 'full'`. The App passes it wherever components and `src/lib/copy.ts` read `settings.calm`.
- **Motion_Off**: `motionOff(tier, reducedMotion)`. True when the Haunt_Tier is `off` or `prefers-reduced-motion: reduce` matches.
- **Settings_View**: `src/components/SettingsView.tsx`.
- **Haunt_Control**: The `.seg` segmented control labelled "Haunt" with the options Full, Calm and Off.
- **Heartbeat_Meter**: `src/components/Heartbeat.tsx`.
- **Echo_Trace**: A second, fainter copy of the heartbeat trace in `--cold`, trailing the main trace.
- **Echo_Strength**: A number from 0 to 1 computed from ETA. It is 0 at or above 36 hours, 1 at or below 12 hours, and linear between.
- **Map_Edge**: The existing `.map-edge` element inside `.map-wrap` in `MapView.tsx`.
- **Lamps_Out**: A black gradient painted in the Map_Edge, anchored on the side of the map facing the Follower.
- **Approach_Direction**: The compass bearing, in degrees clockwise from north, from the user's last point to the Follower's point, from `bearing` in `src/lib/geo.ts`.
- **Approach_Sector**: One of eight 45-degree compass sectors (N, NE, E, SE, S, SW, W, NW) centred on those bearings.
- **Approach_Text**: A sentence naming the Approach_Sector, in a visually hidden `role="status"` element (`.sr-only`).
- **UI_Check**: `scripts/ui-check.mjs`.
- **Shared_Clock**: App time, `Date.now() + data.clockOffset`, held in the App shell.

## Requirements

### Requirement 1: Resolve and persist the Haunt_Tier

**User Story:** As a user, I want the app to start at the right level of haunting for my device and remember my choice, so that I do not have to configure it each visit.

#### Acceptance Criteria

1. WHEN the Tier_Store_Key holds `full`, `calm` or `off`, THE Tier_Module SHALL return that value as the Haunt_Tier.
2. IF the Tier_Store_Key holds any other value, or `localStorage` throws, THEN THE Tier_Module SHALL ignore it and return the Auto_Tier.
3. WHEN there is no valid stored value AND any Reduced_Signal is present, THE Tier_Module SHALL compute the Auto_Tier as `off`.
4. WHEN there is no valid stored value AND no Reduced_Signal is present AND the saved `settings.calm` for the current mode is `true`, THE Tier_Module SHALL compute the Auto_Tier as `calm`.
5. WHEN there is no valid stored value AND no Reduced_Signal is present AND `settings.calm` is not `true`, THE Tier_Module SHALL compute the Auto_Tier as `full`.
6. WHEN `navigator.hardwareConcurrency` is undefined, THE Tier_Module SHALL treat the low-power Reduced_Signal as absent.
7. WHEN the user selects a Haunt_Tier in the Haunt_Control, THE App SHALL write that value to the Tier_Store_Key.
8. THE App SHALL write the Tier_Store_Key only in response to a user selection, so that the Auto_Tier and the calm migration are recomputed on each load until the user chooses.
9. IF the Tier_Store_Key cannot be written, THEN THE App SHALL keep the selected Haunt_Tier in memory for the session and show no error.
10. WHILE no valid Tier_Store_Key value exists, WHEN the `prefers-reduced-motion` or `prefers-contrast` media query changes, THE App SHALL recompute the Auto_Tier and apply it without a reload.
11. THE Tier_Module SHALL expose resolution as pure functions of the stored value, the Reduced_Signals and the migrated calm flag.
12. THE Tier_Module SHALL reference `prefers-reduced-motion`, `prefers-contrast` and `hardwareConcurrency` by those names, because UI_Check searches the file for them.
13. THE Tier_Module SHALL report why an Auto_Tier was chosen (`signal`, `calm-migration` or none), so Settings can say so.

### Requirement 2: Replace the Calm mode toggle with the Haunt control

**User Story:** As a user, I want to pick Full, Calm or Off and understand what each does, so that I can choose the amount of horror I want.

#### Acceptance Criteria

1. THE Settings_View SHALL NOT show the "Calm mode" toggle.
2. THE Settings_View SHALL show the Haunt_Control in the "Feel" section as a `.seg` element with `role="radiogroup"`, an accessible name "Haunt", and three `role="radio"` buttons: Full, Calm, Off.
3. THE Haunt_Control SHALL show below the segments, in a `.seg-note`, one line describing the selected option: Full is "Footage, a second heartbeat, and the lamps going out on the map edge when It is close."; Calm is "The same chase under the same lamps. No glow, sound, footage or dark map edge."; Off is "Calm with no motion at all."
4. THE Haunt_Control SHALL mark the active option with `aria-checked="true"`, which the existing `.seg button[aria-checked='true']` style shows as an amber slab.
5. THE Haunt_Control SHALL give each option a touch target at least 44 px high and wide at 390 px.
6. WHEN the user selects an option, THE App SHALL apply it in the same render pass, without a reload.
7. THE Haunt_Control SHALL support arrow keys to move between options, with a roving tabindex, and Space or Enter to select.
8. WHILE the Haunt_Tier is `calm` or `off`, THE Settings_View SHALL show the "Heartbeat sound" and "Glimpses" toggles as off and unavailable for change.
9. WHERE the Auto_Tier was chosen because of a Reduced_Signal, THE Haunt_Control SHALL show a second `.seg-note` line: "Off was picked for your device. You can change it."
10. THE Settings_View copy SHALL follow `design-tone.md`: sentence case, no em dashes, no exclamation marks.

### Requirement 3: Apply the tier to the app root and effective calm

**User Story:** As a user who ignores the horror layer, I want the tier to switch every existing calm behaviour, so that Calm and Off feel consistent everywhere.

#### Acceptance Criteria

1. THE App SHALL put exactly one of `tier-full`, `tier-calm`, `tier-off` on the root element with the class `app`, replacing the class derived from `settings.calm`.
2. THE App SHALL set `data-tier` on the `html` element to the current Haunt_Tier.
3. WHEN the Haunt_Tier changes, THE App SHALL update the root class and `data-tier` in the same commit.
4. THE App SHALL derive Effective_Calm as `tier !== 'full'` and pass it to Map_View, Recording, Today, Walks, Caught, Tape and the `src/lib/copy.ts` helpers in place of the stored `settings.calm`.
5. THE App SHALL derive Effective_Calm at render time and SHALL NOT write it back to `settings.calm`.
6. WHILE the Haunt_Tier is `calm` or `off`, THE App SHALL NOT open glimpses automatically and Today SHALL NOT offer "Last seen".
7. WHEN the demo is reset or re-seeded, THE App SHALL keep the Haunt_Tier, because it is not part of `AppData`.
8. WHEN the user exports data, THE Settings_View SHALL leave the Haunt_Tier out of the JSON.
9. WHEN the user deletes all data, THE App SHALL keep the Tier_Store_Key.

### Requirement 4: Calm and off styling

**User Story:** As a user who picked Calm or Off, I want the screens to keep the same look, so that I still enjoy a good step tracker.

#### Acceptance Criteria

1. THE stylesheet SHALL keep the sodium palette in all three tiers: the `.app.tier-calm` and `.app.tier-off` rules SHALL NOT override any colour token and SHALL NOT introduce lavender, violet or any new hue.
2. THE stylesheet SHALL set `--glow: none` for `.app.tier-calm` and `.app.tier-off`.
3. WHILE the root has `tier-off`, THE stylesheet SHALL set `animation: none` and `transition: none` on every element inside the root.
4. WHILE the root has `tier-off` or `tier-calm`, THE stylesheet SHALL hide the noise canvas with `display: none`; WHILE `tier-off`, it SHALL also hide the scanlines.
5. THE stylesheet SHALL contain an `@media (prefers-reduced-motion: reduce)` block that shortens animations and transitions and shows `.it-ring` as a static halo, so the preference works before React sets the class.
6. WHILE the root has `tier-off`, THE stylesheet SHALL show `.it-ring` as the same static halo.
7. THE stylesheet SHALL keep every infinite animation named blink, flash or flicker at a cycle of 0.34 s or longer.
8. UI_Check SHALL verify these rules (no colour overrides, `--glow: none`, off stops animation) in addition to contrast.

### Requirement 5: Motion_Off across components

**User Story:** As a user sensitive to motion, I want every animated surface to stop moving in Off, so that nothing on screen drifts, pulses or fades unexpectedly.

#### Acceptance Criteria

1. THE Tier_Module SHALL export `motionOff(tier, reducedMotion)`, true when the tier is `off` or `reducedMotion` is true.
2. WHILE Motion_Off is true, THE Heartbeat_Meter SHALL draw one static trace at the current BPM and amplitude and SHALL NOT start an animation frame loop.
3. WHILE Motion_Off is true, Noise SHALL draw one still frame and SHALL NOT start an animation frame loop.
4. WHILE Motion_Off is true, Glimpse SHALL skip the camera drift.
5. WHILE Motion_Off is true, Tape SHALL show the final frame without auto-playing.
6. WHILE Motion_Off is true, Map_View SHALL use a duration of 0 for `flyTo`, `fitBounds` and live follow.
7. WHEN the Haunt_Tier changes while a component is mounted, THE component SHALL switch between animated and static rendering without remounting the map.
8. THE components in this requirement SHALL receive Motion_Off as a prop and SHALL NOT call `matchMedia` for reduced motion themselves.
9. WHILE the Haunt_Tier is `calm`, THE Heartbeat_Meter SHALL keep animating at the calm BPM, without noise jitter, glow or sound.

### Requirement 6: Cold echo heartbeat (ladder step 2)

**User Story:** As a user, I want a faint second heartbeat to appear as It nears, so that I feel something is off before the app tells me.

#### Acceptance Criteria

1. THE App SHALL compute Echo_Strength with a pure function of ETA in milliseconds: 0 at or above 36 hours, 1 at or below 12 hours, `(36 h - eta) / 24 h` between, NaN and Infinity treated as 0.
2. WHERE the Haunt_Tier is `full`, WHILE Echo_Strength is greater than 0, THE Heartbeat_Meter SHALL draw the Echo_Trace with the same beat shape and BPM as the main trace.
3. THE Echo_Trace SHALL trail the main trace by 0.18 of a beat period.
4. THE Echo_Trace SHALL be drawn in `--cold` (read from the computed style, so it follows the token), at an opacity of Echo_Strength multiplied by 0.35, with no glow.
5. WHILE the Haunt_Tier is `calm` or `off`, THE Heartbeat_Meter SHALL draw no Echo_Trace.
6. WHILE Motion_Off is true in the `full` tier, THE Heartbeat_Meter SHALL draw the Echo_Trace as part of its single static frame.
7. THE Echo_Trace SHALL NOT change the main trace, the BPM read-out or the meter's accessible name, and SHALL play no extra sound.
8. THE Echo_Trace SHALL stay `aria-hidden`, because proximity is already in the lead and ETA text.
9. Echo_Strength SHALL change continuously with ETA and SHALL NOT switch on in a single step.

### Requirement 7: Lamps out on the map edge (ladder step 3)

**User Story:** As a user, I want the edge of the map to go dark on the side It is coming from, so that I can see which way It is approaching without reading a number.

#### Acceptance Criteria

1. THE App SHALL compute Approach_Direction from the user's last point (the live position while recording, otherwise the last point of the last walk) to the Follower's point, using `bearing`.
2. THE App SHALL compute the Approach_Sector with a pure function that maps every finite bearing, including negative values and values of 360 or more, to exactly one sector, and NaN to none.
3. WHERE the Haunt_Tier is `full`, WHILE ETA from the Shared_Clock is under 12 hours AND the Follower is not caught AND the Follower is on the map AND the user's last point exists AND the bearing is not NaN, THE Map_View SHALL show Lamps_Out.
4. Lamps_Out SHALL be a black gradient inside the existing `.map-edge` element, centred on the map edge facing the Approach_Direction, with north at the top.
5. Lamps_Out SHALL NOT use red or any other hue. THE gradient colour SHALL be black.
6. THE `.map-edge` opacity SHALL grow linearly from 0 at an ETA of 12 hours to 0.85 at an ETA of 0, and SHALL NOT exceed 0.85.
7. THE `.map-edge` element SHALL keep `pointer-events: none` and sit under the panel, so no text or control sits beneath the gradient.
8. WHILE Lamps_Out is shown, THE Map_View SHALL expose the Approach_Text, "It is coming from the north-east." for the matching sector, in an `.sr-only` element with `role="status"`.
9. THE Approach_Text SHALL change only when the Approach_Sector changes or Lamps_Out appears or disappears, and SHALL be empty when Lamps_Out is hidden.
10. WHILE the Haunt_Tier is `calm` or `off`, THE Map_View SHALL show no Lamps_Out and the App SHALL expose no Approach_Text.
11. IF the Follower is caught, off the map, or the user has no last point, THEN THE Map_View SHALL show no Lamps_Out and THE App SHALL expose no Approach_Text.
12. Lamps_Out SHALL use the existing 1.2 s opacity transition of `.map-edge`, which `tier-off` and `prefers-reduced-motion` already remove, and SHALL NOT pulse or animate once shown.
13. THE App SHALL compute this state from the Shared_Clock and SHALL NOT call `Date.now()` directly.
14. The existing `.app.tier-full.lvl-near .map-edge` rule SHALL be removed, because the new state replaces it.

### Requirement 8: Tests and quality gates

**User Story:** As a maintainer, I want the new logic covered by tests and the UI checks passing, so that the tiers do not regress.

#### Acceptance Criteria

1. Vitest tests in `src/lib/__tests__/` SHALL cover tier resolution for every combination of stored value (valid, invalid, absent), each Reduced_Signal alone and none, and the migrated calm flag.
2. A test SHALL show that `localStorage` throwing on read or write leaves resolution working and `saveTier` silent.
3. Tests SHALL cover Echo_Strength at 12 h, 24 h, 36 h, below 12 h, above 36 h, NaN and Infinity.
4. Tests SHALL cover the Approach_Sector at the eight centre bearings, the eight boundaries (22.5 degrees and its 45-degree multiples), -90 and 450.
5. Tests SHALL cover the vignette state: ETA of 12 h (hidden), just under 12 h (shown, near-zero opacity), 0 or caught (hidden), off-map (hidden), `calm` and `off` (hidden).
6. fast-check properties SHALL hold for: reduced-signal detection, tier priority, Effective_Calm, motionOff, Echo_Strength (range, endpoints, monotone), Approach_Sector (total, periodic), vignette visibility gating, and vignette opacity (range, monotone non-increasing in ETA).
7. Component tests SHALL cover the Haunt_Control, the Map_Edge and its status text, Heartbeat echo drawing, and Noise still mode.
8. WHEN `node scripts/ui-check.mjs` runs, it SHALL exit 0 using the new tokens: `--sod`, `--hot`, `--mid` on `--k`, `--k2`, `--k3`; `--cold` on `--k`; `--on-sod` on `--sod` and `--hot`; touch targets include `.seg button`.
9. `npx tsc -b`, `npm run build`, `npm run lint` and `npx vitest run` SHALL pass, including the existing follower and GPX tests.

### Requirement 9: Privacy and constraints

**User Story:** As a user, I want the new feature to keep my location data on my device, so that the haunting costs me no privacy.

#### Acceptance Criteria

1. THE App SHALL make no new network request for this feature.
2. THE Tier_Module SHALL store only `full`, `calm` or `off` under the Tier_Store_Key.
3. THE steering files `tech.md` and `privacy.md` SHALL list `itfollows:tier` next to the other `localStorage` keys, and `structure.md` SHALL list the new lib files.
4. New logic for tier resolution, Echo_Strength, Approach_Sector and vignette state SHALL live in `src/lib` as pure functions with no React imports.
5. New and changed components SHALL use named exports and `import type`.
6. New and changed components SHALL use CSS custom properties for colour, apart from map line colours in `MapView.tsx`.
7. THE App SHALL show the lead number, where-line, ETA, buttons and forms in all three tiers with no haunt effect drawn over them.
