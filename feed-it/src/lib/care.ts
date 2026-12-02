import type { Meal, Settings } from './types'
import { dayKey, shiftDay, sumItems } from './day'

export const LOW_INTAKE_KCAL = 1000
export const WINDOW_DAYS = 4
export const LOW_DAYS_TRIGGER = 3
/** Finished days checked for any activity before empty days start to count. */
export const ACTIVITY_DAYS = 7

/** A day is low below max(1000, half the Daily fuel). A non-finite target falls back to 1000. */
export function lowIntakeThreshold(settings: Pick<Settings, 'targetKcal'>): number {
  const t = settings.targetKcal
  return Number.isFinite(t) ? Math.max(LOW_INTAKE_KCAL, 0.5 * t) : LOW_INTAKE_KCAL
}

export interface CareLink {
  label: string
  href: string
}

/** Single source of truth for care-note resources. Order matters: UK, US, international. */
export const CARE_LINKS: readonly CareLink[] = [
  { label: 'Beat (UK)', href: 'https://www.beateatingdisorders.org.uk/get-information-and-support/get-help-for-myself/i-need-support-now/helplines/' },
  { label: 'NEDA (US)', href: 'https://www.nationaleatingdisorders.org/get-help/' },
  { label: 'Find a helpline (anywhere)', href: 'https://findahelpline.com/topics/eating-body-image' },
]

/**
 * Look at the last four finished days. A finished day with no log counts as low too, so stopping
 * logging is noticed, but only on or after the earliest logged day within the last ACTIVITY_DAYS
 * finished days. Older logs and today's meals never move that day, so a person who comes back after
 * a break is not counted for the break. With no log in those days nothing counts. Logged days are low when their total is under the threshold. Today is excluded because the
 * day isn't over. The result feeds only the care note, never Morsel's hunger.
 * Returns day keys, most recent first.
 */
export function lowIntakeDays(meals: Meal[], settings: Pick<Settings, 'targetKcal'>, now = Date.now()): string[] {
  if (meals.length === 0) return []
  const today = dayKey(now)
  const byDay = new Map<string, Meal[]>()
  for (const m of meals) byDay.set(m.day, [...(byDay.get(m.day) ?? []), m])
  // Earliest logged day among the last ACTIVITY_DAYS finished days (k counts back, so the largest k wins).
  let first: string | undefined
  for (let k = ACTIVITY_DAYS; k >= 1; k--) {
    const d = shiftDay(today, -k)
    if (byDay.has(d)) { first = d; break }
  }
  if (first === undefined) return []
  const threshold = lowIntakeThreshold(settings)
  const low: string[] = []
  for (let k = 1; k <= WINDOW_DAYS; k++) {
    const d = shiftDay(today, -k)
    if (d < first) continue
    const day = byDay.get(d)
    if (!day || sumItems(day.flatMap((m) => m.items)).kcal < threshold) low.push(d)
  }
  return low
}

export function shouldShowCare(meals: Meal[], settings: Settings, now = Date.now()): boolean {
  const today = dayKey(now)
  if (settings.careDismissedUntil && settings.careDismissedUntil >= today) return false
  return lowIntakeDays(meals, settings, now).length >= LOW_DAYS_TRIGGER
}

/** Qualitative words for people who hide numbers. Never ranks small as better. */
export function fullnessWord(kcal: number, target: number): string {
  const r = target > 0 ? kcal / target : 0
  if (r <= 0) return 'Nothing yet'
  if (r < 0.25) return 'A little so far'
  if (r < 0.55) return 'Partly fed'
  if (r < 0.85) return 'Well fed'
  if (r < 1.15) return 'Full'
  return 'Very full'
}

export function portionWord(kcal: number): string {
  // Neutral sizes, no verdicts: none of these is better than another.
  if (kcal < 150) return 'a bite'
  if (kcal < 450) return 'a light plate'
  if (kcal < 900) return 'a full plate'
  return 'a big plate'
}
