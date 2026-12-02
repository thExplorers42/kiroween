import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { computeBalance, GOALS } from './balance'
import type { FoodGroup, FoodItem } from './types'

const GROUPS: FoodGroup[] = ['veg', 'fruit', 'protein', 'grain', 'dairy', 'treat', 'drink', 'fat', 'other']
const mk = (o: Partial<FoodItem> = {}): FoodItem => ({
  id: 'i', name: 'Food', portion: '1', grams: 100, kcal: 100, protein: 0, carbs: 0, fat: 0,
  fibre: 0, group: 'other', confidence: 0.8, bbox: null, ...o,
})
const itemArb: fc.Arbitrary<FoodItem> = fc.record({
  id: fc.constant('i'), name: fc.constant('Food'), portion: fc.constant('1'),
  grams: fc.integer({ min: 0, max: 2000 }),
  kcal: fc.integer({ min: 0, max: 5000 }),
  protein: fc.integer({ min: 0, max: 200 }),
  carbs: fc.integer({ min: 0, max: 300 }),
  fat: fc.integer({ min: 0, max: 200 }),
  fibre: fc.integer({ min: 0, max: 80 }),
  group: fc.constantFrom(...GROUPS),
  confidence: fc.constant(0.8),
  bbox: fc.constant(null),
})
const itemsArb = fc.array(itemArb, { maxLength: 15 })

describe('computeBalance examples', () => {
  it('empty day is all zeros', () => {
    expect(computeBalance([])).toEqual({ veg: 0, protein: 0, fibre: 0, variety: 0, groups: [] })
  })
  it('treats and drinks alone add no balance but do not hurt', () => {
    const b = computeBalance([mk({ group: 'treat', kcal: 900 }), mk({ group: 'drink' })])
    expect([b.veg, b.protein, b.fibre, b.variety]).toEqual([0, 0, 0, 0])
  })
  it('goals fill each axis to exactly 1', () => {
    expect(computeBalance([mk({ protein: GOALS.proteinG })]).protein).toBe(1)
    expect(computeBalance([mk({ fibre: GOALS.fibreG })]).fibre).toBe(1)
  })
})

describe('balance properties', () => {
  it('P4: scaling kcal (or setting it to anything) never changes balance', () => {
    fc.assert(
      fc.property(itemsArb, fc.double({ min: 0, max: 100, noNaN: true }), (items, k) => {
        const scaled = items.map((i) => ({ ...i, kcal: i.kcal * k }))
        expect(computeBalance(scaled)).toEqual(computeBalance(items))
        expect(computeBalance(items.map((i) => ({ ...i, kcal: 0 })))).toEqual(computeBalance(items))
      }),
    )
  })

  it('B2: adding any item never lowers any trait, and groups only grow', () => {
    fc.assert(
      fc.property(itemsArb, itemArb, (items, extra) => {
        const a = computeBalance(items)
        const b = computeBalance([...items, extra])
        expect(b.veg).toBeGreaterThanOrEqual(a.veg)
        expect(b.protein).toBeGreaterThanOrEqual(a.protein)
        expect(b.fibre).toBeGreaterThanOrEqual(a.fibre)
        expect(b.variety).toBeGreaterThanOrEqual(a.variety)
        for (const g of a.groups) expect(b.groups).toContain(g)
      }),
    )
  })

  it('B3: every axis stays within 0..1', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { maxLength: 200 }), (items) => {
        const b = computeBalance(items)
        for (const v of [b.veg, b.protein, b.fibre, b.variety]) {
          expect(v).toBeGreaterThanOrEqual(0)
          expect(v).toBeLessThanOrEqual(1)
        }
      }),
    )
  })

  it('order of items does not matter', () => {
    fc.assert(
      fc.property(itemsArb, (items) => {
        const a = computeBalance(items)
        const b = computeBalance([...items].reverse())
        // Float addition is order-sensitive in the last bits, so compare to a tiny tolerance.
        for (const k of ['veg', 'protein', 'fibre', 'variety'] as const) expect(b[k]).toBeCloseTo(a[k], 9)
      }),
    )
  })
})

describe('honesty guard: malformed numbers and fats (bug conditions C2, C3)', () => {
  const badNum = fc.oneof(
    fc.double({ max: -0.0001, noNaN: true }),
    fc.constant(NaN),
    fc.constant(Infinity),
    fc.constant(-Infinity),
  )
  const traits = (b: ReturnType<typeof computeBalance>) => [b.veg, b.protein, b.fibre, b.variety]

  it('C2 property: a malformed extra item gives finite, in-range traits that never drop', () => {
    fc.assert(
      fc.property(itemsArb, itemArb, fc.constantFrom('protein', 'fibre', 'grams'), badNum, (items, base, field, bad) => {
        const extra = { ...base, [field]: bad } as FoodItem
        const a = computeBalance(items)
        const b = computeBalance([...items, extra])
        traits(b).forEach((v, i) => {
          expect(Number.isFinite(v)).toBe(true)
          expect(v).toBeGreaterThanOrEqual(0)
          expect(v).toBeLessThanOrEqual(1)
          expect(v).toBeGreaterThanOrEqual(traits(a)[i])
        })
      }),
    )
  })
  it('C2 example: a negative protein item does not lower protein', () => {
    expect(computeBalance([mk({ protein: 40 }), mk({ protein: -40 })]).protein).toBe(computeBalance([mk({ protein: 40 })]).protein)
  })
  it('C2 example: Infinity and -Infinity fibre stays finite', () => {
    expect(Number.isFinite(computeBalance([mk({ fibre: Infinity }), mk({ fibre: -Infinity })]).fibre)).toBe(true)
  })

  it('C3 property: groups are core groups only and fats do not change variety', () => {
    const CORE = ['veg', 'fruit', 'protein', 'grain', 'dairy']
    fc.assert(
      fc.property(itemsArb, (items) => {
        const b = computeBalance(items)
        for (const g of b.groups) expect(CORE).toContain(g)
        expect(b.variety).toBe(computeBalance(items.filter((i) => i.group !== 'fat')).variety)
      }),
    )
  })
  it('C3 example: grain plus fat is one group, variety 0.2', () => {
    const b = computeBalance([mk({ group: 'grain' }), mk({ group: 'fat' })])
    expect(b.groups).toEqual(['grain'])
    expect(b.variety).toBe(0.2)
  })
})

describe('honesty guard: preservation (not C2, not C3)', () => {
  // Copy of computeBalance before the guard, for finite, non-negative inputs with no fat item.
  const PLANTS: FoodGroup[] = ['veg', 'fruit']
  const COUNTED: FoodGroup[] = ['veg', 'fruit', 'protein', 'grain', 'dairy', 'fat']
  const clamp = (n: number) => Math.max(0, Math.min(1, n))
  function legacyBalance(items: FoodItem[]) {
    const veg = items.filter((i) => PLANTS.includes(i.group)).reduce((a, i) => a + (i.grams > 0 ? Math.min(3, i.grams / 80) : 1), 0)
    const groups = [...new Set(items.map((i) => i.group))].filter((g) => COUNTED.includes(g))
    return {
      veg: clamp(veg / GOALS.vegPortions),
      protein: clamp(items.reduce((a, i) => a + (i.protein || 0), 0) / GOALS.proteinG),
      fibre: clamp(items.reduce((a, i) => a + (i.fibre || 0), 0) / GOALS.fibreG),
      variety: clamp(groups.length / GOALS.groups),
      groups,
    }
  }
  const noFat = fc.array(itemArb.filter((i) => i.group !== 'fat'), { maxLength: 15 })

  it('matches the legacy output on well-formed days with no fat item', () => {
    fc.assert(
      fc.property(noFat, (items) => {
        expect(computeBalance(items)).toEqual(legacyBalance(items))
      }),
    )
  })
  it('adding any item (fat, treat, drink, other included) never lowers a trait', () => {
    fc.assert(
      fc.property(itemsArb, fc.constantFrom<FoodGroup>('fat', 'treat', 'drink', 'other'), itemArb, (items, group, base) => {
        const a = computeBalance(items)
        const b = computeBalance([...items, { ...base, group }])
        expect(b.veg).toBeGreaterThanOrEqual(a.veg)
        expect(b.protein).toBeGreaterThanOrEqual(a.protein)
        expect(b.fibre).toBeGreaterThanOrEqual(a.fibre)
        expect(b.variety).toBeGreaterThanOrEqual(a.variety)
        for (const g of a.groups) expect(b.groups).toContain(g)
      }),
    )
  })
})
