import { describe, expect, it } from 'vitest'
import { aliveState, isSmallHonest } from './alive'
import { sampleAnalysis } from '../data/samples'
import { dayKey, mealKcal, shiftDay } from './day'
import { computeHunger } from './hunger'
import type { Meal, Photo } from './types'

const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime()
const NOW = at(2026, 12, 4, 15, 10)

function plate(key: string, t: number): { photo: Photo; meal: Meal } {
  const a = sampleAnalysis(key)
  const meal: Meal = {
    id: `m-${key}-${t}`,
    photoId: `p-${key}-${t}`,
    loggedAt: t + 60_000,
    eatenAt: t,
    day: dayKey(t),
    label: key,
    items: a.items,
    estimateKcal: a.estimateKcal,
  }
  const photo: Photo = {
    id: meal.photoId!,
    takenAt: t,
    day: meal.day,
    aspect: 1,
    src: `/samples/${key}.jpg`,
    mealId: meal.id,
    analysis: a,
  }
  return { photo, meal }
}

const shame = /only|little|small|kcal|calories|guilty|shame|under your|great job/i

describe('aliveState', () => {
  it('a borrowed snack is a kind face and names a next step and the food', () => {
    const { photo, meal } = plate('snack', NOW - 5 * 60_000)
    expect(isSmallHonest(meal)).toBe(true)
    expect(mealKcal(meal)).toBeLessThan(500)
    const hunger = computeHunger([photo], [meal], NOW)
    expect(hunger.level).toBe(0)
    const a = aliveState({ now: NOW, photos: [photo], meals: [meal], offences: hunger.offences })
    expect(a.pose).toBe('kind')
    expect(a.next.length).toBeGreaterThan(0)
    expect(a.insight).toContain('Apple')
    expect(`${a.say} ${a.next} ${a.insight}`).not.toMatch(shame)
  })

  it('a second, different plate is not the same reaction', () => {
    const snack = plate('snack', NOW - 20 * 60_000)
    const dal = plate('dal', NOW - 4 * 60_000)
    const first = aliveState({
      now: NOW - 10 * 60_000,
      photos: [snack.photo],
      meals: [snack.meal],
      offences: [],
    })
    const second = aliveState({
      now: NOW,
      photos: [snack.photo, dal.photo],
      meals: [snack.meal, dal.meal],
      offences: [],
    })
    expect(second.pose).not.toBe(first.pose)
    expect(second.insight).not.toBe(first.insight)
    expect(second.next).not.toBe(first.next)
    expect(second.insight).toMatch(/rice|dal/i)
    expect(second.pose).toBe('proud')
  })

  it('a typed-down plate looks suspicious, and a small honest one does not', () => {
    const { photo, meal } = plate('dal', NOW - 5 * 60_000)
    const shaved: Meal = { ...meal, items: meal.items.map((i) => ({ ...i, kcal: 10 })) }
    const hunger = computeHunger([photo], [shaved], NOW)
    const a = aliveState({ now: NOW, photos: [photo], meals: [shaved], offences: hunger.offences })
    expect(a.pose).toBe('wary')
    expect(a.say).toMatch(/photo/i)
    expect(`${a.say} ${a.next}`).not.toMatch(shame)

    const tiny = plate('snack', NOW - 5 * 60_000)
    const calm = computeHunger([tiny.photo], [tiny.meal], NOW)
    expect(calm.level).toBe(0)
    expect(aliveState({ now: NOW, photos: [tiny.photo], meals: [tiny.meal], offences: calm.offences }).pose).toBe('kind')
  })

  it('coming back after a missed day is glad, and midnight with no fresh plate is sleepy', () => {
    const old = plate('breakfast', at(2026, 12, 1, 8, 30))
    const back = aliveState({ now: NOW, photos: [old.photo], meals: [old.meal], offences: [] })
    expect(back.pose).toBe('glad')
    expect(back.say).toMatch(/came back/i)

    const earlier = plate('dal', at(2026, 12, 4, 13, 0))
    const late = at(2026, 12, 4, 23, 40)
    const sleepy = aliveState({ now: late, photos: [earlier.photo], meals: [earlier.meal], offences: [] })
    expect(sleepy.pose).toBe('sleepy')

    const just = plate('snack', late - 2 * 60_000)
    const fresh = aliveState({ now: late, photos: [just.photo], meals: [just.meal], offences: [] })
    expect(fresh.pose).toBe('kind')
  })

  it('an unfed plate is the next step, and a brand-new day still names a sitting', () => {
    const t = NOW - 10 * 60_000
    const photo: Photo = { id: 'p', takenAt: t, day: dayKey(t), aspect: 1 }
    const a = aliveState({ now: NOW, photos: [photo], meals: [], offences: [] })
    expect(a.pose).toBe('open')
    expect(a.next).toMatch(/plate/i)

    const empty = aliveState({ now: NOW, photos: [], meals: [], offences: [] })
    expect(empty.pose).toBe('open')
    expect(empty.next).toMatch(/sitting/i)
    expect(empty.insight).toBeNull()
  })

  it('the insight would differ on another day', () => {
    const a = plate('snack', NOW - 5 * 60_000)
    const sameClock = at(2026, 12, 2, 15, 5)
    const otherDay = plate('snack', sameClock)
    const left = aliveState({ now: NOW, photos: [a.photo], meals: [a.meal], offences: [] })
    const right = aliveState({ now: sameClock + 5 * 60_000, photos: [otherDay.photo], meals: [otherDay.meal], offences: [] })
    expect(left.insight).not.toBe(right.insight)
    expect(dayKey(NOW)).not.toBe(shiftDay(dayKey(NOW), -2))
  })
})
