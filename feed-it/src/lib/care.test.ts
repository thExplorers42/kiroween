import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { CARE_LINKS, lowIntakeDays, LOW_INTAKE_KCAL, shouldShowCare, WINDOW_DAYS } from './care'
import { dayKey, shiftDay } from './day'
import type { FoodItem, Meal, Settings } from './types'
import { DEFAULT_SETTINGS } from './types'

const NOW = new Date(2026, 9, 31, 19, 0).getTime()
const TODAY = dayKey(NOW)

const item = (kcal: number): FoodItem => ({
  id: 'i', name: 'Food', portion: '1', grams: 100, kcal, protein: 0, carbs: 0, fat: 0,
  fibre: 0, group: 'other', confidence: 0.8, bbox: null,
})
const mealOn = (day: string, kcals: number[]): Meal => ({
  id: `m-${day}`, loggedAt: NOW, day, label: 'x', items: kcals.map(item),
})
/** totals[0] is the most recent completed day; offsets[i] is how many days back. */
const daysFrom = (totals: number[], offsets: number[]) => totals.map((t, i) => mealOn(shiftDay(TODAY, -offsets[i]), [t]))
const consecutive = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

describe('care examples', () => {
  it('shows with 3 of 4 low days, hides with 2', () => {
    expect(shouldShowCare(daysFrom([800, 900, 700, 2000], consecutive(4)), DEFAULT_SETTINGS, NOW)).toBe(true)
    expect(shouldShowCare(daysFrom([800, 2000, 900, 2000], consecutive(4)), DEFAULT_SETTINGS, NOW)).toBe(false)
  })
  it('two logged days are not enough', () => {
    expect(shouldShowCare(daysFrom([500, 500], [1, 2]), DEFAULT_SETTINGS, NOW)).toBe(false)
  })
  it('999 is low, 1000 is not', () => {
    expect(lowIntakeDays(daysFrom([999], [1]), NOW)).toHaveLength(1)
    expect(lowIntakeDays(daysFrom([1000], [1]), NOW)).toHaveLength(0)
  })
  it('today is excluded', () => {
    const meals = [...daysFrom([500, 500], [1, 2]), mealOn(TODAY, [100])]
    expect(shouldShowCare(meals, DEFAULT_SETTINGS, NOW)).toBe(false)
  })
  it('dismissal hides until the stored day has passed', () => {
    const meals = daysFrom([500, 500, 500], [1, 2, 3])
    const s = (careDismissedUntil?: string): Settings => ({ ...DEFAULT_SETTINGS, careDismissedUntil })
    expect(shouldShowCare(meals, s(shiftDay(TODAY, 6)), NOW)).toBe(false)
    expect(shouldShowCare(meals, s(shiftDay(TODAY, -1)), NOW)).toBe(true)
  })
})

describe('care properties', () => {
  const totalsArb = fc.array(fc.integer({ min: 0, max: 4000 }), { minLength: 0, maxLength: 12 })
  const todayArb = fc.array(fc.integer({ min: 0, max: 6000 }), { maxLength: 4 })

  it('P5 / C2: shows exactly when >=3 of the 4 latest completed logged days are under 1000', () => {
    fc.assert(
      fc.property(totalsArb, todayArb, (totals, today) => {
        const meals = daysFrom(totals, consecutive(totals.length))
        if (today.length) meals.push(mealOn(TODAY, today))
        const low = totals.slice(0, WINDOW_DAYS).filter((t) => t < LOW_INTAKE_KCAL).length
        const shown = shouldShowCare(meals, DEFAULT_SETTINGS, NOW)
        if (low < 3) expect(shown).toBe(false)
        expect(shown).toBe(low >= 3)
      }),
    )
  })

  it('C1: days older than the 4 most recent logged days have no effect', () => {
    fc.assert(
      fc.property(totalsArb, totalsArb, (recent, older) => {
        const head = recent.slice(0, WINDOW_DAYS)
        const a = daysFrom(head, consecutive(head.length))
        const b = [...a, ...daysFrom(older, older.map((_, i) => head.length + i + 1))]
        if (head.length < WINDOW_DAYS) return // older days would enter the window
        expect(shouldShowCare(b, DEFAULT_SETTINGS, NOW)).toBe(shouldShowCare(a, DEFAULT_SETTINGS, NOW))
      }),
    )
  })

  it('C3: empty days between logged days change nothing', () => {
    fc.assert(
      fc.property(totalsArb, fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 12, maxLength: 12 }), (totals, gaps) => {
        let off = 0
        const spaced = totals.map((_, i) => (off += 1 + gaps[i]))
        const tight = shouldShowCare(daysFrom(totals, consecutive(totals.length)), DEFAULT_SETTINGS, NOW)
        expect(shouldShowCare(daysFrom(totals, spaced), DEFAULT_SETTINGS, NOW)).toBe(tight)
      }),
    )
  })

  it('splitting a day into several meals equals one meal of the same total', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 800 }), { minLength: 1, maxLength: 5 }), (parts) => {
        const total = parts.reduce((a, b) => a + b, 0)
        const split = lowIntakeDays([mealOn(shiftDay(TODAY, -1), parts)], NOW)
        const whole = lowIntakeDays([mealOn(shiftDay(TODAY, -1), [total])], NOW)
        expect(split).toEqual(whole)
      }),
    )
  })

  it('C4: a dismissal covering today always hides the note', () => {
    fc.assert(
      fc.property(totalsArb, fc.integer({ min: 0, max: 30 }), (totals, ahead) => {
        const meals = daysFrom(totals, consecutive(totals.length))
        const s: Settings = { ...DEFAULT_SETTINGS, careDismissedUntil: shiftDay(TODAY, ahead) }
        expect(shouldShowCare(meals, s, NOW)).toBe(false)
      }),
    )
  })
})

describe('CARE_LINKS', () => {
  it('is exactly Beat, NEDA and Find a helpline, all https', () => {
    expect(CARE_LINKS.map((l) => l.label)).toEqual(['Beat (UK)', 'NEDA (US)', 'Find a helpline (anywhere)'])
    expect(CARE_LINKS).toHaveLength(3)
    const hosts = CARE_LINKS.map((l) => new URL(l.href))
    expect(hosts.every((u) => u.protocol === 'https:')).toBe(true)
    expect(hosts.map((u) => u.hostname)).toEqual([
      'www.beateatingdisorders.org.uk',
      'www.nationaleatingdisorders.org',
      'findahelpline.com',
    ])
  })
})
