import type { FoodItem, HungerState, Meal, Mood, Offence, Photo } from './types'
import { dayKey, mealKcal } from './day'

/** A photo can sit unlogged this long before Morsel minds. Snap now, log later is fine. */
export const GRACE_MS = 45 * 60 * 1000
/** Logged total below this share of the model's own estimate counts as under-logged. */
export const UNDERLOG_RATIO = 0.6
/** Only recent photos count. Old unlogged photos are forgiven, not punished forever. */
export const WINDOW_MS = 36 * 60 * 60 * 1000
const FED_RECENTLY_MS = 90 * 60 * 1000
const PECKISH_AFTER_MS = 5 * 60 * 60 * 1000

/**
 * Hunger is driven only by honesty signals: photos you took but didn't log, and logs
 * edited far below what the model saw on the plate. Eating little never makes Morsel hungry.
 */
export function findOffences(photos: Photo[], meals: Meal[], now: number): Offence[] {
  const mealsById = new Map(meals.map((m) => [m.id, m]))
  const out: Offence[] = []
  for (const p of photos) {
    if (now - p.takenAt > WINDOW_MS || p.takenAt > now || p.released) continue
    if (!p.mealId) {
      if (now - p.takenAt > GRACE_MS) out.push({ kind: 'unlogged', photoId: p.id, since: p.takenAt + GRACE_MS })
      continue
    }
    const meal = mealsById.get(p.mealId)
    if (!meal || !meal.estimateKcal || meal.estimateKcal < 150) continue
    if (mealKcal(meal) < meal.estimateKcal * UNDERLOG_RATIO) {
      out.push({ kind: 'underlogged', photoId: p.id, since: meal.loggedAt })
    }
  }
  return out.sort((a, b) => a.since - b.since)
}

/**
 * Morsel's mood. Hunger levels 1+ come only from honesty offences. At level 0 the mood is
 * cosmetic: `full` after a recent meal, `sleepy` late at night, `peckish` after a logging gap
 * (a long time since the last logged meal, waking hours only), else `content`. With no photo
 * and no meal at all (first run) it is `content`, or `sleepy` at night, never `peckish`.
 * `peckish` and `sleepy` never raise the level and never cause bites; this function only
 * reads the time since the last meal to pick between them.
 */
export function moodFor(level: number, photos: Photo[], meals: Meal[], now: number): Mood {
  if (level >= 2) return 'ravenous'
  if (level === 1) return 'hungry'
  const h = new Date(now).getHours()
  // Nothing logged or photographed yet: calm for a brand-new user, never peckish or full.
  if (meals.length === 0 && photos.length === 0) return h >= 23 || h < 6 ? 'sleepy' : 'content'
  const lastMeal = meals.reduce((t, m) => Math.max(t, m.loggedAt), 0)
  if (now - lastMeal < FED_RECENTLY_MS) return 'full'
  if (h >= 23 || h < 6) return 'sleepy'
  const today = dayKey(now)
  const anyToday = meals.some((m) => m.day === today) || photos.some((p) => p.day === today)
  if (h >= 10 && (!anyToday || now - lastMeal > PECKISH_AFTER_MS)) return 'peckish'
  return 'content'
}

/**
 * Bites land on the gallery, newest honest photos first (the offending photo itself is left
 * alone so you can still find it and log it). Each offence lets Morsel take two photos; stage
 * deepens the longer the offence stands. Nothing is deleted: bites disappear when the
 * offences do.
 */
export function computeHunger(photos: Photo[], meals: Meal[], now = Date.now()): HungerState {
  const offences = findOffences(photos, meals, now)
  const oldest = offences[0]?.since ?? now
  const hours = (now - oldest) / 3_600_000
  const level = (offences.length === 0 ? 0 : Math.min(3, offences.length + (hours > 3 ? 1 : 0))) as HungerState['level']
  const bites: HungerState['bites'] = {}
  if (level > 0) {
    const offending = new Set(offences.map((o) => o.photoId))
    const victims = photos
      .filter((p) => !offending.has(p.id) && !p.released)
      .sort((a, b) => b.takenAt - a.takenAt)
      .slice(0, level * 2)
    victims.forEach((p, i) => {
      // the first victims are chewed deepest
      const stage = Math.max(1, Math.min(3, level - Math.floor(i / 2) + (i === 0 && hours > 1 ? 1 : 0)))
      bites[p.id] = stage as 1 | 2 | 3
    })
  }
  return { level, mood: moodFor(level, photos, meals, now), offences, bites }
}

/**
 * The honesty reference for a plate: what the model saw for each item still on the list,
 * scaled by any portion the person declared. Removing an item or picking a smaller portion
 * is an honest statement and lowers this; typing a smaller number does not.
 */
export function seenEstimate(items: FoodItem[]): number {
  return Math.round(items.reduce((a, i) => a + (Number.isFinite(i.seenKcal) && (i.seenKcal as number) > 0 ? (i.seenKcal as number) : 0), 0))
}

/** True when the typed numbers fall well below what was seen (the under-logging signal). */
export function looksUnderlogged(items: FoodItem[]): boolean {
  const seen = seenEstimate(items)
  const typed = items.reduce((a, i) => a + (i.kcal || 0), 0)
  return seen >= 150 && typed < seen * UNDERLOG_RATIO
}
