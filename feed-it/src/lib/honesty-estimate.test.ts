import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { looksUnderlogged, seenEstimate } from './hunger'
import { scaleItem } from '../components/ItemEditor'
import type { FoodItem } from './types'

const base = (kcal: number, extra: Partial<FoodItem> = {}): FoodItem => ({
  id: Math.random().toString(36), name: 'Pasta', portion: '1 plate', grams: 300, kcal, protein: 10, carbs: 60, fat: 8, fibre: 4,
  group: 'grain', confidence: 0.9, bbox: null, seenKcal: kcal, ...extra,
})

describe('honesty estimate follows declared portions, not typed numbers', () => {
  it('a smaller portion chip is honest: never under-logged', () => {
    fc.assert(fc.property(fc.integer({ min: 150, max: 3000 }), fc.constantFrom(0.5, 1, 1.5, 2), (k, m) => {
      const it = scaleItem(base(k), m, base(k))
      expect(looksUnderlogged([it])).toBe(false)
      expect(seenEstimate([it])).toBe(Math.round(k * m))
    }))
  })
  it('removing an item is honest: the estimate only counts what is still listed', () => {
    const items = [base(600), base(400)]
    expect(seenEstimate(items.slice(0, 1))).toBe(600)
    expect(looksUnderlogged(items.slice(0, 1))).toBe(false)
  })
  it('typing a number under 60% of what was seen is the signal', () => {
    expect(looksUnderlogged([{ ...base(900), kcal: 300 }])).toBe(true)
    expect(looksUnderlogged([{ ...base(900), kcal: 600 }])).toBe(false)
  })
  it('items without a model reference (added by hand, offline placeholders) never trigger it', () => {
    expect(looksUnderlogged([{ ...base(900), seenKcal: undefined, kcal: 10 }])).toBe(false)
  })
})
