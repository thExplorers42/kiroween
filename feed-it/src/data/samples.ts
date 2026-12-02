import raw from './sample-analyses.json'
import type { Analysis, FoodItem, Meal, Photo } from '../lib/types'
import { dayKey, mealLabelFor, shiftDay, uid } from '../lib/day'

/**
 * Bundled sample plates (generated food photos in /public/samples) with analyses
 * that were produced once by the same vision model and saved, so demo mode works
 * without a camera, network or API key.
 */
export interface Sample {
  key: string
  title: string
  src: string
  analysis: Analysis
}

const TITLES: Record<string, string> = {
  breakfast: 'Porridge & coffee',
  lunch: 'Chicken caesar',
  snack: 'Apple, nuts & a cookie',
  dinner: 'Spaghetti bolognese',
  latenight: 'Pizza & cola',
  dal: 'Dal, rice & roti',
}

const data = raw as unknown as Record<string, Analysis>

export const SAMPLES: Sample[] = Object.keys(TITLES)
  .filter((k) => data[k])
  .map((key) => ({ key, title: TITLES[key], src: `/samples/${key}.jpg`, analysis: data[key] }))

export function sampleAnalysis(key: string): Analysis {
  const a = SAMPLES.find((s) => s.key === key)!.analysis
  return { ...a, source: 'sample', items: a.items.map((i) => ({ ...i, id: uid(), seenAs: i.name, seenKcal: i.kcal })) }
}

function at(day: string, hour: number, min = 0) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, hour, min).getTime()
}

/**
 * A sample log that reads the same whenever a judge opens it: three honest past days (pizza
 * night included, logged like any other plate), yesterday's ordinary spaghetti dinner
 * photographed and never logged (so Morsel is already nibbling), and today's breakfast and
 * lunch if the clock has passed them. The missed plate is deliberately unremarkable: Morsel
 * minds missing food, not which food.
 */
export function buildDemo(now = Date.now()): { photos: Photo[]; meals: Meal[] } {
  const photos: Photo[] = []
  const meals: Meal[] = []
  const add = (key: string, t: number, logged: boolean, label?: string) => {
    const s = SAMPLES.find((x) => x.key === key)
    if (!s || t > now) return
    const pid = uid()
    const p: Photo = { id: pid, takenAt: t, day: dayKey(t), src: s.src, aspect: 1, analysis: sampleAnalysis(key) }
    if (logged) {
      const items: FoodItem[] = p.analysis!.items.map((i) => ({ ...i }))
      const m: Meal = {
        id: uid(),
        photoId: pid,
        loggedAt: t + 4 * 60_000,
        eatenAt: t,
        day: p.day,
        label: label ?? mealLabelFor(t),
        items,
        estimateKcal: p.analysis!.estimateKcal,
      }
      p.mealId = m.id
      meals.push(m)
    }
    photos.push(p)
  }
  const today = dayKey(now)
  const d = (n: number) => shiftDay(today, n)
  add('breakfast', at(d(-3), 8, 20), true)
  add('dal', at(d(-3), 13, 10), true)
  add('snack', at(d(-3), 16, 40), true)
  add('lunch', at(d(-2), 12, 35), true)
  add('latenight', at(d(-2), 19, 45), true, 'Dinner')
  add('breakfast', at(d(-1), 8, 5), true)
  add('dal', at(d(-1), 13, 15), true)
  add('dinner', at(d(-1), 19, 40), false) // the plate Morsel never got
  add('breakfast', at(today, 8, 10), true)
  add('lunch', at(today, 12, 40), true)
  return { photos, meals }
}
