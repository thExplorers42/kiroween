import { copy } from '../copy'
import { computeBalance } from './balance'
import { clock, dayKey, mealKcal, mealTime, shiftDay } from './day'
import { GRACE_MS, UNDERLOG_RATIO, WINDOW_MS } from './hunger'
import type { Balance, FoodGroup, FoodItem, Meal, Offence, Photo } from './types'
import type { Pose } from './pose'

/**
 * What Morsel is doing right now, aside from the honesty hunger level.
 * A small honest plate stays kind. Amount never raises hunger and never gets praised.
 * The next line is about today's sittings or the one thing still missing.
 * The insight names today's food and the hour, so a different plate reads differently.
 */

export const SMALL_HONEST_KCAL = 500
const FRESH_MS = 90 * 60 * 1000
const CORE: FoodGroup[] = ['veg', 'fruit', 'protein', 'grain', 'dairy']

export interface Alive {
  pose: Pose
  say: string
  next: string
  insight: string | null
}

export interface AliveInput {
  now: number
  photos: Photo[]
  meals: Meal[]
  offences: Offence[]
  chewing?: boolean
}

const WANT: { key: keyof Pick<Balance, 'veg' | 'protein' | 'fibre' | 'variety'>; thing: string }[] = [
  { key: 'veg', thing: 'something green' },
  { key: 'protein', thing: 'some protein' },
  { key: 'fibre', thing: 'something with fibre' },
  { key: 'variety', thing: 'a new kind of food' },
]

function shortName(name: string) {
  return name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
}

function foodPhrase(items: FoodItem[]) {
  const names = items.map((i) => shortName(i.name)).filter(Boolean).slice(0, 2)
  if (names.length === 0) return 'That plate'
  if (names.length === 1) return names[0]
  return `${names[0]} and ${names[1]}`
}

function todayMeals(meals: Meal[], today: string, now: number) {
  return meals.filter((m) => m.day === today && mealTime(m) <= now).sort((a, b) => mealTime(a) - mealTime(b))
}

function gapBefore(meals: Meal[], today: string) {
  const prev = meals.filter((m) => m.day < today)
  if (prev.length === 0) return false
  const last = prev.reduce((a, m) => (m.day > a ? m.day : a), prev[0].day)
  return last < shiftDay(today, -1)
}

export function isUnderlogged(meal: Meal) {
  return !!meal.estimateKcal && meal.estimateKcal >= 150 && mealKcal(meal) < meal.estimateKcal * UNDERLOG_RATIO
}

export function isSmallHonest(meal: Meal) {
  const kcal = mealKcal(meal)
  if (kcal <= 0 || isUnderlogged(meal)) return false
  return kcal < SMALL_HONEST_KCAL
}

function coreGroups(meals: Meal[]) {
  const out = new Set<FoodGroup>()
  for (const m of meals) for (const i of m.items) if (CORE.includes(i.group)) out.add(i.group)
  return out
}

function addedGroup(latest: Meal, earlier: Meal[]) {
  const before = coreGroups(earlier)
  return latest.items.some((i) => CORE.includes(i.group) && !before.has(i.group))
}

function sealedToday(photos: Photo[], meals: Meal[], today: string) {
  if (!meals.some((m) => m.day === today)) return false
  return photos.filter((p) => p.day === today && !p.released).every((p) => !!p.mealId)
}

function waitingPhoto(photos: Photo[], now: number) {
  return photos
    .filter((p) => !p.mealId && !p.released && p.takenAt <= now && now - p.takenAt <= GRACE_MS)
    .sort((a, b) => a.takenAt - b.takenAt)[0]
}

function unfedPhoto(photos: Photo[], now: number) {
  return photos
    .filter((p) => !p.mealId && !p.released && p.takenAt <= now && now - p.takenAt <= WINDOW_MS)
    .sort((a, b) => a.takenAt - b.takenAt)[0]
}

function thinSpot(items: FoodItem[]): string | null {
  if (items.length === 0) return null
  const b = computeBalance(items)
  let best = WANT[0]
  for (const w of WANT) if (b[w.key] < b[best.key]) best = w
  return b[best.key] >= 0.85 ? null : best.thing
}

function sittingLine(now: number, meals: Meal[]) {
  const h = new Date(now).getHours()
  const hours = meals.map((m) => new Date(mealTime(m)).getHours())
  const has = (a: number, b: number) => hours.some((x) => x >= a && x < b)
  if (h < 11 && !has(5, 11)) return copy.alive.nextBreakfast
  if (h < 15 && !has(11, 15)) return copy.alive.nextLunch
  if (h < 18 && has(11, 15) && !has(15, 18)) return copy.alive.nextSnack
  if (h < 22 && !has(17, 22)) return copy.alive.nextDinner
  if (meals.length === 0) {
    if (h < 11) return copy.alive.nextBreakfast
    if (h < 15) return copy.alive.nextLunch
    if (h < 18) return copy.alive.nextSnack
    if (h < 22) return copy.alive.nextDinner
    return copy.alive.nextNight
  }
  return null
}

export function nextStep(now: number, photos: Photo[], meals: Meal[]): string {
  const today = dayKey(now)
  const todays = todayMeals(meals, today, now)
  const unfed = unfedPhoto(photos, now)
  if (unfed) return copy.alive.nextPlate(clock(unfed.takenAt))
  const sitting = sittingLine(now, todays)
  const want = thinSpot(todays.flatMap((m) => m.items))
  if (sitting && want) return `${sitting} ${copy.alive.andWants(want)}`
  if (sitting) return sitting
  if (want) return copy.alive.nextWant(want)
  if (todays.length) return copy.alive.nextWax
  return copy.alive.nextNight
}

function weekday(t: number) {
  return new Date(t).toLocaleDateString(undefined, { weekday: 'long' })
}

function insightFor(now: number, meals: Meal[]): string | null {
  const today = dayKey(now)
  const todays = todayMeals(meals, today, now)
  const latest = todays[todays.length - 1]
  if (latest) return copy.alive.insight(foodPhrase(latest.items), clock(mealTime(latest)), weekday(mealTime(latest)))
  if (gapBefore(meals, today)) return copy.alive.insightGap
  return null
}

function hungrySay(photos: Photo[], offences: Offence[], today: string) {
  const missed = offences.find((o) => o.kind === 'unlogged')
  const photo = missed && photos.find((p) => p.id === missed.photoId)
  if (!photo) return copy.say.underlogged
  const when = `${photo.day !== today ? 'yesterday’s' : 'the'} ${clock(photo.takenAt)}`
  return copy.say.missed(when, photos.some((p) => p.id !== photo.id && !p.released))
}

function night(now: number) {
  const h = new Date(now).getHours()
  return h >= 23 || h < 6
}

export function aliveState({ now, photos, meals, offences, chewing }: AliveInput): Alive {
  const today = dayKey(now)
  const todays = todayMeals(meals, today, now)
  const latest = todays[todays.length - 1]
  const fresh = !!latest && now - latest.loggedAt < FRESH_MS
  const gap = gapBefore(meals, today)
  const firstRun = meals.length === 0 && photos.length === 0
  const waiting = waitingPhoto(photos, now)
  const next = nextStep(now, photos, meals)
  const insight = insightFor(now, meals)

  let pose: Pose = 'content'
  if (chewing) pose = 'chewing'
  else if (offences.some((o) => o.kind === 'underlogged')) pose = 'wary'
  else if (offences.some((o) => o.kind === 'unlogged')) pose = 'hungry'
  else if (waiting) pose = 'open'
  else if (latest && night(now) && !fresh) pose = 'sleepy'
  else if (latest && isSmallHonest(latest)) pose = 'kind'
  else if (latest && gap && todays.length === 1) pose = 'glad'
  else if (latest && addedGroup(latest, todays.slice(0, -1))) pose = 'proud'
  else if (latest && sealedToday(photos, meals, today) && todays.length === 1) pose = 'proud'
  else if (latest) pose = 'pleased'
  else if (night(now)) pose = 'sleepy'
  else if (gap) pose = 'glad'
  else if (firstRun) pose = 'open'
  else {
    const last = meals.reduce((t, m) => Math.max(t, m.loggedAt), 0)
    const h = new Date(now).getHours()
    pose = h >= 10 && now - last > 5 * 60 * 60 * 1000 ? 'peckish' : 'content'
  }

  const say =
    pose === 'chewing' ? copy.say.feeding
    : pose === 'wary' ? copy.alive.say.wary
    : pose === 'hungry' ? hungrySay(photos, offences, today)
    : pose === 'open' && waiting ? copy.say.waiting
    : pose === 'open' ? copy.say.firstRun
    : pose === 'kind' ? (gap ? copy.alive.say.kindBack : copy.alive.say.kind)
    : pose === 'glad' ? copy.alive.say.glad
    : pose === 'proud' ? copy.alive.say.proud
    : pose === 'pleased' ? copy.alive.say.pleased
    : pose === 'sleepy' ? copy.say.sleepy
    : pose === 'peckish' ? copy.say.peckish
    : copy.say.content

  return { pose, say, next, insight }
}
