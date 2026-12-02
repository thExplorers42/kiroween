import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { applyCorrections, normName, toCorrection } from './corrections'
import { findOffences, UNDERLOG_RATIO } from './hunger'
import { sumItems } from './day'
import type { BBox, Correction, FoodGroup, FoodItem, Meal, Photo } from './types'

const GROUPS: FoodGroup[] = ['veg', 'fruit', 'protein', 'grain', 'dairy', 'treat', 'drink', 'fat', 'other']
const nameArb = fc.constantFrom('Toast', 'Fried eggs', 'Green Salad', 'Crème brûlée', 'Rice (cooked)', 'Apple slices')
const bboxArb: fc.Arbitrary<BBox | null> = fc.option(
  fc.tuple(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true })) as fc.Arbitrary<BBox>,
  { nil: null },
)
const itemArb: fc.Arbitrary<FoodItem> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 6 }),
  name: nameArb,
  portion: fc.constantFrom('1', '2 slices', '1 bowl'),
  grams: fc.integer({ min: 0, max: 800 }),
  kcal: fc.integer({ min: 0, max: 1500 }),
  protein: fc.integer({ min: 0, max: 80 }),
  carbs: fc.integer({ min: 0, max: 80 }),
  fat: fc.integer({ min: 0, max: 80 }),
  fibre: fc.integer({ min: 0, max: 30 }),
  group: fc.constantFrom(...GROUPS),
  confidence: fc.double({ min: 0, max: 1, noNaN: true }),
  bbox: bboxArb,
})
const edit = (it: FoodItem): FoodItem => ({ ...it, name: it.name + ' special', portion: '3', kcal: it.kcal + 77 })
const memoryFor = (items: FoodItem[], edited: (i: FoodItem) => FoodItem = edit) => {
  const mem: Record<string, Correction> = {}
  for (const it of items) {
    const c = toCorrection(it.name, edited(it))
    mem[c.key] = c
  }
  return mem
}

describe('corrections examples', () => {
  it('normName folds case, punctuation, plurals and filler words', () => {
    expect(normName('Fried Eggs (2)')).toBe(normName('fried egg'))
    expect(normName('')).toBe('')
  })
  it('applies a remembered correction and keeps the model bbox', () => {
    const it: FoodItem = { id: 'a', name: 'Toast', portion: '1', grams: 30, kcal: 80, protein: 3, carbs: 15, fat: 1, fibre: 1, group: 'grain', confidence: 0.4, bbox: [0.1, 0.2, 0.3, 0.4] }
    const c = toCorrection('Toast', { ...it, name: 'Sourdough', kcal: 150 })
    const [out] = applyCorrections([it], { [c.key]: c })
    expect(out).toMatchObject({ name: 'Sourdough', kcal: 150, remembered: true, bbox: [0.1, 0.2, 0.3, 0.4] })
  })
  it('keeps the model numbers and the model bbox when the stored kcal is below the band', () => {
    const it: FoodItem = { id: 'a', name: 'Toast', portion: '1', grams: 30, kcal: 200, protein: 3, carbs: 15, fat: 1, fibre: 1, group: 'grain', confidence: 0.4, bbox: [0.1, 0.2, 0.3, 0.4] }
    const c = toCorrection('Toast', { ...it, name: 'Sourdough', kcal: 100 })
    const [out] = applyCorrections([it], { [c.key]: c })
    expect(out).toMatchObject({ name: 'Sourdough', kcal: 200, grams: 30, remembered: 'name-only', bbox: [0.1, 0.2, 0.3, 0.4] })
  })
  it('boundary: ceil(0.6 * m) is full, one below is name-only', () => {
    for (let m = 1; m <= 2000; m++) {
      const it: FoodItem = { id: 'a', name: 'Toast', portion: '1', grams: 30, kcal: m, protein: 3, carbs: 15, fat: 1, fibre: 1, group: 'grain', confidence: 0.4, bbox: null }
      const at = toCorrection('Toast', { ...it, name: 'X', kcal: Math.ceil(0.6 * m) })
      const below = toCorrection('Toast', { ...it, name: 'X', kcal: Math.ceil(0.6 * m) - 1 })
      expect(applyCorrections([it], { [at.key]: at })[0].remembered).toBe(true)
      expect(applyCorrections([it], { [below.key]: below })[0].remembered).toBe('name-only')
    }
  })
})

describe('corrections properties', () => {
  it('P6: bbox, id and the model name (seenAs) survive; inputs are not mutated; no estimate is touched', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { maxLength: 8 }), fc.boolean(), (items, useMemory) => {
        const before = structuredClone(items)
        const out = applyCorrections(items, useMemory ? memoryFor(items) : {})
        expect(items).toEqual(before)
        expect(out).toHaveLength(items.length)
        out.forEach((o, i) => {
          expect(o.bbox).toEqual(items[i].bbox)
          expect(o.id).toBe(items[i].id)
          expect(o.seenAs).toBe(items[i].seenAs ?? items[i].name)
          expect(Object.keys(o)).not.toContain('estimateKcal')
        })
      }),
    )
  })

  it('R2: applying twice equals applying once', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { maxLength: 8 }), (items) => {
        const mem = memoryFor(items)
        const once = applyCorrections(items, mem)
        expect(applyCorrections(once, mem)).toEqual(once)
      }),
    )
  })

  it('R4: round trip reproduces edited name, portion and kcal (at or above the band)', () => {
    fc.assert(
      fc.property(itemArb, fc.integer({ min: 0, max: 3000 }), (it, kcal) => {
        fc.pre(it.kcal === 0 || kcal >= it.kcal * 0.6)
        const edited = { ...it, name: 'Edited name', portion: '9 pieces', kcal }
        const c = toCorrection(it.name, edited)
        const [out] = applyCorrections([it], { [c.key]: c })
        expect(out).toMatchObject({ name: 'Edited name', portion: '9 pieces', kcal, remembered: true })
      }),
    )
  })

  it('R4 below the band: name round trips; portion and kcal stay the model\'s', () => {
    fc.assert(
      fc.property(itemArb.filter((i) => i.kcal > 0), fc.double({ min: 0, max: 0.59, noNaN: true }), (it, f) => {
        const kcal = Math.floor(it.kcal * f)
        const c = toCorrection(it.name, { ...it, name: 'Edited name', portion: '9 pieces', kcal })
        const [out] = applyCorrections([it], { [c.key]: c })
        expect(out).toMatchObject({ name: 'Edited name', portion: it.portion, kcal: it.kcal, remembered: 'name-only' })
      }),
    )
  })

  it('R2 below the band: applying twice equals applying once', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { maxLength: 8 }), (items) => {
        const mem = memoryFor(items, (i) => ({ ...i, name: i.name + ' special', kcal: Math.floor(i.kcal * 0.2) }))
        const once = applyCorrections(items, mem)
        expect(applyCorrections(once, mem)).toEqual(once)
      }),
    )
  })

  it('P6 with a low-kcal memory: bbox, id and seenAs survive, inputs are not mutated', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { maxLength: 8 }), (items) => {
        const before = structuredClone(items)
        const out = applyCorrections(items, memoryFor(items, (i) => ({ ...i, kcal: 0 })))
        expect(items).toEqual(before)
        out.forEach((o, i) => {
          expect(o.bbox).toEqual(items[i].bbox)
          expect(o.id).toBe(items[i].id)
          expect(o.seenAs).toBe(items[i].seenAs ?? items[i].name)
        })
      }),
    )
  })

  it('items with no stored correction come back unchanged apart from seenAs', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { maxLength: 8 }), (items) => {
        const out = applyCorrections(items, {})
        out.forEach((o, i) => expect(o).toEqual({ ...items[i], seenAs: items[i].seenAs ?? items[i].name }))
      }),
    )
  })

  it('R1: an applied kcal is never below 60% of the model kcal', () => {
    fc.assert(
      fc.property(itemArb.filter((i) => i.kcal > 0), (it) => {
        const c = toCorrection(it.name, { ...it, kcal: Math.floor(it.kcal * 0.3) })
        const [out] = applyCorrections([it], { [c.key]: c })
        expect(out.kcal * 5).toBeGreaterThanOrEqual(it.kcal * 3)
      }),
    )
  })
})

describe('honesty guard: remembered values below the honesty band (bug condition C1)', () => {
  const garlic = (kcal: number): FoodItem => ({ id: 'g', name: 'Garlic bread', portion: '2 slices', grams: 80, kcal, protein: 8, carbs: 40, fat: 12, fibre: 2, group: 'grain', confidence: 0.5, bbox: [0.1, 0.1, 0.4, 0.4] })
  const stored = (model: FoodItem, kcal: number) =>
    toCorrection(model.name, { ...model, name: 'Sourdough garlic toast', portion: '1 slice', group: 'fat', kcal, protein: 1, carbs: 1, fat: 1, fibre: 9, grams: 5 })

  it('C1 example: model 380 with stored 220 keeps the model kcal and is name-only', () => {
    const it = garlic(380)
    const c = stored(it, 220)
    const [out] = applyCorrections([it], { [c.key]: c })
    expect(out.name).toBe('Sourdough garlic toast')
    expect(out.kcal).toBe(380)
    expect(out.remembered).toBe('name-only')
  })

  it('C1 property: name and group come from memory; portion and numbers stay the model\'s', () => {
    fc.assert(
      fc.property(
        itemArb.filter((i) => i.kcal > 0),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (it, f) => {
          const kcal = Math.floor(f * (Math.ceil(0.6 * it.kcal) - 1)) // 0 .. ceil(0.6k)-1
          const c = stored(it, kcal)
          const [out] = applyCorrections([it], { [c.key]: c })
          expect(out).toMatchObject({ name: c.name, group: c.group, portion: it.portion })
          expect([out.grams, out.kcal, out.protein, out.carbs, out.fat, out.fibre]).toEqual([it.grams, it.kcal, it.protein, it.carbs, it.fat, it.fibre])
          expect(out.remembered).toBe('name-only')
          expect(out.kcal * 5).toBeGreaterThanOrEqual(it.kcal * 3)
        },
      ),
    )
  })

  it('C1 hunger link: an applied below-band memory raises no underlogged offence', () => {
    const it = garlic(380)
    const c = stored(it, 220)
    const [out] = applyCorrections([it], { [c.key]: c })
    const now = 1_000_000_000_000
    const photo: Photo = { id: 'p', takenAt: now - 1000, day: '2026-01-01', aspect: 1, mealId: 'm', analysis: { source: 'sample', items: [it], estimateKcal: 380 } }
    const meal: Meal = { id: 'm', photoId: 'p', loggedAt: now - 500, day: '2026-01-01', label: 'Meal', items: [out], estimateKcal: 380 }
    expect(sumItems(meal.items).kcal).toBeGreaterThanOrEqual(380 * UNDERLOG_RATIO)
    expect(findOffences([photo], [meal], now).filter((o) => o.kind === 'underlogged')).toEqual([])
  })
})

describe('honesty guard: preservation (not C1)', () => {
  const model = (kcal: number): FoodItem => ({ id: 'm', name: 'Toast', portion: '1', grams: 30, kcal, protein: 3, carbs: 15, fat: 1, fibre: 1, group: 'grain', confidence: 0.4, bbox: [0.1, 0.2, 0.3, 0.4] })
  const mem = (it: FoodItem, kcal: number) => {
    const c = toCorrection(it.name, { ...it, name: 'Sourdough', portion: '2 slices', group: 'protein', grams: 70, kcal, protein: 9, carbs: 30, fat: 4, fibre: 5 })
    return { [c.key]: c }
  }

  it('model 500 with stored 300 gives the full correction', () => {
    const it = model(500)
    const [out] = applyCorrections([it], mem(it, 300))
    expect(out).toMatchObject({ name: 'Sourdough', portion: '2 slices', group: 'protein', grams: 70, kcal: 300, protein: 9, carbs: 30, fat: 4, fibre: 5, remembered: true })
  })
  it('model kcal 0 with stored 40 gives kcal 40', () => {
    const it = model(0)
    const [out] = applyCorrections([it], mem(it, 40))
    expect(out).toMatchObject({ kcal: 40, remembered: true })
  })
  it('stored kcal at or above the band gives the full correction, metadata kept, no mutation, idempotent', () => {
    fc.assert(
      fc.property(
        itemArb,
        fc.double({ min: 0, max: 1, noNaN: true }),
        (it, f) => {
          const lo = it.kcal === 0 ? 0 : Math.ceil(0.6 * it.kcal)
          const kcal = Math.floor(lo + f * (3000 - lo))
          const m = mem(it, kcal)
          const before = structuredClone(it)
          const [out] = applyCorrections([it], m)
          expect(it).toEqual(before)
          expect(out).toMatchObject({ name: 'Sourdough', portion: '2 slices', group: 'protein', grams: 70, kcal, protein: 9, carbs: 30, fat: 4, fibre: 5, remembered: true, id: it.id, seenAs: it.name })
          expect(out.bbox).toEqual(it.bbox)
          expect(out.confidence).toBe(Math.max(it.confidence, 0.9))
          expect(applyCorrections([out], m)).toEqual([out])
        },
      ),
    )
  })
  it('an item with no memory match is unchanged apart from seenAs', () => {
    const it = model(300)
    expect(applyCorrections([it], {})).toEqual([{ ...it, seenAs: 'Toast' }])
  })
  it('a hand edit to 30% of the estimate is still an underlogged offence', () => {
    const now = 1_000_000_000_000
    const photo: Photo = { id: 'p', takenAt: now - 1000, day: '2026-01-01', aspect: 1, mealId: 'm' }
    const meal: Meal = { id: 'm', photoId: 'p', loggedAt: now - 500, day: '2026-01-01', label: 'Meal', items: [{ ...model(380), kcal: 114, edited: true }], estimateKcal: 380 }
    expect(findOffences([photo], [meal], now).map((o) => o.kind)).toEqual(['underlogged'])
  })
})
