import { describe, expect, it } from 'vitest'
import { computeHunger, findOffences, GRACE_MS, WINDOW_MS } from './hunger'
import { lowIntakeDays, shouldShowCare, fullnessWord } from './care'
import { computeBalance, nextCraving } from './balance'
import { copy } from '../copy'
import { UNDERLOG_RATIO } from './hunger'
import { sumItems } from './day'
import { applyCorrections, isMeaningfulEdit, normName, toCorrection } from './corrections'
import { dayKey, shiftDay } from './day'
import type { FoodItem, Meal, Photo } from './types'
import { DEFAULT_SETTINGS } from './types'

const H = 3_600_000
const NOW = new Date(2026, 9, 31, 19, 0).getTime() // Halloween, 7pm

const item = (kcal: number, extra: Partial<FoodItem> = {}): FoodItem => ({
  id: Math.random().toString(36),
  name: 'Food',
  portion: '1',
  grams: 100,
  kcal,
  protein: 0,
  carbs: 0,
  fat: 0,
  fibre: 0,
  group: 'other',
  confidence: 0.8,
  bbox: null,
  ...extra,
})
const photo = (id: string, takenAt: number, extra: Partial<Photo> = {}): Photo => ({ id, takenAt, day: dayKey(takenAt), aspect: 1, ...extra })
const meal = (id: string, loggedAt: number, kcal: number, extra: Partial<Meal> = {}): Meal => ({
  id,
  loggedAt,
  day: dayKey(loggedAt),
  label: 'Meal',
  items: [item(kcal)],
  ...extra,
})

describe('honesty: offences', () => {
  it('ignores an unlogged photo inside the grace period', () => {
    expect(findOffences([photo('p', NOW - GRACE_MS + 1000)], [], NOW)).toEqual([])
  })
  it('flags an unlogged photo after the grace period', () => {
    const o = findOffences([photo('p', NOW - 2 * H)], [], NOW)
    expect(o).toHaveLength(1)
    expect(o[0].kind).toBe('unlogged')
  })
  it('forgives photos older than the window', () => {
    expect(findOffences([photo('p', NOW - WINDOW_MS - H)], [], NOW)).toEqual([])
  })
  it('lets released photos go', () => {
    expect(findOffences([photo('p', NOW - 2 * H, { released: true })], [], NOW)).toEqual([])
  })
  it('flags a log shaved far below the model estimate', () => {
    const m = meal('m', NOW - H, 300, { estimateKcal: 900, photoId: 'p' })
    const o = findOffences([photo('p', NOW - H, { mealId: 'm' })], [m], NOW)
    expect(o.map((x) => x.kind)).toEqual(['underlogged'])
  })
  it('accepts a log within reason of the estimate', () => {
    const m = meal('m', NOW - H, 700, { estimateKcal: 900 })
    expect(findOffences([photo('p', NOW - H, { mealId: 'm' })], [m], NOW)).toEqual([])
  })
  it('skips the honesty check when there was no real estimate (offline placeholder)', () => {
    const m = meal('m', NOW - H, 50, { estimateKcal: 0 })
    expect(findOffences([photo('p', NOW - H, { mealId: 'm' })], [m], NOW)).toEqual([])
  })
})

describe('honesty: hunger never depends on eating less', () => {
  it('an honest, tiny day keeps Morsel at level 0', () => {
    const m = meal('m', NOW - 2 * H, 120, { estimateKcal: 130 })
    const h = computeHunger([photo('p', NOW - 2 * H, { mealId: 'm' })], [m], NOW)
    expect(h.level).toBe(0)
    expect(h.mood).not.toMatch(/hungry|ravenous/)
  })
  it('a day with no photos and no meals never nibbles', () => {
    const h = computeHunger([], [], NOW)
    expect(h.level).toBe(0)
    expect(Object.keys(h.bites)).toHaveLength(0)
  })
  it('a big honest day also stays at level 0', () => {
    const m = meal('m', NOW - 2 * H, 3500, { estimateKcal: 3400 })
    expect(computeHunger([photo('p', NOW - 2 * H, { mealId: 'm' })], [m], NOW).level).toBe(0)
  })
})

describe('nibbling', () => {
  const logged = [1, 2, 3, 4, 5, 6].map((i) => photo(`ok${i}`, NOW - 30 * H + i * H, { mealId: `m${i}` }))
  const meals = logged.map((p) => meal(p.mealId!, p.takenAt, 500, { estimateKcal: 500 }))
  it('bites other photos, never the offending one, and grows with offences', () => {
    const one = computeHunger([...logged, photo('bad', NOW - 2 * H)], meals, NOW)
    expect(one.level).toBe(1)
    expect(Object.keys(one.bites)).toHaveLength(2)
    expect(one.bites.bad).toBeUndefined()
    const two = computeHunger([...logged, photo('bad', NOW - 2 * H), photo('bad2', NOW - 1.5 * H)], meals, NOW)
    expect(two.level).toBe(2)
    expect(Object.keys(two.bites)).toHaveLength(4)
  })
  it('heals completely once the photo is logged', () => {
    const fixed = computeHunger([...logged, photo('bad', NOW - 2 * H, { mealId: 'mbad' })], [...meals, meal('mbad', NOW, 600)], NOW)
    expect(fixed.level).toBe(0)
    expect(fixed.bites).toEqual({})
  })
  it('caps at level 3 with stages in 1..3', () => {
    const bad = [1, 2, 3, 4, 5].map((i) => photo(`b${i}`, NOW - 6 * H - i * 60_000))
    const h = computeHunger([...logged, ...bad], meals, NOW)
    expect(h.level).toBe(3)
    for (const s of Object.values(h.bites)) expect([1, 2, 3]).toContain(s)
  })
})

describe('care check-in', () => {
  const today = dayKey(NOW)
  const dayMeal = (offset: number, kcal: number) => {
    const d = shiftDay(today, offset)
    const [y, m, dd] = d.split('-').map(Number)
    return meal(`d${offset}`, new Date(y, m - 1, dd, 13).getTime(), kcal)
  }
  it('shows after 3 of the last 4 logged days are very low', () => {
    const meals = [dayMeal(-1, 600), dayMeal(-2, 700), dayMeal(-3, 2000), dayMeal(-4, 500)]
    expect(lowIntakeDays(meals, DEFAULT_SETTINGS, NOW)).toHaveLength(3)
    expect(shouldShowCare(meals, DEFAULT_SETTINGS, NOW)).toBe(true)
  })
  it('does not count today (the day is not over)', () => {
    const meals = [meal('t', NOW - H, 100), dayMeal(-1, 600), dayMeal(-2, 1800), dayMeal(-3, 1900)]
    expect(shouldShowCare(meals, DEFAULT_SETTINGS, NOW)).toBe(false)
  })
  it('shows when logging has stopped (meals on -6 and -5 only)', () => {
    const meals = [dayMeal(-6, 2000), dayMeal(-5, 2000)]
    expect(lowIntakeDays(meals, DEFAULT_SETTINGS, NOW)).toHaveLength(4)
    expect(shouldShowCare(meals, DEFAULT_SETTINGS, NOW)).toBe(true)
  })
  it('respects dismissal', () => {
    const meals = [dayMeal(-1, 600), dayMeal(-2, 700), dayMeal(-3, 500)]
    expect(shouldShowCare(meals, { ...DEFAULT_SETTINGS, careDismissedUntil: shiftDay(today, 2) }, NOW)).toBe(false)
  })
  it('fullness words never rank a small day as an achievement', () => {
    expect(fullnessWord(300, 2000)).not.toMatch(/great|good|well done|perfect/i)
  })
})

describe('balance (appearance), independent of calories', () => {
  it('a varied plate scores higher on variety than a single food', () => {
    const varied = computeBalance([
      item(100, { group: 'veg', grams: 160 }),
      item(200, { group: 'protein', protein: 30 }),
      item(200, { group: 'grain', fibre: 6 }),
    ])
    const single = computeBalance([item(800, { group: 'treat' })])
    expect(varied.variety).toBeGreaterThan(single.variety)
    expect(varied.veg).toBeGreaterThan(0)
    expect(single.veg).toBe(0)
  })
  it('more calories of the same food do not improve balance', () => {
    const a = computeBalance([item(300, { group: 'treat' })])
    const b = computeBalance([item(3000, { group: 'treat' })])
    expect(b).toEqual(a)
  })
  it('cravings only ever suggest adding something', () => {
    const c = nextCraving(computeBalance([item(500, { group: 'grain' })]))
    expect(c).toBeTruthy()
    expect(c).not.toMatch(/less|skip|avoid|cut/i)
  })
})

describe('corrections memory', () => {
  it('normalises names', () => {
    expect(normName('Banana (sliced)')).toBe(normName('bananas'))
  })
  it('remembers a meaningful edit and re-applies it', () => {
    const orig = item(400, { name: 'Garlic bread' })
    const edited = { ...orig, name: 'Sourdough garlic toast', kcal: 220 }
    expect(isMeaningfulEdit(orig, edited)).toBe(true)
    const c = toCorrection('Garlic bread', edited)
    const [applied] = applyCorrections([item(340, { name: 'Garlic bread', bbox: [0, 0, 0.2, 0.2] })], { [c.key]: c })
    expect(applied.name).toBe('Sourdough garlic toast')
    expect(applied.kcal).toBe(220)
    expect(applied.remembered).toBe(true)
    expect(applied.bbox).toEqual([0, 0, 0.2, 0.2])
  })
  it('keeps the model kcal when the remembered kcal is below the honesty band', () => {
    const c = toCorrection('Garlic bread', { ...item(400, { name: 'Garlic bread' }), name: 'Sourdough garlic toast', kcal: 220 })
    const [applied] = applyCorrections([item(380, { name: 'Garlic bread' })], { [c.key]: c })
    expect(applied.name).toBe('Sourdough garlic toast')
    expect(applied.kcal).toBe(380)
    expect(applied.remembered).toBe('name-only')
  })
  it('never lets an applied memory tip a meal into under-logged, but a hand edit still can', () => {
    const c = toCorrection('Garlic bread', { ...item(400, { name: 'Garlic bread' }), kcal: 100 })
    const applied = applyCorrections([item(380, { name: 'Garlic bread' })], { [c.key]: c })
    expect(sumItems(applied).kcal).toBeGreaterThanOrEqual(380 * UNDERLOG_RATIO)
    const handEdited = [{ ...applied[0], kcal: Math.round(380 * 0.3), edited: true }]
    expect(sumItems(handEdited).kcal).toBeLessThan(380 * UNDERLOG_RATIO)
  })
  it('name-only hint is plain: no digits, no units, no banned words', () => {
    for (const text of [copy.rememberedNameOnly, copy.rememberedNameOnlyHint]) {
      expect(text).not.toMatch(/\d/)
      expect(text).not.toMatch(/kcal|\bcal|\bg\b/i)
      expect(text).not.toMatch(/cheat|guilt|sin\b|naughty|junk|earn|burn|damage|slip|fail|too much|stay under|willpower|discipline|confess|limit|over\b/i)
    }
  })
  it('ignores tiny tweaks', () => {
    const orig = item(400)
    expect(isMeaningfulEdit(orig, { ...orig, kcal: 410 })).toBe(false)
  })
})
