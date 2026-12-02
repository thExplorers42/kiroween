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
  return { ...a, source: 'sample', items: a.items.map((i) => ({ ...i, id: uid(), seenAs: i.name })) }
}

function at(day: string, hour: number, min = 0) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, hour, min).getTime()
}

/**
 * A sample log: three honest past days, plus a recent stretch with two logged plates
 * and one photographed plate that never got logged (so Morsel is already nibbling).
 * Times are relative to now so the honesty window always applies.
 */
export function buildDemo(now = Date.now()): { photos: Photo[]; meals: Meal[] } {
  const photos: Photo[] = []
  const meals: Meal[] = []
  const add = (key: string, t: number, logged: boolean, label?: string) => {
    const s = SAMPLES.find((x) => x.key === key)
    if (!s) return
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
  add('dal', at(shiftDay(today, -3), 13, 10), true)
  add('snack', at(shiftDay(today, -3), 16, 40), true)
  add('breakfast', at(shiftDay(today, -2), 8, 5), true)
  add('dinner', at(shiftDay(today, -2), 19, 45), true)
  add('lunch', at(shiftDay(today, -1), 12, 50), true)
  add('dal', at(shiftDay(today, -1), 20, 15), true)
  const H = 3_600_000
  // Labels are fixed so the story reads the same whatever time a judge opens it.
  add('breakfast', now - 7.5 * H, true, 'Breakfast')
  add('lunch', now - 5.5 * H, true, 'Lunch')
  add('latenight', now - 4.2 * H, false) // the plate Morsel never got
  return { photos, meals }
}
