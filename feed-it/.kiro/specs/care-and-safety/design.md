# Design: Care and safety

## Overview

Safety is enforced in three layers:

1. **Pure logic** (`src/lib/care.ts`, `src/lib/hunger.ts`) whose inputs make unsafe behavior impossible, proved by tests.
2. **A single number formatter** and a **fullness helper** that every component uses, so hide-numbers cannot leak.
3. **Copy discipline**: every string in `src/copy.ts`, checked by `src/copy.test.ts` against a banned-term list and by the copy-lint agent hook.

## Data model

`Settings` (from `meal-capture-analysis/design.md`) carries `hideNumbers`, `fuelMin`, `fuelMax`, `careDismissedAt`.

```ts
export const LOW_DAY_KCAL = 1000;
export const CARE_WINDOW_DAYS = 4;
export const CARE_MIN_LOW_DAYS = 3;
export const CARE_SNOOZE_MS = 7 * 24 * 3600_000;

export const CARE_LINKS = [
  { id: "beat", label: "Beat", region: "UK", url: "https://www.beateatingdisorders.org.uk" },
  { id: "neda", label: "NEDA", region: "US", url: "https://www.nationaleatingdisorders.org" },
  { id: "findahelpline", label: "Find A Helpline", region: "Worldwide", url: "https://findahelpline.com" },
] as const;

export interface CareInput {
  dayTotals: Record<DayKey, number>; // only days with ≥ 1 meal appear
  today: DayKey;
  dismissedAt: number | null;
  now: number;
}

export interface CareResult {
  show: boolean;
  lowDays: number;            // for tests and debugging only, never rendered
  consideredDays: DayKey[];
}

export type Fullness = "just-starting" | "snacky" | "getting-there" | "well-fed" | "feasted";
```

## Algorithm

```
shouldShowCareNote({ dayTotals, today, dismissedAt, now }):
  if dismissedAt != null and now - dismissedAt < CARE_SNOOZE_MS: return { show: false, ... }
  days = keys(dayTotals) where key < today, sorted desc, take CARE_WINDOW_DAYS
  if days.length < CARE_MIN_LOW_DAYS: return { show: false }
  lowDays = count(days, d => dayTotals[d] < LOW_DAY_KCAL)
  return { show: lowDays >= CARE_MIN_LOW_DAYS, lowDays, consideredDays: days }

fullnessFor(total, min, max):
  if total > max: "feasted"
  if total >= min: "well-fed"
  r = total / min
  r < 0.25 ? "just-starting" : r < 0.6 ? "snacky" : "getting-there"

formatKcal(n, settings): string | null   // null when hideNumbers
formatGrams(n, settings): string | null
```

Today is excluded because it is in progress; a morning with only breakfast must never count as a low day.

## Components

- **CareNote.tsx**: card with a small calm Morsel holding a lantern, copy from `copy.care.*`, the three `CARE_LINKS` as labelled buttons with region (`target="_blank" rel="noopener"`, 44 px), and a "Not now" dismiss button (44 px). No numbers, no close-on-scroll, no auto-dismiss. Rendered above the gallery on Today, below Morsel.
- **FuelRange** (inside Today): band from `fuelMin` to `fuelMax`, marker for total, single accent color for all positions. Tick labels come from `formatKcal`, so they vanish when hidden.
- **Settings.tsx**: "Hide numbers" toggle with one line of explanation, and a "Support" section listing `CARE_LINKS` at all times.

## Copy safeguards

`src/copy.test.ts` flattens every string in `copy.ts` and asserts none matches:

```ts
const BANNED = [/\bcheat/i, /\bguilt/i, /\bsin(ful)?\b/i, /\bnaughty\b/i, /\bbad food\b/i, /\bjunk\b/i,
  /\bclean eating\b/i, /\bearn(ed)?\b/i, /\bburn (it )?off\b/i, /\bwork it off\b/i, /\blimit\b/i,
  /\bbudget\b/i, /\bremaining\b/i, /\bcalories left\b/i, /\bover (your|the) /i, /\bexceed/i,
  /\btoo much\b/i, /\bstay(ing)? under\b/i, /\bwillpower\b/i, /\bconfess/i, /\blying\b/i, /\bstreak/i, /\b(un)?healthy\b/i];
```

The copy-lint hook adds a semantic review (praise for restraint, accusation) the regex cannot catch.

## Error handling

- Missing or corrupt settings → defaults (`hideNumbers: false`, care not dismissed). If settings cannot be read at all, render with `hideNumbers: true` until they load to avoid flashing numbers at someone who hid them.
- Missing day totals → care note hidden (never guess).

## Testing strategy

`src/lib/care.test.ts`:

- 4 logged days at 800, 900, 700, 2000 → show.
- 4 days at 800, 2000, 900, 2000 → hide (2 low).
- Only 2 logged days, both 500 → hide.
- Gaps: days with no meals between low days are skipped, not counted.
- Today at 300 kcal plus 2 prior low days → hide (today excluded).
- Dismissed 6 days ago → hide; 8 days ago → show.
- Exactly 1000 is not low; 999 is.
- `CARE_LINKS` has exactly Beat, NEDA, Find A Helpline, all `https://`.

Release check (manual, `verify-production` steering): open each care link in a real browser and confirm it is current. NEDA blocks plain curl with 403, so curl is not a valid check.

`src/lib/format.test.ts`: `formatKcal`/`formatGrams` return null when hidden; `fullnessFor` boundaries.

`src/copy.test.ts`: banned terms, and every care string contains no digits.

Playwright: with hide numbers on, the page text on Today, Review, and History contains no `kcal` and no `\d+\s?g\b`.

## Correctness properties

- **C1 Window**: the result depends only on the 4 most recent logged days before today.
- **C2 Threshold**: show iff ≥ 3 of those days are < 1000 kcal, ≥ 3 days exist, and not snoozed.
- **C3 No-log neutrality**: inserting empty days anywhere does not change the result.
- **C4 Snooze**: after dismissal the note stays hidden for exactly 7 days regardless of data.
- **C5 Hidden means hidden**: when `hideNumbers` is true, every number formatter returns null.
- **C6 Hunger separation**: the care state is never an input to `computeHunger`, and showing the note never changes Morsel's state to hungry.
