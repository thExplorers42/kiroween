import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { ledgerLines } from './ledger'
import { computeHunger } from './hunger'
import { dayKey, shiftDay } from './day'
import { copy } from '../copy'
import type { FoodGroup, FoodItem, Meal, Photo } from './types'

const TODAY = '2026-12-03'

function at(day: string, hour: number, min = 10): number {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, hour, min).getTime()
}

function item(kcal: number, group: FoodGroup = 'veg'): FoodItem {
  return {
    id: `i-${group}-${kcal}`,
    name: 'Food',
    portion: '1',
    grams: 80,
    kcal,
    protein: group === 'protein' ? 20 : 0,
    carbs: 0,
    fat: 0,
    fibre: group === 'grain' ? 6 : 0,
    group,
    confidence: 1,
    bbox: null,
  }
}

function meal(day: string, hour: number, kcal = 400, groups: FoodGroup[] = ['veg', 'protein']): Meal {
  const t = at(day, hour)
  return {
    id: `m-${day}-${hour}-${kcal}`,
    loggedAt: t,
    eatenAt: t,
    day,
    label: 'Meal',
    items: groups.map((g, i) => ({ ...item(Math.round(kcal / groups.length), g), id: `i-${day}-${i}` })),
  }
}

function photo(day: string, hour: number, extra: Partial<Photo> = {}): Photo {
  return { id: `p-${day}-${hour}`, takenAt: at(day, hour, 0), day, aspect: 1, ...extra }
}

describe('ledgerLines', () => {
  const now = at(TODAY, 16, 0)

  it('starts the record from one honest plate', () => {
    const m = meal(TODAY, 13, 180, ['fruit', 'grain'])
    const lines = ledgerLines([m], now, [], [])
    expect(lines.map((l) => l.id)).toEqual(['when', 'variety', 'return'])
    expect(lines.every((l) => l.tone === 'note')).toBe(true)
    expect(lines[0].text).toBe(copy.record.showedUp(new Date(m.eatenAt!).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })))
    expect(lines.find((l) => l.id === 'variety')?.text).toBe(copy.record.variety('fruit and grain'))
    expect(lines.find((l) => l.id === 'return')?.text).toBe(copy.record.starts)
  })

  it('names the usual hours once a pattern exists, without a score', () => {
    const meals = [0, 1, 2, 3].flatMap((n) => [meal(shiftDay(TODAY, -n), 8, 300), meal(shiftDay(TODAY, -n), 19, 500)])
    const lines = ledgerLines(meals, now, [])
    expect(lines.find((l) => l.id === 'when')?.text).toBe(copy.record.whenAnd('in the morning', 'in the evening'))
    expect(lines.find((l) => l.id === 'return')?.text).toContain('since')
  })

  it('a small honest plate is a plate shown, never a horror note', () => {
    const m = meal(TODAY, 12, 80, ['fruit'])
    const hunger = computeHunger([], [m], now)
    expect(hunger.level).toBe(0)
    const lines = ledgerLines([m], now, hunger.offences)
    expect(lines.some((l) => l.tone === 'blank')).toBe(false)
    expect(lines.find((l) => l.id === 'variety')?.text).toBe(copy.record.varietyOne('fruit'))
  })

  it('kcal never changes the note', () => {
    const shape = (kcal: number) => ledgerLines([meal(TODAY, 13, kcal, ['veg'])], now, []).map((l) => `${l.id}:${l.tone}:${l.text}`)
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 8000 }), fc.integer({ min: 0, max: 8000 }), (a, b) => {
        expect(shape(a)).toEqual(shape(b))
      }),
    )
  })

  it('horror is the unlogged plate and the shaved count, not a small day', () => {
    const lines = ledgerLines(
      [meal(TODAY, 12, 40)],
      now,
      [
        { kind: 'unlogged', photoId: 'p', since: now - 1000 },
        { kind: 'underlogged', photoId: 'q', since: now - 1000 },
      ],
    )
    expect(lines.filter((l) => l.tone === 'blank').map((l) => l.id)).toEqual(['blank', 'shaved'])
    expect(lines.find((l) => l.id === 'return')?.tone).toBe('note')
  })

  it('a plate still inside the grace period is waiting, not a blank page', () => {
    const p = photo(TODAY, 15, { id: 'wait' })
    const lines = ledgerLines([], at(TODAY, 15, 20), [], [p])
    expect(lines.map((l) => l.id)).toEqual(['waiting'])
    expect(lines[0].text).toBe(copy.record.waiting)
  })

  it('coming back after a blank day says so, without a counter', () => {
    const meals = [meal(shiftDay(TODAY, -3), 12, 200), meal(TODAY, 9, 200)]
    const text = ledgerLines(meals, now, []).find((l) => l.id === 'return')?.text
    expect(text).toBe(copy.record.cameBackBlank)
    expect(text?.toLowerCase()).not.toContain('streak')
  })

  it('two days in a row is coming back', () => {
    const meals = [meal(shiftDay(TODAY, -1), 12), meal(TODAY, 12)]
    expect(ledgerLines(meals, now, []).find((l) => l.id === 'return')?.text).toBe(copy.record.cameBack)
  })

  it('uses today as the day key of now', () => {
    expect(dayKey(now)).toBe(TODAY)
  })
})
