import type { Meal, Settings } from './types'
import { dayKey, sumItems } from './day'

export const LOW_INTAKE_KCAL = 1000
export const WINDOW_DAYS = 4
export const LOW_DAYS_TRIGGER = 3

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
 * Look at the last few finished days the person actually logged something on.
 * If most of them were very low, Morsel shows a gentle note. Today is excluded
 * because the day isn't over.
 */
export function lowIntakeDays(meals: Meal[], now = Date.now()): string[] {
  const today = dayKey(now)
  const byDay = new Map<string, Meal[]>()
  for (const m of meals) {
    if (m.day >= today) continue
    byDay.set(m.day, [...(byDay.get(m.day) ?? []), m])
  }
  const recent = [...byDay.keys()].sort().reverse().slice(0, WINDOW_DAYS)
  return recent.filter((d) => sumItems(byDay.get(d)!.flatMap((m) => m.items)).kcal < LOW_INTAKE_KCAL)
}

export function shouldShowCare(meals: Meal[], settings: Settings, now = Date.now()): boolean {
  const today = dayKey(now)
  if (settings.careDismissedUntil && settings.careDismissedUntil >= today) return false
  return lowIntakeDays(meals, now).length >= LOW_DAYS_TRIGGER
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
