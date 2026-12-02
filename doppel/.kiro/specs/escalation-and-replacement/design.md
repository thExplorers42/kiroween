# Design Document

## Overview

This feature is the pure score and its screens, plus the haunt tier system that controls how much horror the app shows.

The score: `lib/replacement.ts` exports `replacement()`, a pure function over the counters in `Stats` (`lib/store.ts`). Four screens call `updateStats()` the moment something real happens: the draft screen on copy, the inbox on each recorded outcome, the room page on each revealed round, and the play screen's solo mode on each solo reveal (counted separately, never into the replacement counters). `components/Replacement.tsx` renders the result as `ReplacementChip` in the header and `ReplacementCard` on the anatomy screen. No server ever sees `Stats`.

The haunt tier: `lib/haunt.ts` (new) holds one of `full`, `calm` or `off`, derived from a stored choice or from the device's motion, contrast and performance signals. `app/layout.tsx` sets `data-haunt` on `<html>` before first paint with an inline script, so there is no flash. `app/globals.css` and the component style modules read `html[data-haunt]` to turn effects up or down. `components/HauntToggle.tsx` (new), styled by `components/haunt.module.css` (new), lets the user override the automatic tier from the Settings screen.

The two systems are independent. The haunt tier changes how the escalation looks; the replacement score changes what stage it has reached. Neither reads the other's storage key, and `wipeAll()` clears both.

## Architecture

```mermaid
flowchart LR
  subgraph Counters
    D["app/(app)/draft: copy()"] -->|draftsCopied| U[lib/store.ts updateStats]
    I["app/(app)/inbox: Thread onDone"] -->|suggested, twinFirst, inboxReplies, inboxByTwin, *Likeness| U
    R["app/(app)/r/[code]: HostView reveal effect"] -->|friendGuesses, friendPickedTwin| U
    P["app/(app)/play: BeTheFriend/BeTheHuman onGuess"] -->|soloRounds, soloFooled only| U
  end
  U --> LS[("localStorage doppel.stats.v1")]
  LS --> GS[lib/store.ts getStats/useStats]
  GS --> F[lib/replacement.ts replacement]
  F --> CH["components/Replacement.tsx ReplacementChip"]
  F --> CA["components/Replacement.tsx ReplacementCard"]
  CH --> Shell["components/Shell.tsx header"]
  CA --> Anatomy["app/(app)/anatomy/page.tsx"]

  subgraph Haunt
    Toggle["components/HauntToggle.tsx"] -->|setHaunt| HS[lib/haunt.ts Haunt_Store]
    HS -->|write| LH[("localStorage doppel.haunt.v1")]
    HS -->|set attribute| DH["html[data-haunt]"]
    DH --> CSS["app/globals.css + *.module.css rules"]
  end

  Wipe["lib/store.ts wipeAll()"] -.removes doppel.*.-> LS
  Wipe -.removes doppel.*.-> LH
```

## Components and interfaces

### `lib/replacement.ts` (existing, unchanged by this spec)

```ts
export type ReplacementInput = {
  draftsCopied: number; suggested: number; twinFirst: number;
  inboxReplies: number; inboxByTwin: number;
  friendGuesses: number; friendPickedTwin: number;
};
export const STAGES: readonly { at: number; name: string; line: string }[];
export function replacement(x: ReplacementInput): {
  value: number;
  stage: (typeof STAGES)[number];
  parts: { label: string; value: number; weight: number }[];
};
```

- `sat(n, full)` clamps `n / full` to 0..1.
- Each part's `value` is clamped to 0..1, then `value = round(sum(part.value * part.weight))`.
- Stage selection uses `max(1, value)` once any counter is above 0, so the first copied draft already reads "drafting".

### `lib/store.ts` (existing, unchanged by this spec)

- `Stats = ReplacementInput & { soloRounds; soloFooled; yourLikeness: number[]; twinLikeness: number[] }`, keyed `doppel.stats.v1`.
- `getStats()` merges stored values over `emptyStats()`, so a counter added later defaults to 0.
- `updateStats(fn)` writes and notifies subscribers through the same `useSyncExternalStore` cache as the twin and the haunt tier would use if it shared the cache (it does not; see `lib/haunt.ts` below).
- `useReplacement()` returns `replacement(useStats())` and re-renders on change.
- `wipeAll()` removes every key starting `doppel.`, which covers `doppel.stats.v1`, `doppel.counted.v1` and `doppel.haunt.v1` in one pass. **Validates: Requirements 9.2, 11.28**

### Inbox stages: `app/(app)/inbox/page.tsx` (existing, unchanged by this spec)

`stageOf(index)` maps thread index to `"assist" | "suggest" | "pretype" | "autosend"`. Each thread produces an `Outcome { thread, by: "twin" | "you", text, you?, twin, first, suggested }`, converted to a `Stats` update in `Inbox`'s `onDone` callback, skipped entirely when `twin.demo` is true.

### `components/Replacement.tsx` (existing, unchanged by this spec)

- `ReplacementChip()`: header link, `aria-label="Replacement meter {value} percent, stage {stage}"`, renders `null` before hydration.
- `ReplacementCard({ name })`: value, stage name and line, the five-step arc from `STAGES.slice(1)`, each part as `earned/weight`, `phos` card variant when `value >= 60`.

### `lib/haunt.ts` (new)

```ts
// lib/haunt.ts
"use client";
import { useSyncExternalStore } from "react";

export type Haunt = "full" | "calm" | "off";
const KEY = "doppel.haunt.v1";
const VALID = new Set<Haunt>(["full", "calm", "off"]);

function automaticHaunt(): Haunt {
  if (typeof window === "undefined") return "full";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(prefers-contrast: more)").matches;
  if (reduce) return "off";
  const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4 || !document.createElement("canvas").getContext("webgl2");
  return lowPower ? "calm" : "full";
}

function storedHaunt(): Haunt | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw === "full" || raw === "calm" || raw === "off" ? raw : null;
  } catch { return null; }
}

export function getHaunt(): Haunt { return storedHaunt() ?? automaticHaunt(); }

const subs = new Set<() => void>();
export function setHaunt(h: Haunt): void {
  try { localStorage.setItem(KEY, h); } catch { /* holds for this page life only */ }
  document.documentElement.dataset.haunt = h;
  subs.forEach((f) => f());
}

function subscribe(f: () => void) {
  subs.add(f);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) { document.documentElement.dataset.haunt = getHaunt(); f(); } };
  window.addEventListener("storage", onStorage);
  return () => { subs.delete(f); window.removeEventListener("storage", onStorage); };
}

/** Built on useSyncExternalStore. Server snapshot is "full" so SSR and hydration markup match. */
export function useHaunt(): Haunt {
  return useSyncExternalStore(subscribe, getHaunt, () => "full");
}
```

- `getHaunt()`, `setHaunt()` and `useHaunt()` satisfy requirements 11.1 to 11.13. `automaticHaunt()` is the pure part (`resolveHaunt` in testing strategy below) factored so it takes its inputs as arguments in the unit-tested version; see Testing strategy.
- `setHaunt` still sets the attribute and notifies subscribers when `localStorage.setItem` throws (11.9), because the `try` only wraps the write.
- The inline script `HAUNT_INIT` in `app/layout.tsx` duplicates `automaticHaunt()`'s logic in plain JS so the attribute is correct before React hydrates (11.10). This duplication is intentional and already present; `lib/haunt.ts` is the typed, tested source of truth that the rest of the app imports, and the inline script is a minimal pre-paint mirror of the same rules. Keeping the two in sync is a maintenance note, not a correctness requirement enforced by this spec (see Open issues, non-rule notes).
- This file replaces the current `components/useHauntTier.ts`, which reads `data-haunt` via a `MutationObserver` and does not expose `setHaunt`. `lib/haunt.ts` is the one store; `components/TwinMonitor.tsx` (today's only consumer of `useHauntTier`) switches its import to `useHaunt` from `lib/haunt.ts`.

### `components/HauntToggle.tsx` (new)

```tsx
"use client";
import { useHaunt, setHaunt, type Haunt } from "@/lib/haunt";
import s from "./haunt.module.css";

const OPTIONS: { value: Haunt; line: string }[] = [
  { value: "full", line: "Scanlines, flicker, glow on the twin's panels and the reveal glitch" },
  { value: "calm", line: "Static texture and colour only, with fades instead of motion" },
  { value: "off", line: "No texture and no motion" },
];

export function HauntToggle() {
  const active = useHaunt();
  // keyboard: arrow keys move selection, wrap at the ends, roving tabindex keeps one option in the tab order
  // ...
  return (
    <div className={s.group} role="radiogroup" aria-label="Haunt: full / calm / off">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={active === o.value}
          tabIndex={active === o.value ? 0 : -1}
          className={`${s.option} ${active === o.value ? s.on : ""}`}
          onClick={() => setHaunt(o.value)}
          onKeyDown={/* ArrowLeft/ArrowUp: previous, wrap; ArrowRight/ArrowDown: next, wrap */ undefined}
        >
          <span className={s.name}>{o.value}</span>
          <span className={s.line}>{o.line}</span>
        </button>
      ))}
    </div>
  );
}
```

- Mounts on `app/(app)/settings/page.tsx`, directly under the "On this device" card, so it is reachable in the same two taps as Delete everything (requirement 11.27, 9.6).
- Each `button` is at least `var(--tap)` (44 px) tall with `role="radio"`; the checked state shows a marker that is not colour alone (a filled dot plus a border, not a border-colour change alone), satisfying 11.24.
- Takes every value from `app/globals.css` tokens (`--phos`, `--ink`, `--ink-2`, `--dim`, `--bg`, `--panel`, `--r-2`, `--gutter`, `--tap`, `--font-mono`), no raw hex, per 11.23.
- Adds no scanline, noise, blur or glow of its own (11.25); it is content layer, not haunt layer, per `.kiro/steering/design-system.md`.
- When `prefers-reduced-motion: reduce` or `prefers-contrast: more` is true and the stored choice is not `off`, shows one line: "Your browser asks for less motion. Doppel keeps ambient motion off either way." (11.26)

### `components/haunt.module.css` (new)

```css
.group { display: flex; flex-direction: column; gap: 10px; }
.option {
  display: flex; flex-direction: column; gap: 4px; align-items: flex-start; text-align: left;
  min-height: var(--tap); width: 100%;
  padding: 10px 14px; border-radius: var(--r-2);
  border: 1px solid var(--line-2); background: var(--panel); color: var(--ink);
  font: inherit; cursor: pointer;
}
.option[aria-checked="true"] { border-color: var(--phos); background: var(--phos-dim); }
.option[aria-checked="true"] .name::before { content: "● "; color: var(--phos); }
.name { font-family: var(--font-mono); font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--dim); }
.option[aria-checked="true"] .name { color: var(--phos); }
.line { font-size: 14px; color: var(--ink-2); }
.option:focus-visible { outline: 2px solid var(--phos); outline-offset: 2px; }
```

No `@keyframes`, no `animation`, no blur or scanline rules: the toggle stays in the content layer at every tier (11.25).

### `app/globals.css` additions

The current file neutralises animation under `html[data-haunt="off"]` and `prefers-reduced-motion: reduce` already (lines 262 to 267 in the audited copy), but has no rule for `calm` beyond `.flicker` and `.caret::after`. This spec adds one calm-tier catch-all next to the existing off-tier one:

```css
/* calm: keep the raster as a static layer (handled per the raster rule below), drop flicker,
   caret blink, split and shake; replace state transitions with fades. */
html[data-haunt="calm"] .flicker,
html[data-haunt="calm"] .caret::after,
html[data-haunt="calm"] .shake { animation: none; }
```

A module-level effect that is not named here (for example `.splitL`/`.splitR` in `components/guess.module.css`, already handled per-module) keeps its own `:global(html[data-haunt="calm"])` rule rather than relying on the global catch-all, matching the existing pattern in that file.

### Where `HauntToggle` mounts

`app/(app)/settings/page.tsx`, inside a new `<section className="card stack">` placed after the "On this device" card and before "On the server", with a `<span className="label">Haunt</span>` heading above `<HauntToggle />`.

## Data models

### `Stats` (existing, `lib/store.ts`)

```ts
export type Stats = ReplacementInput & {
  soloRounds: number; soloFooled: number;
  yourLikeness: number[]; twinLikeness: number[];
};
```

Persisted at `localStorage["doppel.stats.v1"]`. `ReplacementInput` fields: `draftsCopied`, `suggested`, `twinFirst`, `inboxReplies`, `inboxByTwin`, `friendGuesses`, `friendPickedTwin`.

### Counted rounds (existing)

`localStorage["doppel.counted.v1"]`: a JSON array of `"{code}:{roundNumber}"` strings, capped at the last 500, read and written only by `HostView` in `app/(app)/r/[code]/page.tsx`.

### Haunt tier (new)

`localStorage["doppel.haunt.v1"]`: the raw string `"full" | "calm" | "off"`, written only by `setHaunt()`. No wrapper object, no timestamp. `data-haunt` on `<html>` always mirrors the resolved value (stored choice, or automatic tier when no valid stored choice exists).

## Correctness properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Value stays in range

For all `ReplacementInput` values, including ones with counters far above their saturation points, `replacement(x).value` is an integer between 0 and 100 inclusive.

**Validates: Requirements 1.1, 1.8**

### Property 2: Determinism

For all `ReplacementInput` values, calling `replacement(x)` twice with the same `x` returns the same `value`, `stage.name` and `parts`.

**Validates: Requirements 1.2**

### Property 3: Zero input is dormant

For the all-zero `ReplacementInput`, `replacement(x).value` is 0 and `replacement(x).stage.name` is `"dormant"`.

**Validates: Requirements 1.9**

### Property 4: Any touch reaches at least drafting

For all `ReplacementInput` values where `draftsCopied + suggested + twinFirst + inboxReplies + friendGuesses > 0`, `replacement(x).stage.name` is not `"dormant"`.

**Validates: Requirements 1.10**

### Property 5: Stage matches the highest threshold at or below value

For all `ReplacementInput` values, `replacement(x).stage` equals the entry of `STAGES` with the greatest `at` such that `at <= replacement(x).value`, except that a touched-but-zero-scoring input is lifted to at least `"drafting"` per Property 4.

**Validates: Requirements 1.11**

### Property 6: Saturation caps each part

For all `ReplacementInput` values, every entry of `replacement(x).parts` has `0 <= value <= 1`, regardless of how far its underlying counter or ratio exceeds its saturation point.

**Validates: Requirements 1.4, 1.5, 1.6, 1.8**

### Property 7: One lucky round does not win

For `friendGuesses = 1, friendPickedTwin = 1` and all other counters 0, `replacement(x).value <= 14`.

**Validates: Requirements 1.7**

### Property 8: Maximum input reaches replaced

For the `ReplacementInput` where every counter sits at or above its saturation point with `inboxByTwin = inboxReplies` and `friendPickedTwin = friendGuesses` and `friendGuesses >= 5`, `replacement(x).value` is 100 and `replacement(x).stage.name` is `"replaced"`.

**Validates: Requirements 1.12**

### Property 9: Stats round trip through storage

For all valid `Stats` values, writing them with `updateStats(() => s)` and then reading with `getStats()` returns a value equal to `s`.

**Validates: Requirements 2.1, 2.3**

### Property 10: Missing fields default to zero or empty

For all partial `Stats`-shaped objects written directly to `localStorage["doppel.stats.v1"]`, `getStats()` returns 0 for every absent counter and `[]` for every absent likeness history, never `undefined`.

**Validates: Requirements 2.2**

### Property 11: Likeness history caps at 50

For all sequences of likeness readings appended to `yourLikeness` or `twinLikeness` through the Inbox update path, the stored array never exceeds 50 entries and always holds the most recent ones in order.

**Validates: Requirements 2.5**

### Property 12: Automatic haunt tier is a pure function of device signals

For all combinations of `prefers-reduced-motion`, `prefers-contrast`, `hardwareConcurrency` and WebGL2 availability, with no valid stored choice, the tier returned follows the fixed order: `off` when reduced motion or more contrast is requested, else `calm` when `hardwareConcurrency <= 4` or WebGL2 is missing, else `full`.

**Validates: Requirements 11.5, 11.6, 11.7**

### Property 13: A stored choice always wins over the automatic tier

For all combinations of device signals and any valid stored choice (`full`, `calm` or `off`), `getHaunt()` returns the stored choice, never the automatic tier.

**Validates: Requirements 11.3**

### Property 14: Invalid or unreadable storage falls back to automatic

For all stored values that are not exactly `full`, `calm` or `off` (including a thrown read), `getHaunt()` returns the same value `automaticHaunt()` would return for the current device signals.

**Validates: Requirements 11.4, 11.8**

### Property 15: setHaunt always sets the attribute and notifies, even when storage write fails

For all `Haunt` values and both outcomes of the storage write (succeeds or throws), calling `setHaunt(h)` sets `document.documentElement.dataset.haunt` to `h` and calls every subscribed listener.

**Validates: Requirements 11.2, 11.9**

## Property reflection

Properties 1 and 6 both bound ranges (overall value, and each part), but they are not redundant: Property 6 constrains the inputs to the sum in Property 1, and a bug that clamps parts correctly but sums them wrong would pass Property 6 and fail Property 1, so both stay. Property 5 subsumes a separate "stage never skips a rung going up" property, since the highest-threshold rule already implies monotonic stage selection for monotonically increasing `value`; no separate monotonicity property is added. Property 8 is a single concrete boundary (all parts saturated) rather than a universal statement and is kept as an edge case inside the property-based test for Property 1's generator rather than its own law, but is listed because requirement 1.12 names it explicitly as an acceptance criterion in its own right. Properties 12 to 14 together fully specify `getHaunt()`'s branching; a fourth property asserting "exactly one of full/calm/off is returned" would be implied by the union return type and TypeScript, so it is omitted as untestable-by-PBT and instead covered by the type system. Property 9 and Property 10 both exercise `getStats()`, but 9 is a round trip over fully-specified `Stats` and 10 is specifically about partial/legacy data, so both are kept; a single merged property would need two different generators and lose clarity.

## Error handling

| Case | Behaviour |
|---|---|
| localStorage blocked (Stats) | Counters live in memory for the session (`read()` returns the fallback); the meter still renders |
| Corrupt `doppel.stats.v1` | `read()` catches the parse error and falls back to `emptyStats()` |
| Demo twin active | No counter changes on draft, inbox or room reveal, so a judge's demo never inflates a real user's meter (Requirements 7.1, 7.2) |
| localStorage blocked (haunt) | `setHaunt` still sets `data-haunt` and notifies subscribers; the choice holds for the page's life and is lost on reload, falling back to the automatic tier (Requirement 11.9) |
| Invalid value under `doppel.haunt.v1` | `getHaunt()` ignores it and returns the automatic tier (Requirement 11.8) |
| WebGL2 probe throws or is unsupported | Treated the same as "WebGL2 is missing": `calm` unless reduced motion also applies, in which case `off` |
| `prefers-reduced-motion: reduce` with a stored choice of `full` or `calm` | `app/globals.css`'s `@media (prefers-reduced-motion: reduce)` catch-all neutralises every `@keyframes` and `animation` regardless of `data-haunt`, so motion never starts (Requirement 11.16) |
| Room reveal counted twice (race between two polls) | `doppel.counted.v1` is checked and written in the same effect run before any further await, and the key list is deduplicated by the `includes` check, so a round already present is skipped |

## Testing strategy

**Unit and property tests run with `node --test --experimental-strip-types`, per `npm test` in `.kiro/steering/tech.md`.** All of `lib/replacement.ts` and `lib/haunt.ts`'s pure logic are plain functions with no DOM dependency once `automaticHaunt()`'s device reads are passed in as parameters, so both are testable in Node without a browser.

### Property-based tests

Use a property-based testing library for TypeScript under Node's strip-types mode. `fast-check` works without a build step and is a single dependency; this is the one new runtime dependency this spec needs, and the reason (property-based testing library, per `tech.md`'s "written in the PR" rule) is: enables properties 1 to 15 above to run as true generated-input tests instead of hand-picked examples. Each property test:

- Runs a minimum of 100 iterations (`fc.assert(fc.property(...), { numRuns: 100 })` or higher).
- Is tagged with a comment referencing its design property, in the format: `// Feature: escalation-and-replacement, Property N: <property text>`.
- Lives in `lib/replacement.test.ts` for Properties 1 to 8, in a new `lib/store.test.ts` for Properties 9 to 11 (using an in-memory `localStorage` stub, since `lib/store.ts` is `"use client"` but its pure read/write helpers do not touch React), and in a new `lib/haunt.test.ts` for Properties 12 to 15.

To test `lib/haunt.ts`'s device-dependent branching without a DOM, this design factors the pure decision out of the DOM-reading wrapper:

```ts
// lib/haunt.ts
export function resolveHaunt(signals: {
  reducedMotion: boolean;
  moreContrast: boolean;
  hardwareConcurrency: number;
  hasWebGL2: boolean;
  stored: Haunt | null;
}): Haunt {
  if (signals.stored) return signals.stored;
  if (signals.reducedMotion || signals.moreContrast) return "off";
  if (signals.hardwareConcurrency <= 4 || !signals.hasWebGL2) return "calm";
  return "full";
}
```

`getHaunt()` becomes a thin wrapper that reads `matchMedia`, `navigator.hardwareConcurrency`, a WebGL2 probe and `storedHaunt()`, then calls `resolveHaunt()`. Properties 12 to 14 run against `resolveHaunt()` directly with generated boolean and numeric inputs and no DOM. Property 15 (`setHaunt` always notifies) needs a minimal DOM stub for `document.documentElement.dataset` and a fake `localStorage`; this is the one test in the haunt suite that is closer to an integration test and is capped at a smaller, representative set of `Haunt` values (`full`, `calm`, `off`) crossed with both storage outcomes, rather than 100 random iterations, since the input space is 6 discrete cases.

### Unit tests (examples and edge cases, not properties)

- `lib/replacement.test.ts` keeps its existing example tests (untouched is dormant, one draft is drafting, a full run is replaced, a single lucky round is capped) alongside the new property tests; they document specific, human-checkable cases that remain useful even once the properties cover the input space.
- `lib/haunt.test.ts` adds example tests for the exact threshold values named in the requirements (`hardwareConcurrency === 4` is `calm`, `=== 5` is `full`, with WebGL2 present and no reduced-motion signal) since these are boundary conditions worth pinning explicitly.
- Component-level behaviour that is not a pure function (`ReplacementChip` rendering nothing before hydration, `HauntToggle`'s roving tabindex and arrow-key wrap, the Settings screen mounting the toggle) is UI rendering and interaction, not business logic, so it is covered by manual ship-check walkthroughs and the existing `doppel-qa` Playwright agent rather than PBT, per the "PBT is not appropriate for UI rendering" rule.

### Fixtures

`npm run fixtures` and the `fixtures-and-tests` hook are unaffected: `lib/replacement.ts`'s behaviour is covered by its own test file, not the Mara profile fixture, and `lib/haunt.ts` has no fixture.

## Open issues

Every item below is a place where the current code in the workspace breaks a rule in `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`. Each has a stable id, the rule it breaks, what the code does today, the file, and a proposed fix. These are tracked here per the instruction in requirements.md's introduction; fixing them is out of scope for this design unless a future task explicitly picks one up.

### OI-1: Copy label wording and toggle, and the Copy button does not announce the label before tapping

- **Rule:** Consent-and-labelling rule 6: "Copy to clipboard appends a new line and 'drafted with Doppel'. The button says so before you tap it."
- **Current behaviour:** `app/(app)/draft/page.tsx` defines `LABEL = "· drafted with my Doppel"` (line 14), not "drafted with Doppel", and appends it only when the `labelOn` checkbox is on (default on, but a user can turn it off and copy unlabelled text, which the rule does not allow as an option). The Copy button itself (`<button className="btn sm primary" onClick={() => copy(i)}>{copied === i ? "Copied" : "Copy"}</button>`, line 119) says nothing about the label; the explanatory text ("Add '{LABEL}' when copying") sits in a separate card below the drafts, not on the button.
- **File:** `app/(app)/draft/page.tsx`, lines 14, 47 to 48, 119, 131 to 135.
- **Proposed fix:** Change `LABEL` to exactly `"drafted with Doppel"`, always append it on copy (drop the `labelOn` toggle, since the rule gives the user no opt-out), and change the button's accessible label or visible microcopy to state the label is appended, for example `aria-label="Copy. Appends 'drafted with Doppel'."` on the Copy button itself.

### OI-2: The simulated friend in "Fool Theo" feeds a likeness comparison that is not a real guess

- **Rule:** Product.md: "The fool count says how often your friends can tell you from your twin. That number is the honest likeness score... Who's real? gives a real measurement." And requirement 6.6/6.7 of this spec, which the code already honours by keeping `soloFooled`/`soloRounds` separate from `friendGuesses`/`friendPickedTwin`.
- **Current behaviour:** `BeTheHuman` in `app/(app)/play/page.tsx` (lines 176 to 210) has Theo "guess" by comparing `likeness(a, t.profile) + (Math.random() * 16 - 8)` for each answer (line 197), a simulated judgment with injected noise, not a real person reading and choosing. This is correctly excluded from the replacement meter (it only ever touches local `score` state, never `updateStats`), so requirement 6.5/6.6 is not violated. The risk is presentational: the screen's copy ("Theo asks you", "Theo picked...") and the UI treat this exactly like a real friend's verdict, with no indication that the "friend" is a formula, which risks a user reading the Fool Theo score as evidence about their twin's real-world fool rate, contrary to product.md's insistence that only real rooms give the honest measurement.
- **File:** `app/(app)/play/page.tsx`, lines 176 to 233 (`BeTheHuman`), and the `Menu` card copy at lines 68 to 72 ("Practice only: it doesn't move your replacement meter" is present and correct, but nothing says Theo is simulated by a formula, not a person).
- **Proposed fix:** Add a line of copy near Theo's result, for example "Theo is a formula standing in for a friend. Only Who's real? with a real person counts toward the honest fool rate," so the distinction product.md draws between the honest measurement and a practice stand-in is visible, not just true in the counters.

### OI-3: Inbox twin-reply label lacks mode and uses non-canonical organ names

- **Rule:** Consent-and-labelling rule 5 and voice-and-tone.md's labelling table, which require the organ label `Fig. 5 · Mouth, gpt-5.4-mini` or the offline label `Fig. 5 · Mouth, offline, stitched from your phrases`, and require the mode to never be hidden.
- **Current behaviour:** `app/(app)/inbox/page.tsx` line 175 renders `` `twin · ${mode === "model" ? "mouth" : "stand-in"}` `` for the pretype/autosend stages, and `"twin · suggested, unasked"` for the suggest stage with no organ or mode marker at all. None of these strings match the canonical labels from voice-and-tone.md; "stand-in" does not say offline, and the suggest-stage label never names MOUTH or the mode. Requirement 4.13 of this spec ("THE Inbox SHALL show the mode of every twin reply, using the MOUTH label when the draft mode is model and the offline MOUTH label when the draft mode is offline, in every Thread_Stage") is violated for the suggest stage, and the pretype/autosend wording does not use the canonical labels either.
- **File:** `app/(app)/inbox/page.tsx`, line 175.
- **Proposed fix:** Replace the label with the canonical organ string plus stage context, for example `` `${mode === "model" ? "Fig. 5 · Mouth, gpt-5.4-mini" : "Fig. 5 · Mouth, offline, stitched from your phrases"}` `` shown in every stage including suggest, with "suggested, unasked" kept as an additional tag, not a replacement for the mode label.

### OI-4: Demo room detected by `hostName === "Mara"` instead of a demo flag

- **Rule:** Consent-and-labelling rule 9 and this spec's requirement 6.4: "WHILE a room was opened by the Demo_Twin, THE Room_Page SHALL leave every replacement counter unchanged," which must hold for the Demo_Twin specifically, not for any host who happens to be named Mara.
- **Current behaviour:** `app/(app)/r/[code]/page.tsx` line 125 guards the counter update with `if (!fresh.length || room.hostName === "Mara") return;`, and line 77 uses the same string check for copy. A real user who names their own twin "Mara" (nothing in `lib/types.ts` or the feed screen stops this) would silently stop counting toward their own replacement meter, and conversely nothing marks a room as demo-sourced independent of the name string.
- **File:** `app/(app)/r/[code]/page.tsx`, lines 77, 125; `lib/types.ts`'s `RoomPublic` (no `demo` field today); `lib/server/rooms.ts` (room creation does not persist a demo flag).
- **Proposed fix:** Add `demo?: boolean` to `RoomPublic` (and the underlying room row), set it when `briefWithMemory`/`rooms.create` is called with the seeded demo twin in `app/(app)/play/page.tsx`'s `open()`, and change both checks in the room page to `room.demo` instead of comparing `hostName` to the literal string `"Mara"`.

### OI-5: The replacement card has no on-device privacy statement

- **Rule:** Requirement 8.8 of this spec: "THE Replacement_Card SHALL state that the meter is computed on this device and counts only the user's own use of the twin."
- **Current behaviour:** `components/Replacement.tsx`'s `ReplacementCard` (lines 21 to 57) shows the value, stage, arc and parts, and a closing line about the twin doing more of the talking, but no sentence states the computation happens on-device or is limited to the user's own use. `app/(app)/settings/page.tsx` lists "Replacement meter and game scores" among on-device data, but that is a different screen from the card itself.
- **File:** `components/Replacement.tsx`, lines 53 to 56 (the closing `<p>`).
- **Proposed fix:** Add a second small line to the card, for example "Computed on this device, from your own use of the twin only," near the existing closing paragraph, worded in plain sentence case per voice-and-tone.md.

### OI-6: `guess.module.css` and `useHauntTier.ts` predate the three-tier haunt store this spec introduces

- **Rule:** Requirement 11.15 ("WHILE the Haunt_Attribute is `calm`... SHALL remove flicker, caret blink, split and shake") and requirement 11.1 (`lib/haunt.ts` is the canonical store).
- **Current behaviour:** `components/guess.module.css` already has the right per-tier rule for `calm` and `off` on `.splitL`/`.splitR` (lines 36 to 37: `:global(html[data-haunt="calm"]) .splitL, ...`), so the split reveal is correctly handled. There is no `.shake` class anywhere in the codebase today, so requirement 11.15's mention of "shake" has no current implementation to audit; this is a gap in coverage only if a future haunt effect introduces a shake animation without adding the calm/off override at the same time. `components/useHauntTier.ts` exists today as a read-only hook with its own `MutationObserver`-based tier detection that duplicates, and can disagree with, the `lib/haunt.ts` store this design introduces (for example its fallback path returns `"calm"` as the initial state and only `"off"` or `"full"` from media queries, never `"calm"` from the hardware-concurrency rule), so a component still importing `useHauntTier` after `lib/haunt.ts` ships would read a different automatic tier than the rest of the app in the brief window before its `MutationObserver` fires.
- **File:** `components/useHauntTier.ts` (whole file); `components/guess.module.css` (no action needed, listed for completeness).
- **Proposed fix:** Delete `components/useHauntTier.ts` once its one consumer (`components/TwinMonitor.tsx`) is switched to `useHaunt()` from `lib/haunt.ts`, so there is exactly one haunt tier store in the codebase.

### OI-7: `app/globals.css` has no explicit `calm`-tier rule beyond flicker and caret

- **Rule:** Requirement 11.15: "WHILE the Haunt_Attribute is `calm`, THE app styles SHALL keep the raster as a static layer, SHALL remove flicker, caret blink, split and shake, and SHALL replace transitions between states with fades."
- **Current behaviour:** `app/globals.css` lines 262 to 267 handle `off` broadly (every animation neutralised) and `prefers-reduced-motion: reduce` broadly, but the only `calm`-specific rules are `.flicker` and `.caret::after` (line 263). The raster (`body::before`) has no rule at all for `calm`, so at the `calm` tier the raster keeps whatever ambient motion it has today, rather than being explicitly pinned as "a static layer." There is no transform-based motion on `body::before` currently, so this is latent rather than an active bug, but the rule asks for an explicit statement, not an absence of counter-evidence.
- **File:** `app/globals.css`, lines 262 to 267.
- **Proposed fix:** Add the `calm`-tier catch-all shown in the Components and interfaces section above (`html[data-haunt="calm"] .flicker, .caret::after, .shake { animation: none; }`), and confirm `body::before` has no `@keyframes` or `animation` property so it is a static layer by construction; if one is ever added, extend this same selector to include it.

### OI-8: No `prefers-reduced-motion` rule exists yet to audit against calm/off, because `lib/haunt.ts` and the toggle do not exist

- **Rule:** Requirement 11.16: "WHEN the browser reports `prefers-reduced-motion: reduce`, THE app styles SHALL neutralise every `@keyframes` and `animation` whatever the Haunt_Attribute is."
- **Current behaviour:** `app/globals.css` lines 266 to 268 already satisfy this today, independent of `data-haunt`:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; }
  }
  ```
  This rule is correct and requires no fix. It is listed here because the requirements phase flagged "a missing `prefers-reduced-motion` rule" as an open point to verify; verification shows the rule exists and is correct, so there is no issue. Recorded for completeness, not as an outstanding issue.
- **File:** `app/globals.css`, lines 266 to 268.
- **Proposed fix:** None. No code change needed. Kept as a closed item in this list so the requirements-phase open point has a recorded answer.

### Notes (not rule violations, for awareness only)

- `lib/haunt.ts`, `components/HauntToggle.tsx` and `components/haunt.module.css` do not exist yet in the workspace; this design specifies them as new files. Until they are built, requirement 11 (Haunt tiers) has no implementation to audit beyond the inline `HAUNT_INIT` script in `app/layout.tsx` and the read-only `components/useHauntTier.ts`, both covered above.
- The inline `HAUNT_INIT` script in `app/layout.tsx` and `lib/haunt.ts`'s `automaticHaunt()` implement the same device-detection rule in two places (one in plain JS for pre-paint, one in TypeScript for the rest of the app). This is a deliberate, documented duplication for performance, not a rule violation, but it is a place future edits to the automatic-tier rule must remember to make twice.
- `components/guess.module.css`'s `.revealed .twin { animation: tear ... }` has a `calm`-tier override (`:global(html[data-haunt="calm"]) .revealed .twin { animation: none; }`, line 38) but no corresponding rule naming it under `off`; the broad `html[data-haunt="off"] * { animation-duration: 0.001ms !important; ... }` catch-all in `globals.css` already neutralises it at `off`, so this is not a rule break, just worth knowing the per-module override exists only for `calm`.
