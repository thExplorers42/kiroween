import type { FoodItem, Meal } from './types'

export function dayKey(t: number | Date = Date.now()): string {
  const d = typeof t === 'number' ? new Date(t) : t
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${dd}`
}

export function shiftDay(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + delta, 12))
}

export function sumItems(items: FoodItem[]) {
  return items.reduce(
    (a, i) => ({
      kcal: a.kcal + (i.kcal || 0),
      protein: a.protein + (i.protein || 0),
      carbs: a.carbs + (i.carbs || 0),
      fat: a.fat + (i.fat || 0),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export const mealTime = (m: Meal) => m.eatenAt ?? m.loggedAt

export function mealKcal(m: Meal) {
  return sumItems(m.items).kcal
}

export function dayTotals(meals: Meal[], day: string) {
  return sumItems(meals.filter((m) => m.day === day).flatMap((m) => m.items))
}

export function mealLabelFor(t: number): string {
  const h = new Date(t).getHours()
  if (h < 5) return 'Midnight snack'
  if (h < 11) return 'Breakfast'
  if (h < 15) return 'Lunch'
  if (h < 18) return 'Snack'
  if (h < 22) return 'Dinner'
  return 'Late bite'
}

export function prettyDay(key: string, today = dayKey()): string {
  if (key === today) return 'Today'
  if (key === shiftDay(today, -1)) return 'Yesterday'
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
}

export function clock(t: number) {
  return new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
