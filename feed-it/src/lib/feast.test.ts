import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import * as feast from './feast'
import {
  CRAVING_KINDS,
  cellar,
  cravingFor,
  cravingMet,
  jarFor,
  msToMidnight,
  pendingFeast,
} from './feast'
import { shiftDay } from './day'
import type { FoodGroup, FoodItem, Meal, Photo } from './types'

const GROUPS: FoodGroup[] = ['veg', 'fruit', 'protein', 'grain', 'dairy', 'treat', 'drink', 'fat', 'other']
const D = '2025-03-10'
const HOUR = 3600_000

const item = (o: Partial<FoodItem> = {}): FoodItem => ({
  id: 'i', name: 'Food', portion: '1', grams: 100, kcal: 100, protein: 0, carbs: 0, fat: 0,
  fibre: 0, group: 'other', confidence: 0.8, bbox: null, ...o,
})
const meal = (id: string, day: string, items: FoodItem[] = [], o: Partial<Meal> = {}): Meal => ({
  id, day, loggedAt: 1000, label: 'Meal', items, ...o,
})
const photo = (id: string, day: string, o: Partial<Photo> = {}): Photo => ({
  id, day, takenAt: 1000, aspect: 1, ...o,
})

// ---------- generators ----------
const weird = fc.constantFrom(NaN, Infinity, -Infinity, -5, 0)
const num = (max: number) => fc.oneof({ weight: 8, arbitrary: fc.double({ min: 0, max, noNaN: true }) }, { weight: 1, arbitrary: weird })
const itemArb: fc.Arbitrary<FoodItem> = fc.record({
  id: fc.constant('i'), name: fc.constant('Food'), portion: fc.constant('1'),
  grams: num(2000), kcal: num(3000), protein: num(80), carbs: num(100), fat: num(50), fibre: num(40),
  group: fc.constantFrom(...GROUPS), confidence: fc.constant(0.8), bbox: fc.constant(null),
})
const dayAt = (offset: number) => shiftDay(D, offset)
const offsetArb = fc.integer({ min: -9, max: 3 })
const mealsArb = (offsets: fc.Arbitrary<number> = offsetArb): fc.Arbitrary<Meal[]> =>
  fc
    .array(fc.record({ off: offsets, items: fc.array(itemArb, { maxLength: 4 }), t: fc.integer({ min: 0, max: 1e6 }) }), { maxLength: 8 })
    .map((rows) => rows.map((r, i) => meal(`m${i}`, dayAt(r.off), r.items, { loggedAt: r.t })))

/** Consistent data: a photo is either unfed or linked to a meal on its own day. */
const worldArb = fc
  .tuple(
    mealsArb(),
    fc.array(
      fc.record({ off: offsetArb, t: fc.integer({ min: 0, max: 1e6 }), released: fc.boolean(), link: fc.nat(20) }),
      { maxLength: 8 },
    ),
  )
  .map(([meals, rows]) => {
    const photos = rows.map((r, i): Photo => {
      const day = dayAt(r.off)
      const same = meals.filter((m) => m.day === day)
      const linked = same.length > 0 && r.link % 3 !== 0 ? same[r.link % same.length] : undefined
      return photo(`p${i}`, day, { takenAt: r.t, released: r.released || undefined, mealId: linked?.id })
    })
    return { meals, photos }
  })

/** A jar without item payloads, so scaled copies can be compared. */
const core = (j: feast.Jar) => ({ ...j, meals: j.meals.map((m) => m.id) })

const mapItems = (meals: Meal[], f: (i: FoodItem) => FoodItem, pred: (m: Meal) => boolean = () => true): Meal[] =>
  meals.map((m) => (pred(m) ? { ...m, items: m.items.map(f) } : m))

const fnv = (s: string) => {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

// ---------- module shape ----------
describe('module shape and boundaries (R9, R10.11)', () => {
  const src = readFileSync(new URL('./feast.ts', import.meta.url), 'utf8')
  it('exports exactly the agreed API', () => {
    expect(Object.keys(feast).sort()).toEqual(
      ['CRAVING_KINDS', 'cellar', 'cravingFor', 'cravingMet', 'jarFor', 'msToMidnight', 'pendingFeast'].sort(),
    )
    expect(CRAVING_KINDS).toEqual(['plants', 'protein', 'fibre', 'new'])
  })
  it('hunger.ts does not import feast', () => {
    expect(readFileSync(new URL('./hunger.ts', import.meta.url), 'utf8')).not.toMatch(/feast/)
  })
  it('feast.ts has no calorie code, no care import, no clock, no React or storage', () => {
    expect(src).not.toMatch(/kcal/i)
    expect(src).not.toMatch(/sumItems|mealKcal|dayTotals/)
    expect(src).not.toMatch(/from ['"]\.\/care['"]/)
    expect(src).not.toMatch(/Date\.now|performance\.now/)
    expect(src).not.toMatch(/react|idb-keyval|fetch\(/)
  })
  it('feast.ts imports only computeBalance, shiftDay and types', () => {
    const imports = [...src.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g)].map((m) => ({
      type: !!m[1], names: m[2].split(',').map((s) => s.trim()).filter(Boolean), from: m[3],
    }))
    for (const i of imports) {
      if (i.from === './balance') expect(i.names).toEqual(['computeBalance'])
      else if (i.from === './day') expect(i.names).toEqual(['shiftDay'])
      else {
        expect(i.from).toBe('./types')
        expect(i.type).toBe(true)
      }
    }
    expect(src.match(/^import /gm)?.length).toBe(imports.length)
  })
  it('grams are not read in feast.ts at all (only via computeBalance)', () => {
    expect(src).not.toMatch(/grams/)
  })
})

// ---------- cravingFor ----------
describe('cravingFor', () => {
  const yest = dayAt(-1)
  const fullVeg = item({ group: 'veg', grams: 320 })

  it('no meals the day before: hash fallback', () => {
    for (const d of ['2025-03-10', '2024-12-31', '2026-01-01', '2025-07-04']) {
      expect(cravingFor(d, [])).toBe(CRAVING_KINDS[fnv(d) % 4])
    }
    // other days' meals are ignored
    expect(cravingFor(D, [meal('a', dayAt(-2), [fullVeg])])).toBe(CRAVING_KINDS[fnv(D) % 4])
  })
  it('the hash fallback reaches more than one kind across days', () => {
    const kinds = new Set(Array.from({ length: 40 }, (_, i) => cravingFor(dayAt(i), [])))
    expect(kinds.size).toBeGreaterThan(1)
  })
  it('maps the lowest axis: plants', () => {
    expect(cravingFor(D, [meal('a', yest, [item({ group: 'protein', grams: 100, protein: 70, fibre: 25 })])])).toBe('plants')
  })
  it('maps the lowest axis: protein', () => {
    expect(cravingFor(D, [meal('a', yest, [item({ group: 'veg', grams: 320, fibre: 25 })])])).toBe('protein')
  })
  it('maps the lowest axis: fibre', () => {
    expect(cravingFor(D, [meal('a', yest, [item({ group: 'veg', grams: 320, protein: 70 })])])).toBe('fibre')
  })
  it('maps the lowest axis: new (variety)', () => {
    const items = [item({ group: 'veg', grams: 320, protein: 70, fibre: 25 }), item({ group: 'protein', protein: 10 })]
    expect(cravingFor(D, [meal('a', yest, items)])).toBe('new')
  })
  it('ties go to the earlier kind', () => {
    expect(cravingFor(D, [meal('a', yest, [])])).toBe('plants') // all zero
    expect(cravingFor(D, [meal('a', yest, [item({ group: 'veg', grams: 320 })])])).toBe('protein') // protein = fibre = 0
    expect(cravingFor(D, [meal('a', yest, [item({ group: 'veg', grams: 320, protein: 70, fibre: 5 })])])).toBe('fibre') // fibre = variety = 0.2
  })
  it('combines several meals of the day before', () => {
    const ms = [meal('a', yest, [item({ group: 'veg', grams: 320 })]), meal('b', yest, [item({ group: 'protein', protein: 70 })])]
    expect(cravingFor(D, ms)).toBe('fibre')
  })
  it('is stable and ignores today and later', () => {
    const base = [meal('a', yest, [fullVeg])]
    const later = [...base, meal('b', D, [item({ group: 'protein', protein: 70 })]), meal('c', dayAt(1), [fullVeg])]
    expect(cravingFor(D, later)).toBe(cravingFor(D, base))
    expect(cravingFor(D, base)).toBe(cravingFor(D, base))
  })
  it('P1: meals on the day or later never change the craving', () => {
    fc.assert(
      fc.property(mealsArb(fc.integer({ min: -9, max: -1 })), mealsArb(fc.integer({ min: 0, max: 5 })), (before, extra) => {
        expect(cravingFor(D, [...before, ...extra])).toBe(cravingFor(D, before))
      }),
    )
  })
  it('returns a member of CRAVING_KINDS for every input', () => {
    fc.assert(
      fc.property(mealsArb(), fc.integer({ min: -400, max: 400 }), (meals, off) => {
        expect(CRAVING_KINDS).toContain(cravingFor(dayAt(off), meals))
      }),
    )
  })
})

// ---------- cravingMet ----------
describe('cravingMet', () => {
  it('plants: veg or fruit only', () => {
    expect(cravingMet('plants', D, [meal('a', D, [item({ group: 'veg' })])])).toBe(true)
    expect(cravingMet('plants', D, [meal('a', D, [item({ group: 'fruit' })])])).toBe(true)
    expect(cravingMet('plants', D, [meal('a', D, [item({ group: 'grain', fibre: 9 })])])).toBe(false)
  })
  it('protein: group or the 15 threshold', () => {
    expect(cravingMet('protein', D, [meal('a', D, [item({ group: 'protein' })])])).toBe(true)
    expect(cravingMet('protein', D, [meal('a', D, [item({ group: 'grain', protein: 15 })])])).toBe(true)
    expect(cravingMet('protein', D, [meal('a', D, [item({ group: 'grain', protein: 14.99 })])])).toBe(false)
  })
  it('fibre: the 5 threshold', () => {
    expect(cravingMet('fibre', D, [meal('a', D, [item({ fibre: 5 })])])).toBe(true)
    expect(cravingMet('fibre', D, [meal('a', D, [item({ fibre: 4.99 })])])).toBe(false)
  })
  it('negative, NaN and infinite numbers count as 0', () => {
    for (const v of [-1, -100, NaN, Infinity, -Infinity]) {
      expect(cravingMet('protein', D, [meal('a', D, [item({ protein: v })])])).toBe(false)
      expect(cravingMet('fibre', D, [meal('a', D, [item({ fibre: v })])])).toBe(false)
    }
  })
  it('only meals on the day count', () => {
    const m = meal('a', dayAt(-1), [item({ group: 'veg' })])
    expect(cravingMet('plants', D, [m])).toBe(false)
    expect(cravingMet('plants', D, [])).toBe(false)
    expect(cravingMet('plants', D, [meal('b', D, [])])).toBe(false)
  })
  it('new: a core group absent from the two previous days', () => {
    const prev = meal('p', dayAt(-1), [item({ group: 'veg' })])
    expect(cravingMet('new', D, [prev, meal('a', D, [item({ group: 'veg' })])])).toBe(false)
    expect(cravingMet('new', D, [prev, meal('a', D, [item({ group: 'grain' })])])).toBe(true)
    expect(cravingMet('new', D, [prev, meal('a', D, [item({ group: 'treat' })])])).toBe(false)
  })
  it('new: day -2 counts, day -3 does not', () => {
    const two = meal('p', dayAt(-2), [item({ group: 'dairy' })])
    expect(cravingMet('new', D, [two, meal('a', D, [item({ group: 'dairy' })])])).toBe(false)
    const three = meal('p', dayAt(-3), [item({ group: 'dairy' })])
    expect(cravingMet('new', D, [three, meal('a', D, [item({ group: 'dairy' })])])).toBe(true)
  })
  it('new: without meals on the two previous days any core group counts', () => {
    expect(cravingMet('new', D, [meal('a', D, [item({ group: 'veg' })])])).toBe(true)
    expect(cravingMet('new', D, [meal('a', D, [item({ group: 'other' })])])).toBe(false)
    expect(cravingMet('new', D, [meal('a', D, [])])).toBe(false)
  })
  it('does not depend on kcal or grams', () => {
    const base = [meal('a', D, [item({ group: 'veg', kcal: 5, grams: 1 })])]
    const big = [meal('a', D, [item({ group: 'veg', kcal: 5000, grams: 9999 })])]
    for (const k of CRAVING_KINDS) expect(cravingMet(k, D, big)).toBe(cravingMet(k, D, base))
  })
  it('P3: adding a meal never turns cravingMet from true to false', () => {
    fc.assert(
      fc.property(mealsArb(), mealsArb(fc.constant(0)), fc.constantFrom(...CRAVING_KINDS), (meals, extra, kind) => {
        const before = cravingMet(kind, D, meals)
        const after = cravingMet(kind, D, [...meals, ...extra.map((m) => ({ ...m, id: 'x' + m.id }))])
        if (before) expect(after).toBe(true)
      }),
    )
  })
})

// ---------- jarFor ----------
describe('jarFor', () => {
  it('empty day', () => {
    const j = jarFor(D, [], [])
    expect(j).toMatchObject({ day: D, photos: [], meals: [], fed: 0, unfed: 0, sealed: false, empty: true, cravingMet: false })
    expect(j.craving).toBe(cravingFor(D, []))
  })
  it('a day with only a released photo is empty', () => {
    const j = jarFor(D, [photo('p', D, { released: true })], [])
    expect(j.empty).toBe(true)
    expect(j.sealed).toBe(false)
    expect(j.photos).toEqual([])
  })
  it('open while a photo has no meal, sealed once it has one (today or past)', () => {
    for (const d of [D, dayAt(-5)]) {
      const p = photo('p', d)
      const open = jarFor(d, [p], [])
      expect(open).toMatchObject({ unfed: 1, sealed: false, empty: false, fed: 0 })
      const m = meal('m', d, [item()])
      const sealed = jarFor(d, [{ ...p, mealId: 'm' }], [m])
      expect(sealed).toMatchObject({ unfed: 0, sealed: true, fed: 1 })
    }
  })
  it('a meal without a photo counts as fed and seals', () => {
    expect(jarFor(D, [], [meal('m', D, [item()])])).toMatchObject({ fed: 1, unfed: 0, sealed: true, empty: false })
  })
  it('releasing the only unfed photo of a day with a meal seals it', () => {
    const j = jarFor(D, [photo('p', D, { released: true })], [meal('m', D)])
    expect(j.sealed).toBe(true)
  })
  it('sorts photos by takenAt and meals by eatenAt ?? loggedAt, ignoring other days', () => {
    const j = jarFor(
      D,
      [photo('b', D, { takenAt: 20 }), photo('a', D, { takenAt: 10 }), photo('z', dayAt(-1), { takenAt: 1 })],
      [meal('x', D, [], { loggedAt: 5, eatenAt: 50 }), meal('y', D, [], { loggedAt: 30 }), meal('w', dayAt(1), [])],
    )
    expect(j.photos.map((p) => p.id)).toEqual(['a', 'b'])
    expect(j.meals.map((m) => m.id)).toEqual(['y', 'x'])
  })
  it('balance covers every item of the day', () => {
    const j = jarFor(D, [], [
      meal('a', D, [item({ group: 'veg', grams: 320 })]),
      meal('b', D, [item({ group: 'protein', protein: 35 })]),
    ])
    expect(j.balance.veg).toBe(0.75) // one item counts at most 3 portions
    expect(j.balance.protein).toBe(0.5)
    expect(j.balance.groups).toEqual(['veg', 'protein'])
  })
  it('craving fields follow cravingFor and cravingMet', () => {
    const ms = [meal('p', dayAt(-1), [item({ group: 'veg', grams: 320 })]), meal('a', D, [item({ group: 'protein' })])]
    const j = jarFor(D, [], ms)
    expect(j.craving).toBe('protein')
    expect(j.cravingMet).toBe(true)
  })
  it('same jar whatever the order of the arrays (ties included)', () => {
    fc.assert(
      fc.property(worldArb, ({ photos, meals }) => {
        const a = jarFor(D, photos, meals)
        const b = jarFor(D, [...photos].reverse(), [...meals].reverse())
        expect(b).toEqual(a)
      }),
    )
  })
  it('P2 (kcal): scaling kcal never changes any jar field', () => {
    fc.assert(
      fc.property(worldArb, fc.double({ min: 0.01, max: 50, noNaN: true }), ({ photos, meals }, f) => {
        const scaled = mapItems(meals, (i) => ({ ...i, kcal: i.kcal * f }))
        for (const d of [D, dayAt(-1), dayAt(-4)]) expect(core(jarFor(d, photos, scaled))).toEqual(core(jarFor(d, photos, meals)))
      }),
    )
  })
  it('P2 (grams): scaling grams never changes seal, counts or cravingMet, nor craving when the day before is untouched', () => {
    fc.assert(
      fc.property(worldArb, fc.double({ min: 0.01, max: 50, noNaN: true }), ({ photos, meals }, f) => {
        const scaled = mapItems(meals, (i) => ({ ...i, grams: i.grams * f }), (m) => m.day !== dayAt(-1))
        const a = jarFor(D, photos, meals)
        const b = jarFor(D, photos, scaled)
        expect({ ...core(b), balance: null }).toEqual({ ...core(a), balance: null })
        expect(cravingFor(D, scaled)).toBe(cravingFor(D, meals))
      }),
    )
  })
  it('P3: adding a meal keeps a sealed jar sealed unless an unfed photo is added too', () => {
    fc.assert(
      fc.property(worldArb, mealsArb(fc.constant(0)), fc.boolean(), ({ photos, meals }, extra, withPhoto) => {
        const before = jarFor(D, photos, meals)
        const newMeals = extra.map((m) => ({ ...m, id: 'x' + m.id }))
        const newPhotos = withPhoto ? [photo('np', D, { takenAt: 5 })] : []
        const after = jarFor(D, [...photos, ...newPhotos], [...meals, ...newMeals])
        if (before.sealed && !withPhoto) expect(after.sealed).toBe(true)
        if (before.cravingMet) expect(after.cravingMet).toBe(true)
        expect(after.craving).toBe(before.craving)
      }),
    )
  })
  it('P4: releasing a photo never turns a sealed jar open', () => {
    fc.assert(
      fc.property(worldArb, fc.nat(20), ({ photos, meals }, k) => {
        const before = jarFor(D, photos, meals)
        if (photos.length === 0) return
        const idx = k % photos.length
        const after = jarFor(D, photos.map((p, i) => (i === idx ? { ...p, released: true } : p)), meals)
        if (before.sealed) expect(after.sealed).toBe(true)
        expect(after.unfed).toBeLessThanOrEqual(before.unfed)
      }),
    )
  })
  it('an empty past day looks the same as any other empty day', () => {
    for (const d of [dayAt(-30), D, dayAt(30)]) {
      expect(jarFor(d, [], [])).toMatchObject({ sealed: false, empty: true, fed: 0, unfed: 0, cravingMet: false, photos: [], meals: [] })
    }
  })
})

// ---------- cellar ----------
describe('cellar', () => {
  it('defaults to 28 consecutive days ending today, oldest first, empties included', () => {
    const c = cellar(D, [], [])
    expect(c).toHaveLength(28)
    expect(c[27].day).toBe(D)
    expect(c[0].day).toBe(dayAt(-27))
    expect(c.every((j) => j.empty)).toBe(true)
  })
  it('crosses month and year ends', () => {
    const c = cellar('2025-01-02', [], [], 5)
    expect(c.map((j) => j.day)).toEqual(['2024-12-29', '2024-12-30', '2024-12-31', '2025-01-01', '2025-01-02'])
  })
  it('each jar equals jarFor', () => {
    const photos = [photo('p', dayAt(-2))]
    const meals = [meal('m', dayAt(-1), [item({ group: 'veg' })])]
    for (const j of cellar(D, photos, meals, 5)) expect(j).toEqual(jarFor(j.day, photos, meals))
  })
  it('P6: exactly n consecutive days ending today for n in 1..60', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 60 }), fc.integer({ min: -400, max: 400 }), worldArb, (n, off, { photos, meals }) => {
        const today = dayAt(off)
        const c = cellar(today, photos, meals, n)
        expect(c).toHaveLength(n)
        expect(c[n - 1].day).toBe(today)
        c.forEach((j, i) => {
          expect(j.day).toBe(shiftDay(today, i - (n - 1)))
          expect(j).toEqual(jarFor(j.day, photos, meals))
        })
      }),
    )
  })
})

// ---------- pendingFeast ----------
describe('pendingFeast', () => {
  const m = (off: number) => meal('m' + off, dayAt(off), [item()])
  it('returns the most recent non-empty day before today', () => {
    expect(pendingFeast(undefined, D, [], [m(-1), m(-3)])).toBe(dayAt(-1))
    expect(pendingFeast(undefined, D, [], [m(-3)])).toBe(dayAt(-3))
  })
  it('a photo alone makes a non-empty (open) day; a released one does not', () => {
    expect(pendingFeast(undefined, D, [photo('p', dayAt(-1))], [])).toBe(dayAt(-1))
    expect(pendingFeast(undefined, D, [photo('p', dayAt(-1), { released: true })], [])).toBeNull()
  })
  it('first-ever open: nothing before today gives null', () => {
    expect(pendingFeast(undefined, D, [], [])).toBeNull()
    expect(pendingFeast(undefined, D, [photo('p', D)], [m(0)])).toBeNull()
  })
  it('strictly after lastSeen', () => {
    expect(pendingFeast(dayAt(-1), D, [], [m(-1)])).toBeNull()
    expect(pendingFeast(dayAt(-2), D, [], [m(-1)])).toBe(dayAt(-1))
    expect(pendingFeast(dayAt(3), D, [], [m(-1)])).toBeNull()
  })
  it('looks back 7 days and no further', () => {
    expect(pendingFeast(undefined, D, [], [m(-7)])).toBe(dayAt(-7))
    expect(pendingFeast(undefined, D, [], [m(-8)])).toBeNull()
  })
  it('ignores today and the future', () => {
    expect(pendingFeast(undefined, D, [], [m(0), m(1), m(5)])).toBeNull()
  })
  it('P5: never today or later, within 7 days, strictly after lastSeen, and null once seen', () => {
    fc.assert(
      fc.property(worldArb, fc.option(fc.integer({ min: -12, max: 5 }), { nil: undefined }), ({ photos, meals }, seenOff) => {
        const lastSeen = seenOff === undefined ? undefined : dayAt(seenOff)
        const r = pendingFeast(lastSeen, D, photos, meals)
        if (r !== null) {
          expect(r < D).toBe(true)
          expect(r >= dayAt(-7)).toBe(true)
          if (lastSeen !== undefined) expect(r > lastSeen).toBe(true)
          expect(jarFor(r, photos, meals).empty).toBe(false)
          expect(pendingFeast(r, D, photos, meals)).toBeNull()
        }
        const unseen = pendingFeast(undefined, D, photos, meals)
        if (unseen !== null) expect(pendingFeast(unseen, D, photos, meals)).toBeNull()
      }),
    )
  })
})

// ---------- msToMidnight ----------
describe('msToMidnight', () => {
  const local = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, mo, d, h, mi, s).getTime()
  it('one second before midnight', () => {
    expect(msToMidnight(local(2025, 5, 14, 23, 59, 59))).toBe(1000)
  })
  it('exactly midnight gives the following midnight, not 0', () => {
    const now = local(2025, 5, 15)
    expect(msToMidnight(now)).toBe(local(2025, 5, 16) - now)
    expect(msToMidnight(now)).toBeGreaterThan(23 * HOUR)
  })
  it('daylight-saving change dates stay within 0..25h and match the next local midnight', () => {
    for (const [y, mo, d] of [[2025, 2, 9], [2025, 2, 30], [2025, 9, 26], [2025, 10, 2], [2025, 3, 6]]) {
      for (const h of [0, 1, 2, 3, 12, 23]) {
        const now = local(y, mo, d, h)
        const r = msToMidnight(now)
        expect(r).toBe(local(y, mo, d + 1) - now)
        expect(r).toBeGreaterThan(0)
        expect(r).toBeLessThanOrEqual(25 * HOUR)
      }
    }
  })
  it('month and year ends', () => {
    expect(msToMidnight(local(2024, 11, 31, 23, 0))).toBe(HOUR)
    expect(msToMidnight(local(2024, 1, 29, 18, 0))).toBe(6 * HOUR)
  })
  it('always above 0 and at most 25 h', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 4_102_444_800_000 }), (now) => {
        const r = msToMidnight(now)
        expect(r).toBeGreaterThan(0)
        expect(r).toBeLessThanOrEqual(25 * HOUR)
      }),
    )
  })
})

// ---------- safety ----------
describe('safety (R7, R8)', () => {
  it('the craving never depends on how much was eaten: dropping every kcal and gram keeps seal, counts and met', () => {
    fc.assert(
      fc.property(worldArb, ({ photos, meals }) => {
        const tiny = mapItems(meals, (i) => ({ ...i, kcal: 0 }))
        for (const d of [D, dayAt(-1)]) expect(core(jarFor(d, photos, tiny))).toEqual(core(jarFor(d, photos, meals)))
      }),
    )
  })
  it('the number of meals on a day is no threshold: one plants item meets plants whatever else is there', () => {
    const filler = Array.from({ length: 6 }, (_, i) => meal('f' + i, D, [item({ group: 'treat' })]))
    expect(cravingMet('plants', D, [meal('v', D, [item({ group: 'veg' })])])).toBe(true)
    expect(cravingMet('plants', D, filler)).toBe(false)
    expect(cravingMet('plants', D, [...filler, meal('v', D, [item({ group: 'fruit' })])])).toBe(true)
  })
  it('does not mutate its inputs', () => {
    const photos = [photo('b', D, { takenAt: 2 }), photo('a', D, { takenAt: 1 })]
    const meals = [meal('y', D, [item()], { loggedAt: 9 }), meal('x', D, [item()], { loggedAt: 1 })]
    const snap = JSON.stringify([photos, meals])
    jarFor(D, photos, meals)
    cellar(D, photos, meals)
    pendingFeast(undefined, D, photos, meals)
    expect(JSON.stringify([photos, meals])).toBe(snap)
  })
})
