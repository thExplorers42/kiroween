import { computeBalance } from './balance'
import { shiftDay } from './day'
import type { Balance, FoodGroup, FoodItem, Meal, Photo } from './types'

/**
 * Midnight feast: pure logic for the day jars, the daily craving and the
 * morning-after reveal. Time and day keys are always passed in. Nothing here
 * reads energy values, meal counts as a goal, or the clock.
 */

export type CravingKind = 'plants' | 'protein' | 'fibre' | 'new'
export const CRAVING_KINDS: CravingKind[] = ['plants', 'protein', 'fibre', 'new']

const CORE: FoodGroup[] = ['veg', 'fruit', 'protein', 'grain', 'dairy']
const PROTEIN_MIN = 15
const FIBRE_MIN = 5
const REVEAL_LOOKBACK_DAYS = 7
const DAY_MS = 24 * 3600_000

/** Malformed numbers (negative, NaN, Infinity) count as nothing. */
const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)

/** 32-bit FNV-1a of a string, as a non-negative integer. */
function stableHash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

const itemsOf = (meals: Meal[]): FoodItem[] => meals.flatMap((m) => m.items)
const onDay = (meals: Meal[], day: string) => meals.filter((m) => m.day === day)

/** Today's craving. Reads only the meals of the day before `day`. */
export function cravingFor(day: string, meals: Meal[]): CravingKind {
  const basis = onDay(meals, shiftDay(day, -1))
  if (basis.length === 0) return CRAVING_KINDS[stableHash(day) % CRAVING_KINDS.length]
  const b = computeBalance(itemsOf(basis))
  const axes: number[] = [b.veg, b.protein, b.fibre, b.variety] // same order as CRAVING_KINDS
  let lowest = 0
  for (let i = 1; i < axes.length; i++) if (axes[i] < axes[lowest]) lowest = i
  return CRAVING_KINDS[lowest]
}

/** True when a meal on `day` holds an item that answers the craving. */
export function cravingMet(kind: CravingKind, day: string, meals: Meal[]): boolean {
  const items = itemsOf(onDay(meals, day))
  switch (kind) {
    case 'plants':
      return items.some((i) => i.group === 'veg' || i.group === 'fruit')
    case 'protein':
      return items.some((i) => i.group === 'protein' || safe(i.protein) >= PROTEIN_MIN)
    case 'fibre':
      return items.some((i) => safe(i.fibre) >= FIBRE_MIN)
    case 'new': {
      const recent = [...onDay(meals, shiftDay(day, -1)), ...onDay(meals, shiftDay(day, -2))]
      const tasted = new Set(itemsOf(recent).map((i) => i.group))
      const anyRecent = recent.length > 0
      return items.some((i) => CORE.includes(i.group) && (!anyRecent || !tasted.has(i.group)))
    }
  }
}

export interface Jar {
  day: string
  photos: Photo[]
  meals: Meal[]
  fed: number
  unfed: number
  sealed: boolean
  empty: boolean
  balance: Balance
  craving: CravingKind
  cravingMet: boolean
}

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export function jarFor(day: string, photos: Photo[], meals: Meal[]): Jar {
  const dayPhotos = photos
    .filter((p) => p.day === day && !p.released)
    .sort((a, b) => a.takenAt - b.takenAt || byId(a, b))
  const dayMeals = onDay(meals, day).sort(
    (a, b) => (a.eatenAt ?? a.loggedAt) - (b.eatenAt ?? b.loggedAt) || byId(a, b),
  )
  const unfed = dayPhotos.filter((p) => !p.mealId).length
  const empty = dayPhotos.length === 0 && dayMeals.length === 0
  const craving = cravingFor(day, meals)
  return {
    day,
    photos: dayPhotos,
    meals: dayMeals,
    fed: dayMeals.length,
    unfed,
    sealed: !empty && unfed === 0,
    empty,
    balance: computeBalance(itemsOf(dayMeals)),
    craving,
    cravingMet: cravingMet(craving, day, meals),
  }
}

/** One jar per day, `days` days ending at `today`, oldest first. */
export function cellar(today: string, photos: Photo[], meals: Meal[], days = 28): Jar[] {
  const out: Jar[] = []
  for (let i = days - 1; i >= 0; i--) out.push(jarFor(shiftDay(today, -i), photos, meals))
  return out
}

/** The morning-after reveal: the newest non-empty day before today that has not been seen yet. */
export function pendingFeast(
  lastSeen: string | undefined,
  today: string,
  photos: Photo[],
  meals: Meal[],
): string | null {
  for (let i = 1; i <= REVEAL_LOOKBACK_DAYS; i++) {
    const day = shiftDay(today, -i)
    if (lastSeen !== undefined && day <= lastSeen) return null
    if (!jarFor(day, photos, meals).empty) return day
  }
  return null
}

/** Milliseconds from `now` to the next local midnight. */
export function msToMidnight(now: number): number {
  const d = new Date(now)
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
  const ms = next - now
  return ms > 0 && ms <= DAY_MS + 3600_000 ? ms : DAY_MS
}
