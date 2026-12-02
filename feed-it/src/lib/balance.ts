import type { Balance, FoodGroup, FoodItem } from './types'

/**
 * Morsel's appearance follows the balance of the day's log, never its size.
 * Each axis fills toward 1 as the day gets a satisfying amount of it:
 * veg+fruit portions, protein grams, fibre grams, and distinct food groups.
 * Calories are deliberately absent.
 */
export const GOALS = { vegPortions: 4, proteinG: 70, fibreG: 25, groups: 5 }

const PLANTS: FoodGroup[] = ['veg', 'fruit']
const COUNTED: FoodGroup[] = ['veg', 'fruit', 'protein', 'grain', 'dairy']

const clamp = (n: number) => Math.max(0, Math.min(1, n))
/** Malformed numbers (negative, NaN, Infinity) count as nothing, so a trait can never drop. */
const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)

export function vegPortions(items: FoodItem[]): number {
  // ~80 g is one portion; an item with no weight counts as one
  return items
    .filter((i) => PLANTS.includes(i.group))
    .reduce((a, i) => {
      const g = safe(i.grams)
      return a + (g > 0 ? Math.min(3, g / 80) : 1)
    }, 0)
}

export function computeBalance(items: FoodItem[]): Balance {
  const groups = [...new Set(items.map((i) => i.group))].filter((g) => COUNTED.includes(g))
  const protein = items.reduce((a, i) => a + safe(i.protein), 0)
  const fibre = items.reduce((a, i) => a + safe(i.fibre), 0)
  return {
    veg: clamp(vegPortions(items) / GOALS.vegPortions),
    protein: clamp(protein / GOALS.proteinG),
    fibre: clamp(fibre / GOALS.fibreG),
    variety: clamp(groups.length / GOALS.groups),
    groups,
  }
}

/** A single gentle suggestion about what Morsel would enjoy next. Never "less". */
export function nextCraving(b: Balance): string | null {
  if (b.veg + b.protein + b.fibre + b.variety === 0) return null
  const lowest = (
    [
      ['veg', b.veg, 'something green or a bit of fruit'],
      ['protein', b.protein, 'some protein: eggs, beans, fish, tofu, meat'],
      ['fibre', b.fibre, 'something with fibre: oats, lentils, wholegrain'],
      ['variety', b.variety, 'a food it hasn’t tasted today'],
    ] as const
  ).reduce((lo, cur) => (cur[1] < lo[1] ? cur : lo))
  return lowest[1] >= 0.85 ? null : lowest[2]
}
