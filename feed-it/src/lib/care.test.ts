import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ACTIVITY_DAYS, CARE_LINKS, lowIntakeDays, lowIntakeThreshold, LOW_DAYS_TRIGGER, LOW_INTAKE_KCAL, shouldShowCare, WINDOW_DAYS } from './care'
import { computeHunger } from './hunger'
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

const TARGET = DEFAULT_SETTINGS.targetKcal
const S = (targetKcal = TARGET, careDismissedUntil?: string): Settings => ({ ...DEFAULT_SETTINGS, targetKcal, careDismissedUntil })
const targetArb = fc.integer({ min: 24, max: 100 }).map((n) => n * 50)
const ago = (n: number) => shiftDay(TODAY, -n)

describe('care examples', () => {
  it('shows with 3 of 4 low days, hides with 2', () => {
    expect(shouldShowCare(daysFrom([800, 900, 700, 2000], consecutive(4)), S(), NOW)).toBe(true)
    expect(shouldShowCare(daysFrom([800, 2000, 900, 2000], consecutive(4)), S(), NOW)).toBe(false)
  })
  it('two logged days are not enough (earlier days precede the first log)', () => {
    expect(lowIntakeDays(daysFrom([500, 500], [1, 2]), S(), NOW)).toEqual([ago(1), ago(2)])
    expect(shouldShowCare(daysFrom([500, 500], [1, 2]), S(), NOW)).toBe(false)
  })
  it('stopped logging: meals on -6 and -5 only shows the note', () => {
    const meals = daysFrom([2500, 2500], [6, 5])
    expect(lowIntakeDays(meals, S(), NOW)).toEqual([ago(1), ago(2), ago(3), ago(4)])
    expect(shouldShowCare(meals, S(), NOW)).toBe(true)
  })
  it('only log 8 days ago plus one meal yesterday: no low days, no note (return after a break)', () => {
    const meals = daysFrom([300, 1500], [8, 1])
    expect(lowIntakeDays(meals, S(), NOW)).toEqual([])
    expect(shouldShowCare(meals, S(), NOW)).toBe(false)
  })
  it('first meal today gives no low days', () => {
    expect(lowIntakeDays([mealOn(TODAY, [100])], S(), NOW)).toEqual([])
  })
  it('meals on -1 and -2 only gives 2 low days', () => {
    expect(lowIntakeDays(daysFrom([300, 300], [1, 2]), S(), NOW)).toHaveLength(2)
  })
  it('last log on -8 shows nothing', () => {
    const meals = daysFrom([100], [8])
    expect(lowIntakeDays(meals, S(), NOW)).toEqual([])
    expect(shouldShowCare(meals, S(), NOW)).toBe(false)
  })
  it('threshold follows the target: 3000 -> 1500, 1200 -> 1000', () => {
    expect(lowIntakeDays(daysFrom([1400], [1]), S(3000), NOW)).toHaveLength(1)
    expect(lowIntakeDays(daysFrom([1500], [1]), S(3000), NOW)).toHaveLength(0)
    expect(lowIntakeDays(daysFrom([999], [1]), S(1200), NOW)).toHaveLength(1)
    expect(lowIntakeDays(daysFrom([1000], [1]), S(1200), NOW)).toHaveLength(0)
  })
  it('999 is low, 1000 is not', () => {
    expect(lowIntakeDays(daysFrom([999], [1]), S(), NOW)).toHaveLength(1)
    expect(lowIntakeDays(daysFrom([1000], [1]), S(), NOW)).toHaveLength(0)
  })
  it('a meal with zero items is a logged day with total 0', () => {
    expect(lowIntakeDays([mealOn(ago(1), [])], S(), NOW)).toEqual([ago(1)])
  })
  it('today is excluded', () => {
    const meals = [...daysFrom([500, 500], [1, 2]), mealOn(TODAY, [100])]
    expect(shouldShowCare(meals, S(), NOW)).toBe(false)
  })
  it('dismissal hides until the stored day has passed', () => {
    const meals = daysFrom([500, 500, 500], [1, 2, 3])
    expect(shouldShowCare(meals, S(TARGET, shiftDay(TODAY, 6)), NOW)).toBe(false)
    expect(shouldShowCare(meals, S(TARGET, shiftDay(TODAY, -1)), NOW)).toBe(true)
  })
})

describe('care properties', () => {
  /** Day offset (1..10 days back) -> kcal parts of one meal; absent = empty day. */
  const logsArb = fc.dictionary(
    fc.integer({ min: 1, max: 10 }).map(String),
    fc.array(fc.integer({ min: 0, max: 2500 }), { minLength: 0, maxLength: 4 }),
  )
  const build = (logs: Record<string, number[]>, today: number[] = []) => {
    const meals = Object.entries(logs).map(([k, parts]) => mealOn(ago(Number(k)), parts))
    if (today.length) meals.push(mealOn(TODAY, today))
    return meals
  }
  const todayArb = fc.array(fc.integer({ min: 0, max: 6000 }), { maxLength: 3 })

  it('P1: adding items to a logged day only removes low days', () => {
    fc.assert(
      fc.property(logsArb, targetArb, fc.integer({ min: 0, max: 3000 }), fc.nat(), (logs, target, extra, pick) => {
        const keys = Object.keys(logs)
        fc.pre(keys.length > 0)
        const k = keys[pick % keys.length]
        const before = lowIntakeDays(build(logs), S(target), NOW)
        const after = lowIntakeDays(build({ ...logs, [k]: [...logs[k], extra] }), S(target), NOW)
        for (const d of after) expect(before).toContain(d)
      }),
    )
  })

  it('P2: a meal on an empty finished day on or after the first active day never adds low days', () => {
    fc.assert(
      fc.property(logsArb, targetArb, fc.integer({ min: 1, max: 10 }), fc.array(fc.integer({ min: 0, max: 3000 }), { maxLength: 3 }), (logs, target, day, parts) => {
        fc.pre(Object.keys(logs).length > 0 && !(String(day) in logs))
        // First active day = earliest log inside the 7 finished days (largest offset <= 7). 0 when none,
        // which makes every day (>= 1) fail the precondition, so no extra precondition is needed.
        const firstActive = Math.max(0, ...Object.keys(logs).map(Number).filter((k) => k <= 7))
        fc.pre(day <= firstActive)
        const before = lowIntakeDays(build(logs), S(target), NOW).length
        const after = lowIntakeDays(build({ ...logs, [day]: parts }), S(target), NOW).length
        expect(after).toBeLessThanOrEqual(before)
      }),
    )
  })

  it('P3: result is within the 4 finished days, not before the first active day, newest first', () => {
    fc.assert(
      fc.property(logsArb, todayArb, targetArb, (logs, today, target) => {
        const meals = build(logs, today)
        const out = lowIntakeDays(meals, S(target), NOW)
        const window = [1, 2, 3, 4].map(ago)
        const recent = new Set([1, 2, 3, 4, 5, 6, 7].map(ago))
        const first = meals.map((m) => m.day).filter((d) => recent.has(d)).sort()[0]
        for (const d of out) {
          expect(window).toContain(d)
          expect(d >= first).toBe(true)
          expect(d < TODAY).toBe(true)
        }
        expect(out).toEqual([...out].sort().reverse())
      }),
    )
    expect(lowIntakeDays([], S(), NOW)).toEqual([])
  })

  it('P3b: meals older than the 7 finished days never change the result', () => {
    fc.assert(
      fc.property(logsArb, todayArb, targetArb, fc.integer({ min: 8, max: 40 }), fc.array(fc.integer({ min: 0, max: 3000 }), { maxLength: 3 }), (logs, today, target, old, parts) => {
        const base: Record<string, number[]> = {}
        for (const [k, v] of Object.entries(logs)) if (Number(k) <= 7) base[k] = v
        const withOld = [...build(base, today), mealOn(ago(old), parts)]
        expect(lowIntakeDays(withOld, S(target), NOW)).toEqual(lowIntakeDays(build(base, today), S(target), NOW))
      }),
    )
  })

  it('P4: no meal on the 7 finished days gives no low days and no note', () => {
    fc.assert(
      fc.property(logsArb, todayArb, targetArb, (logs, today, target) => {
        const quiet: Record<string, number[]> = {}
        for (const [k, v] of Object.entries(logs)) if (Number(k) > 7) quiet[k] = v
        const meals = build(quiet, today)
        expect(lowIntakeDays(meals, S(target), NOW)).toEqual([])
        expect(shouldShowCare(meals, S(target), NOW)).toBe(false)
      }),
    )
  })

  it('P5: logs only on -5..-7 make all four window days low and show the note', () => {
    const logs = fc.dictionary(fc.constantFrom('5', '6', '7'), fc.array(fc.integer({ min: 0, max: 4000 }), { maxLength: 3 }))
    fc.assert(
      fc.property(logs, targetArb, (l, target) => {
        const earliestOldEnough = Object.keys(l).some((k) => Number(k) >= 5)
        fc.pre(earliestOldEnough)
        const meals = build(l)
        expect(lowIntakeDays(meals, S(target), NOW)).toEqual([1, 2, 3, 4].map(ago))
        expect(shouldShowCare(meals, S(target), NOW)).toBe(true)
      }),
    )
  })

  it('P6: threshold is max(1000, half the target); a day is low exactly below it', () => {
    fc.assert(
      fc.property(targetArb, fc.integer({ min: 0, max: 4000 }), (target, total) => {
        const th = lowIntakeThreshold(S(target))
        expect(th).toBeGreaterThanOrEqual(1000)
        expect(th).toBe(target <= 2000 ? 1000 : 0.5 * target)
        const low = lowIntakeDays([mealOn(ago(1), [total])], S(target), NOW).length === 1
        expect(low).toBe(total < th)
      }),
    )
    for (const t of [NaN, Infinity, -Infinity]) expect(lowIntakeThreshold({ targetKcal: t })).toBe(LOW_INTAKE_KCAL)
  })

  it('P6b: raising the target never removes a low day', () => {
    fc.assert(
      fc.property(logsArb, targetArb, targetArb, (logs, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a]
        const before = lowIntakeDays(build(logs), S(lo), NOW)
        const after = lowIntakeDays(build(logs), S(hi), NOW)
        for (const d of before) expect(after).toContain(d)
      }),
    )
  })

  it('P7: a covering dismissal always hides; otherwise shown iff >= 3 low days', () => {
    fc.assert(
      fc.property(logsArb, todayArb, targetArb, fc.integer({ min: -10, max: 30 }), (logs, today, target, ahead) => {
        const meals = build(logs, today)
        const until = shiftDay(TODAY, ahead)
        const shown = shouldShowCare(meals, S(target, until), NOW)
        if (until >= TODAY) expect(shown).toBe(false)
        else expect(shown).toBe(lowIntakeDays(meals, S(target), NOW).length >= LOW_DAYS_TRIGGER)
      }),
    )
  })

  it('P8: trigger and window constants', () => {
    expect(LOW_DAYS_TRIGGER).toBe(3)
    expect(WINDOW_DAYS).toBe(4)
    expect(ACTIVITY_DAYS).toBe(7)
  })

  // C1 and C3 of the old design (older days ignored; empty days change nothing) are replaced
  // by P3/P4: empty days now count from the first logged day, so C3 no longer holds on purpose.

  it('splitting a day into several meals equals one meal of the same total', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 800 }), { minLength: 1, maxLength: 5 }), (parts) => {
        const total = parts.reduce((a, b) => a + b, 0)
        const split = lowIntakeDays([mealOn(ago(1), parts)], S(), NOW)
        const whole = lowIntakeDays([mealOn(ago(1), [total])], S(), NOW)
        expect(split).toEqual(whole)
      }),
    )
  })

  it('C4: a dismissal covering today always hides the note', () => {
    fc.assert(
      fc.property(logsArb, fc.integer({ min: 0, max: 30 }), (logs, ahead) => {
        expect(shouldShowCare(build(logs), S(TARGET, shiftDay(TODAY, ahead)), NOW)).toBe(false)
      }),
    )
  })
})

describe('care is separate from hunger', () => {
  it('computeHunger with no photos is calm for any past-only meals', () => {
    const logsArb = fc.array(fc.tuple(fc.integer({ min: 1, max: 30 }), fc.integer({ min: 0, max: 3000 })), { maxLength: 10 })
    fc.assert(
      fc.property(logsArb, (logs) => {
        const meals = logs.map(([d, k], i) => ({ ...mealOn(ago(d), [k]), id: `m${i}` }))
        const h = computeHunger([], meals, NOW)
        expect(h.level).toBe(0)
        expect(h.offences).toEqual([])
        expect(h.bites).toEqual({})
      }),
    )
  })
  it('hunger.ts does not import care.ts', () => {
    const src = readFileSync(resolve(__dirname, 'hunger.ts'), 'utf8')
    expect(src).not.toContain("from './care'")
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
