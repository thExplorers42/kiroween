import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { computeHunger, findOffences, moodFor, GRACE_MS, UNDERLOG_RATIO, WINDOW_MS } from './hunger'
import { dayKey } from './day'
import type { FoodItem, Meal, Photo } from './types'

const MIN = 60_000
const NOW = new Date(2026, 9, 31, 19, 0).getTime()

const item = (kcal: number): FoodItem => ({
  id: 'i', name: 'Food', portion: '1', grams: 100, kcal, protein: 0, carbs: 0, fat: 0,
  fibre: 0, group: 'other', confidence: 0.8, bbox: null,
})

type Kind = 'unlogged' | 'honest' | 'shaved' | 'noEstimate' | 'tiny'
interface Spec {
  ageMin: number
  kind: Kind
  est: number // model estimate, 150..3000
  extra: number // honest: kcal above the 60% line
  cut: number // honest: how much `extra` is reduced in the "lowered" variant
  free: number // noEstimate/tiny: any kcal
  freeLow: number // lowered variant, <= free
  released: boolean
}

const specArb: fc.Arbitrary<Spec> = fc
  .record({
    ageMin: fc.integer({ min: 0, max: 40 * 60 }),
    kind: fc.constantFrom<Kind>('unlogged', 'honest', 'shaved', 'noEstimate', 'tiny'),
    est: fc.integer({ min: 150, max: 3000 }),
    extra: fc.integer({ min: 0, max: 2000 }),
    free: fc.integer({ min: 0, max: 5000 }),
    released: fc.boolean(),
    cutFrac: fc.double({ min: 0, max: 1, noNaN: true }),
    lowFrac: fc.double({ min: 0, max: 1, noNaN: true }),
  })
  .map((r) => ({
    ageMin: r.ageMin, kind: r.kind, est: r.est, extra: r.extra, released: r.released, free: r.free,
    cut: Math.floor(r.extra * r.cutFrac), freeLow: Math.floor(r.free * r.lowFrac),
  }))

const specsArb = fc.array(specArb, { maxLength: 8 })

function build(specs: Spec[], lowered = false, now = NOW) {
  const photos: Photo[] = []
  const meals: Meal[] = []
  specs.forEach((s, i) => {
    const takenAt = now - s.ageMin * MIN
    const base: Photo = { id: `p${i}`, takenAt, day: dayKey(takenAt), aspect: 1, released: s.released }
    if (s.kind === 'unlogged') return void photos.push(base)
    const honestKcal = Math.ceil(s.est * UNDERLOG_RATIO) + s.extra - (lowered ? s.cut : 0)
    const kcal =
      s.kind === 'honest' ? honestKcal
      : s.kind === 'shaved' ? Math.floor(s.est * UNDERLOG_RATIO) - 1 > 0 ? Math.floor(s.est * UNDERLOG_RATIO) - 1 : 0
      : lowered ? s.freeLow : s.free
    const estimateKcal = s.kind === 'noEstimate' ? undefined : s.kind === 'tiny' ? s.est % 150 : s.est
    const loggedAt = Math.min(now, takenAt + MIN)
    meals.push({
      id: `m${i}`, photoId: base.id, loggedAt, day: dayKey(loggedAt), label: 'Meal',
      items: [item(kcal)], estimateKcal,
    })
    photos.push({ ...base, mealId: `m${i}` })
  })
  return { photos, meals }
}

describe('computeHunger examples', () => {
  it('empty day is calm', () => {
    const h = computeHunger([], [], NOW)
    expect(h.level).toBe(0)
    expect(h.bites).toEqual({})
  })
  it('zero kcal logged and no photos gives hunger 0', () => {
    const m: Meal = { id: 'm', loggedAt: NOW - 60 * MIN, day: dayKey(NOW), label: 'x', items: [item(0)] }
    expect(computeHunger([], [m], NOW).level).toBe(0)
  })
  it('44 minutes is fine, 46 is an offence', () => {
    const at = (min: number): Photo => ({ id: 'p', takenAt: NOW - min * MIN, day: dayKey(NOW), aspect: 1 })
    expect(computeHunger([at(44)], [], NOW).level).toBe(0)
    expect(computeHunger([at(46)], [], NOW).level).toBe(1)
  })
  it('exactly 60% of the estimate is honest, just under is not', () => {
    const photo: Photo = { id: 'p', takenAt: NOW - 10 * MIN, day: dayKey(NOW), aspect: 1, mealId: 'm' }
    const mk = (kcal: number): Meal => ({ id: 'm', photoId: 'p', loggedAt: NOW - 5 * MIN, day: dayKey(NOW), label: 'x', items: [item(kcal)], estimateKcal: 1000 })
    expect(findOffences([photo], [mk(600)], NOW)).toEqual([])
    expect(findOffences([photo], [mk(599)], NOW)).toHaveLength(1)
  })
  it('level is offences, plus one once the oldest has stood 3h, capped at 3', () => {
    const p = (id: string, ageMin: number): Photo => ({ id, takenAt: NOW - ageMin * MIN, day: dayKey(NOW), aspect: 1 })
    expect(computeHunger([p('a', 46 + 120)], [], NOW).level).toBe(1) // since 2h ago
    expect(computeHunger([p('a', 45 + 181)], [], NOW).level).toBe(2)
    expect(computeHunger([p('a', 600), p('b', 600), p('c', 600)], [], NOW).level).toBe(3)
  })
  it('window edge: an unlogged photo older than 36h is forgiven', () => {
    const old: Photo = { id: 'p', takenAt: NOW - WINDOW_MS - 1, day: dayKey(NOW), aspect: 1 }
    expect(computeHunger([old], [], NOW).level).toBe(0)
  })
})

describe('hunger properties', () => {
  it('P1: lowering kcal of honestly-logged meals never raises hunger (state is identical)', () => {
    fc.assert(
      fc.property(specsArb, (specs) => {
        // only honest / no-estimate / tiny-estimate meals get lowered; others are unchanged
        const hi = build(specs, false)
        const lo = build(specs, true)
        const a = computeHunger(hi.photos, hi.meals, NOW)
        const b = computeHunger(lo.photos, lo.meals, NOW)
        expect(b.level).toBeLessThanOrEqual(a.level)
        expect(b).toEqual(a)
      }),
    )
  })

  it('P1b: with no photos, no meal log can make Morsel hungry', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 6000 }), { maxLength: 10 }), (kcals) => {
        const meals: Meal[] = kcals.map((k, i) => ({ id: `m${i}`, loggedAt: NOW - i * MIN, day: dayKey(NOW), label: 'x', items: [item(k)] }))
        const h = computeHunger([], meals, NOW)
        expect(h.level).toBe(0)
        expect(h.bites).toEqual({})
        expect(h.offences).toEqual([])
      }),
    )
  })

  it('P2: logging every offending photo and restoring shaved meals gives level 0 and no bites', () => {
    fc.assert(
      fc.property(specsArb, (specs) => {
        const { photos, meals } = build(specs)
        const offending = new Map(findOffences(photos, meals, NOW).map((o) => [o.photoId, o.kind]))
        const healedMeals = meals.map((m) =>
          offending.get(m.photoId!) === 'underlogged' ? { ...m, items: [item(m.estimateKcal!)] } : m,
        )
        const healedPhotos = photos.map((p) => {
          if (offending.get(p.id) !== 'unlogged') return p
          healedMeals.push({ id: `new-${p.id}`, photoId: p.id, loggedAt: NOW, day: dayKey(NOW), label: 'x', items: [item(0)] })
          return { ...p, mealId: `new-${p.id}` }
        })
        const h = computeHunger(healedPhotos, healedMeals, NOW)
        expect(h.level).toBe(0)
        expect(h.bites).toEqual({})
        expect(h.offences).toEqual([])
      }),
    )
  })

  it('P3: the offending photo is never itself bitten; bites are valid and on real, unreleased photos', () => {
    fc.assert(
      fc.property(specsArb, (specs) => {
        const { photos, meals } = build(specs)
        const h = computeHunger(photos, meals, NOW)
        const offending = new Set(h.offences.map((o) => o.photoId))
        for (const [id, stage] of Object.entries(h.bites)) {
          expect(offending.has(id)).toBe(false)
          expect([1, 2, 3]).toContain(stage)
          const p = photos.find((x) => x.id === id)!
          expect(p).toBeDefined()
          expect(p.released).not.toBe(true)
        }
        expect(h.level).toBeGreaterThanOrEqual(0)
        expect(h.level).toBeLessThanOrEqual(3)
        if (h.level === 0) expect(h.bites).toEqual({})
      }),
    )
  })

  it('H3: level never drops as time passes while the offences stay inside the window', () => {
    fc.assert(
      fc.property(specsArb, fc.integer({ min: 0, max: 600 }), (specs, dMin) => {
        const { photos, meals } = build(specs.map((s) => ({ ...s, ageMin: s.ageMin % 600 })))
        const a = computeHunger(photos, meals, NOW)
        const b = computeHunger(photos, meals, NOW + dMin * MIN)
        expect(b.level).toBeGreaterThanOrEqual(a.level)
      }),
    )
  })

  it('H6: photos outside the window have no effect', () => {
    fc.assert(
      fc.property(specsArb, fc.integer({ min: 1, max: 5000 }), (specs, extraMin) => {
        const { photos, meals } = build(specs)
        const stale: Photo = { id: 'stale', takenAt: NOW - WINDOW_MS - extraMin * MIN, day: dayKey(NOW - WINDOW_MS - extraMin * MIN), aspect: 1 }
        const a = computeHunger(photos, meals, NOW)
        const b = computeHunger([...photos, stale], meals, NOW)
        expect(b.level).toBe(a.level)
        expect(b.offences).toEqual(a.offences)
      }),
    )
  })

  it('mood is hungry only when there are offences', () => {
    fc.assert(
      fc.property(specsArb, (specs) => {
        const { photos, meals } = build(specs)
        const h = computeHunger(photos, meals, NOW)
        if (h.offences.length === 0) expect(['hungry', 'ravenous']).not.toContain(h.mood)
        else expect(['hungry', 'ravenous']).toContain(h.mood)
      }),
    )
  })

  it('grace period is honoured for any age under 45 minutes', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: GRACE_MS }), (ms) => {
        const p: Photo = { id: 'p', takenAt: NOW - ms, day: dayKey(NOW), aspect: 1 }
        expect(computeHunger([p], [], NOW).level).toBe(0)
      }),
    )
  })
})

describe('peckish and sleepy are cosmetic', () => {
  const nowArb = fc.integer({ min: 0, max: 3 * 24 * 60 }).map((m) => NOW - 24 * 60 * MIN + m * MIN)

  it('a peckish or sleepy mood implies level 0 and no bites', () => {
    fc.assert(
      fc.property(specsArb, nowArb, (specs, now) => {
        const { photos, meals } = build(specs, false, now)
        const h = computeHunger(photos, meals, now)
        if (h.mood === 'peckish' || h.mood === 'sleepy') {
          expect(h.level).toBe(0)
          expect(h.bites).toEqual({})
          expect(h.offences).toEqual([])
        }
      }),
    )
  })

  it('moodFor returns peckish or sleepy only at level 0', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 3 }), specsArb, nowArb, (level, specs, now) => {
        const { photos, meals } = build(specs, false, now)
        expect(['peckish', 'sleepy', 'full', 'content']).not.toContain(moodFor(level, photos, meals, now))
      }),
    )
  })

  it('with no offences the level and bites ignore the time since the last meal', () => {
    fc.assert(
      fc.property(specsArb, fc.integer({ min: 0, max: 48 * 60 }), nowArb, (specs, gapMin, now) => {
        const { photos, meals } = build(specs, false, now)
        if (computeHunger(photos, meals, now).offences.length > 0) return
        // Move every meal earlier: a longer logging gap, same honesty.
        const older = meals.map((m) => ({ ...m, loggedAt: m.loggedAt - gapMin * MIN }))
        const h = computeHunger(photos, older, now)
        expect(h.level).toBe(0)
        expect(h.bites).toEqual({})
      }),
    )
  })

  it('a long gap since the last meal can make Morsel peckish without raising the level', () => {
    const noon = new Date(2026, 9, 31, 14, 0).getTime()
    const m: Meal = { id: 'm', loggedAt: noon - 8 * 60 * MIN, day: dayKey(noon), label: 'x', items: [item(300)] }
    const h = computeHunger([], [m], noon)
    expect(h.mood).toBe('peckish')
    expect(h.level).toBe(0)
    expect(h.bites).toEqual({})
  })
})

describe('first-run mood (zero data)', () => {
  const FED = 90 * MIN
  const PECKISH_AFTER = 5 * 60 * MIN
  /** The mood rule before the care-net-gaps change, kept to prove nothing else moved. */
  const legacyMoodFor = (level: number, photos: Photo[], meals: Meal[], now: number) => {
    if (level >= 2) return 'ravenous'
    if (level === 1) return 'hungry'
    const h = new Date(now).getHours()
    const lastMeal = meals.reduce((t, m) => Math.max(t, m.loggedAt), 0)
    if (now - lastMeal < FED) return 'full'
    if (h >= 23 || h < 6) return 'sleepy'
    const today = dayKey(now)
    const anyToday = meals.some((m) => m.day === today) || photos.some((p) => p.day === today)
    if (h >= 10 && (!anyToday || now - lastMeal > PECKISH_AFTER)) return 'peckish'
    return 'content'
  }
  const anyNowArb = fc.integer({ min: 0, max: 14 * 24 * 60 }).map((m) => NOW - 7 * 24 * 60 * MIN + m * MIN)
  const at = (h: number, m = 0) => new Date(2026, 9, 31, h, m).getTime()

  it('P9: with nothing at all, level 0 is sleepy at 23-05 and content otherwise', () => {
    fc.assert(
      fc.property(anyNowArb, (now) => {
        const h = new Date(now).getHours()
        expect(moodFor(0, [], [], now)).toBe(h >= 23 || h < 6 ? 'sleepy' : 'content')
      }),
    )
  })

  it('P9: levels 1 and 2-3 stay hungry and ravenous with nothing at all', () => {
    fc.assert(
      fc.property(anyNowArb, (now) => {
        expect(moodFor(1, [], [], now)).toBe('hungry')
        expect(moodFor(2, [], [], now)).toBe('ravenous')
        expect(moodFor(3, [], [], now)).toBe('ravenous')
      }),
    )
  })

  it('P10: with at least one photo or meal, moodFor equals the legacy rule', () => {
    fc.assert(
      fc.property(specsArb, anyNowArb, fc.integer({ min: 0, max: 3 }), (specs, now, level) => {
        const { photos, meals } = build(specs, false, now)
        fc.pre(photos.length > 0 || meals.length > 0)
        expect(moodFor(level, photos, meals, now)).toBe(legacyMoodFor(level, photos, meals, now))
      }),
    )
  })

  it('examples', () => {
    expect(moodFor(0, [], [], at(14))).toBe('content')
    expect(moodFor(0, [], [], at(2))).toBe('sleepy')
    expect(moodFor(0, [], [], at(23))).toBe('sleepy')
    expect(moodFor(0, [], [], at(6))).toBe('content')
    const yesterday: Photo = { id: 'p', takenAt: at(14) - 24 * 60 * MIN, day: dayKey(at(14) - 24 * 60 * MIN), aspect: 1, mealId: 'x' }
    expect(moodFor(0, [yesterday], [], at(14))).toBe('peckish')
  })
})
