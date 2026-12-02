# Design: Care and safety

## Overview

Safety is enforced in three layers:

1. **Pure logic** (`src/lib/care.ts`, `src/lib/hunger.ts`) whose inputs make unsafe behavior impossible, proved by tests.
2. **Fullness words** (`fullnessWord`, `portionWord` in `care.ts`) that screens use when `settings.hideNumbers` is on.
3. **Copy discipline**: strings in `src/copy.ts`, screened by the `copy-guard` hook (a PreToolUse command that blocks banned framing in writes to `copy.ts`, screens and components) and the `copy-tone-lint` agent hook. There is no `copy.test.ts`.

## Data model

`Settings` (live in `src/lib/types.ts`) carries `targetKcal`, `hideNumbers`, `careDismissedUntil?: string` (a day key), `onboarded`, `reducedMotion`.

```ts
export const LOW_INTAKE_KCAL = 1000
export const WINDOW_DAYS = 4
export const LOW_DAYS_TRIGGER = 3
export const ACTIVITY_DAYS = 7
export interface CareLink { label: string; href: string }
export const CARE_LINKS: readonly CareLink[] = [
  { label: 'Beat (UK)', href: 'https://www.beateatingdisorders.org.uk/get-information-and-support/get-help-for-myself/i-need-support-now/helplines/' },
  { label: 'NEDA (US)', href: 'https://www.nationaleatingdisorders.org/get-help/' },
  { label: 'Find a helpline (anywhere)', href: 'https://findahelpline.com/topics/eating-body-image' },
]
```

## Algorithm

```
lowIntakeDays(meals, settings, now):          // current definition: .kiro/specs/care-net-gaps/design.md
  first = earliest logged day among today-1 .. today-7; none -> return []
  for each of today-1 .. today-4, most recent first:
    skip if the day is before first
    low if the day has no meal, or its summed item kcal < max(1000, 0.5 * settings.targetKcal)

shouldShowCare(meals, settings, now):
  if settings.careDismissedUntil and careDismissedUntil >= today: false
  return lowIntakeDays(...).length >= 3

fullnessWord(kcal, target): r = kcal / target
  r <= 0 'Empty belly'; < .25 'A first nibble'; < .55 'Getting there'; < .85 'Well fed'; < 1.15 'Full and cosy'; else 'Feasted'
portionWord(kcal): < 150 'a small bite'; < 450 'a snack-sized plate'; < 900 'a proper meal'; else 'a feast'
```

Dismissal writes `careDismissedUntil = shiftDay(today, 6)`. Today is excluded because it is in progress; a morning with only breakfast must never count as a low day. The window is the 4 latest finished days. Empty days count only from the earliest logged day in the last 7 finished days, so one logged day yesterday after a long break gives at most one low day and never reaches the trigger.

## Components

- **CareNote.tsx**: card with `copy.care` title and body, the `CARE_LINKS` as links (`target="_blank" rel="noreferrer"`), a "Hide numbers for me" button (only while numbers are shown) and "Thanks, hide this for a week". With `preview` it dismisses nothing.
- **Today**: renders `CareNote` above Morsel when `shouldShowCare` is true, and the "Daily fuel" card: `~target kcal` text (a fullness word when numbers are hidden) and a fill bar capped at 100% in one color.
- **Settings**: hide numbers toggle, daily target input (hidden when numbers are hidden), "Preview the check-in" button. The links are not listed in Settings outside the preview.
- **Review**: hides the kcal input, macros and totals when numbers are hidden and shows `portionWord`. The under-log hint (`copy.underlogHint`) and "Use Morsel's estimate" (with the kcal in brackets only when numbers are shown) are the only reaction to a low typed value.

## Error handling

- Missing or corrupt settings merge over `DEFAULT_SETTINGS` (`hideNumbers: false`, care not dismissed). If the first IndexedDB read fails, `save` refuses to write, so a failed read never overwrites stored settings, and a storage warning shows.
- Days before the earliest logged day in the last 7 finished days are never evaluated.

## Testing strategy

`src/lib/care.test.ts` and `logic.test.ts`:

- 3 low of 4 finished days show, 2 hide; stopped logging shows; a return after a break (log 8 days ago, one meal yesterday) hides; 999 is low, 1000 is not; today excluded; dismissal until a day hides the note until that day has passed.
- `CARE_LINKS` is exactly Beat, NEDA and Find a helpline, all `https`.
- fast-check: C1 window, C2 threshold, C3 replaced by first-active-day and dormant-user properties (empty days count), C4 dismissal covering today always hides, meal splitting does not change the result.
- Fullness words never rank a small day as an achievement.

Release check (manual, `verify-production` steering): open each care link in a real browser. NEDA blocks plain curl with 403, so curl is not a valid check.

Not tested: hide-numbers rendering (no component or browser tests), copy strings against a banned-term list (hooks only).

## Correctness properties

- **C1 Window**: the result depends only on the 4 finished days before today, and on which days in the last 7 have logs. Older logs and today's meals change nothing.
- **C2 Threshold**: show iff at least 3 of those days are low (under `max(1000, 0.5 * Daily fuel)`, or empty on or after the earliest logged day in the last 7) and the note is not dismissed.
- **C3 Superseded**: empty days are no longer neutral. They count from the earliest logged day in the last 7 finished days. See `care-net-gaps`.
- **C4 Snooze**: a `careDismissedUntil` of today or later always hides the note.
- **C5 Hidden means hidden**: with `hideNumbers` on, no kcal or macro value renders. (Known gap: model portion text.)
- **C6 Hunger separation**: the care state is never an input to `computeHunger`.
