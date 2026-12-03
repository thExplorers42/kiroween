import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { blankAfterRun, dueNotice, nextLookAt, nextNoticeCheck, parseSent, storeSent } from './notices'
import { computeHunger, GRACE_MS, WINDOW_MS } from './hunger'
import { shiftDay } from './day'
import { copy } from '../copy'
import type { FoodItem, Meal, Photo } from './types'

const TODAY = '2026-12-03'

function at(day: string, hour: number, min = 0): number {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, hour, min).getTime()
}

function item(kcal: number): FoodItem {
  return {
    id: 'i', name: 'Food', portion: '1', grams: 50, kcal, protein: 0, carbs: 0, fat: 0, fibre: 0,
    group: 'fruit', confidence: 1, bbox: null,
  }
}

function meal(day: string, hour: number, kcal = 100): Meal {
  const t = at(day, hour, 10)
  return { id: `m-${day}-${hour}`, loggedAt: t, eatenAt: t, day, label: 'Meal', items: [item(kcal)] }
}

function photo(day: string, hour: number, extra: Partial<Photo> = {}): Photo {
  return { id: `p-${day}-${hour}-${extra.mealId ?? ''}`, takenAt: at(day, hour), day, aspect: 1, ...extra }
}

describe('dueNotice', () => {
  const evening = at(TODAY, 19, 0)
  const late = at(TODAY, 23, 10)
  const morning = at(TODAY, 10, 0)

  it('whispers once in the evening about a plate past its grace', () => {
    const p = photo(TODAY, 12)
    const n = dueNotice([p], [], evening, [])
    expect(n).toMatchObject({ kind: 'evening-unlogged', key: TODAY, title: copy.notices.eveningTitle })
    expect(dueNotice([p], [], evening, [n!])).toBeNull()
  })

  it('does not whisper during the 45 minutes Morsel said it would wait', () => {
    const p = photo(TODAY, 18, { id: 'fresh' })
    const now = p.takenAt + GRACE_MS - 60_000
    expect(new Date(now).getHours()).toBeGreaterThanOrEqual(18)
    expect(dueNotice([p], [], now, [])).toBeNull()
  })

  it('switches to the midnight whisper, and does not also send the evening one', () => {
    const p = photo(TODAY, 12)
    const n = dueNotice([p], [], late, [])
    expect(n?.kind).toBe('midnight-waiting')
    expect(n?.body).toBe(copy.notices.midnightBody)
    expect(dueNotice([p], [], late, [{ kind: 'evening-unlogged', key: TODAY }])?.kind).toBe('midnight-waiting')
  })

  it('a released plate and an old plate are quiet', () => {
    expect(dueNotice([photo(TODAY, 12, { released: true })], [], evening, [])).toBeNull()
    const old = photo(TODAY, 12)
    old.takenAt = evening - WINDOW_MS - 60_000
    expect(dueNotice([old], [], evening, [])).toBeNull()
  })

  it('a small honest day never whispers, and neither does a shaved plate', () => {
    const honest = [meal(TODAY, 12, 40), meal(shiftDay(TODAY, -1), 12, 20)]
    expect(computeHunger([], honest, evening).level).toBe(0)
    expect(dueNotice([], honest, evening, [])).toBeNull()

    const logged = meal(TODAY, 12, 30)
    logged.estimateKcal = 800
    const p = photo(TODAY, 12, { mealId: logged.id })
    expect(computeHunger([p], [logged], evening).offences[0]?.kind).toBe('underlogged')
    expect(dueNotice([p], [logged], evening, [])).toBeNull()
  })

  it('kcal on shown days never creates a whisper', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 9000 }), (kcal) => {
        const meals = [meal(TODAY, 8, kcal), meal(shiftDay(TODAY, -1), 13, kcal), meal(shiftDay(TODAY, -2), 19, kcal)]
        expect(dueNotice([], meals, evening, [])).toBeNull()
        expect(dueNotice([], meals, morning, [])).toBeNull()
      }),
    )
  })

  it('whispers once when a run of shown days, however small, goes blank', () => {
    const meals = [meal(shiftDay(TODAY, -3), 8, 90), meal(shiftDay(TODAY, -2), 19, 120)]
    const n = dueNotice([], meals, morning, [])
    expect(n).toMatchObject({ kind: 'return-blank', key: shiftDay(TODAY, -1), title: copy.notices.returnTitle })
    expect(n?.body.toLowerCase()).not.toContain('streak')
    expect(dueNotice([], meals, morning, [n!])).toBeNull()
    expect(dueNotice([], [...meals, meal(TODAY, 9, 50)], morning, [])).toBeNull()
  })

  it('one shown day is not a run, and an unlogged photo owns that blank day', () => {
    expect(dueNotice([], [meal(shiftDay(TODAY, -2), 12, 80)], morning, [])).toBeNull()
    const meals = [meal(shiftDay(TODAY, -3), 8), meal(shiftDay(TODAY, -2), 8)]
    const left = photo(shiftDay(TODAY, -1), 13)
    expect(blankAfterRun([], meals, TODAY)).toBe(shiftDay(TODAY, -1))
    expect(dueNotice([left], meals, morning, [])).toBeNull()
  })

  it('still notices a break a day late, and a released plate counts as showing up', () => {
    const meals = [meal(shiftDay(TODAY, -4), 8, 70), meal(shiftDay(TODAY, -3), 8, 70)]
    expect(dueNotice([], meals, morning, [])?.key).toBe(shiftDay(TODAY, -2))
    const released = photo(shiftDay(TODAY, -1), 12, { released: true })
    expect(dueNotice([released], meals, morning, [])).toBeNull()
  })

  it('the plate whisper wins over the blank page when both could speak', () => {
    const meals = [meal(shiftDay(TODAY, -3), 8), meal(shiftDay(TODAY, -2), 8)]
    const p = photo(TODAY, 11)
    expect(dueNotice([p], meals, evening, [])?.kind).toBe('evening-unlogged')
  })
})

describe('when to look again', () => {
  it('arms the next evening, late, or morning boundary', () => {
    expect(nextLookAt(at(TODAY, 17))).toBe(at(TODAY, 18))
    expect(nextLookAt(at(TODAY, 19))).toBe(at(TODAY, 22, 30))
    expect(nextLookAt(at(TODAY, 23))).toBe(at(shiftDay(TODAY, 1), 8))
    expect(nextLookAt(at(TODAY, 7))).toBe(at(TODAY, 8))
  })

  it('looks again when a plate’s grace ends, if that is sooner', () => {
    const p = photo(TODAY, 18)
    const now = p.takenAt + 10 * 60_000
    expect(nextNoticeCheck([p], now)).toBe(p.takenAt + GRACE_MS + 1000)
    expect(nextNoticeCheck([photo(TODAY, 12, { mealId: 'm' })], at(TODAY, 17))).toBe(at(TODAY, 18))
  })
})

describe('parseSent', () => {
  it('drops garbage and keeps real marks', () => {
    expect(parseSent(null)).toEqual([])
    expect(parseSent('nope')).toEqual([])
    expect(parseSent('{"kind":"evening-unlogged"}')).toEqual([])
    const mark = { kind: 'return-blank' as const, key: '2026-12-01' }
    expect(parseSent(JSON.stringify([mark, { kind: 'nope', key: 'x' }]))).toEqual([mark])
    expect(storeSent([mark], mark)).toEqual([mark])
    expect(storeSent([mark], { kind: 'evening-unlogged', key: TODAY })).toHaveLength(2)
  })
})
