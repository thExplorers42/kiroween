import { copy } from '../copy'
import { computeBalance } from './balance'
import { clock, dayKey, mealTime, shiftDay } from './day'
import { GRACE_MS } from './hunger'
import type { FoodGroup, Meal, Offence, Photo } from './types'

/**
 * Notes Morsel keeps about showing up. Never a diet score: kcal is not an input.
 * Horror lines are only for honesty offences the caller already found
 * (a plate never logged, or a log far below the photo). A small honest plate
 * still gets a warm note.
 */

export type LedgerTone = 'note' | 'blank'

export interface LedgerLine {
  id: 'waiting' | 'blank' | 'shaved' | 'when' | 'variety' | 'return'
  tone: LedgerTone
  text: string
}

const GROUP_WORD: Record<FoodGroup, string> = {
  veg: 'plants',
  fruit: 'fruit',
  protein: 'protein',
  grain: 'grain',
  dairy: 'dairy',
  treat: 'something sweet',
  drink: 'a drink',
  fat: 'something rich',
  other: 'something else',
}

const CORE: FoodGroup[] = ['veg', 'fruit', 'protein', 'grain', 'dairy']
const ALL: FoodGroup[] = [...CORE, 'treat', 'drink', 'fat', 'other']

type Band = 'morning' | 'midday' | 'afternoon' | 'evening' | 'night'

const BANDS: Band[] = ['morning', 'midday', 'afternoon', 'evening', 'night']

const BAND_PHRASE: Record<Band, string> = {
  morning: 'in the morning',
  midday: 'around midday',
  afternoon: 'in the afternoon',
  evening: 'in the evening',
  night: 'late',
}

export function hourBand(hour: number): Band {
  if (hour < 5 || hour >= 22) return 'night'
  if (hour < 11) return 'morning'
  if (hour < 15) return 'midday'
  if (hour < 18) return 'afternoon'
  return 'evening'
}

function phrase(words: string[]): string {
  const w = words.slice(0, 4)
  if (w.length <= 1) return w[0] ?? ''
  if (w.length === 2) return `${w[0]} and ${w[1]}`
  return `${w.slice(0, -1).join(', ')}, and ${w[w.length - 1]}`
}

function weekday(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long' })
}

function showed(meals: Meal[], day: string): boolean {
  return meals.some((m) => m.day === day)
}

export function ledgerLines(meals: Meal[], now: number, offences: Offence[] = [], photos: Photo[] = []): LedgerLine[] {
  const today = dayKey(now)
  const lines: LedgerLine[] = []
  const unlogged = offences.some((o) => o.kind === 'unlogged')
  const under = offences.some((o) => o.kind === 'underlogged')

  if (unlogged) lines.push({ id: 'blank', tone: 'blank', text: copy.record.blank })
  if (under) lines.push({ id: 'shaved', tone: 'blank', text: copy.record.shaved })

  const waiting = photos.some(
    (p) => !p.mealId && !p.released && p.takenAt <= now && now - p.takenAt <= GRACE_MS && now - p.takenAt >= 0,
  )
  if (waiting && !unlogged) {
    lines.push({ id: 'waiting', tone: 'note', text: copy.record.waiting })
  }

  const todayMeals = meals.filter((m) => m.day === today && mealTime(m) <= now)
  const recent = meals.filter((m) => {
    const t = mealTime(m)
    return t <= now && now - t < 14 * 24 * 3600_000
  })

  if (recent.length >= 4) {
    const counts = new Map<Band, number>()
    for (const m of recent) {
      const b = hourBand(new Date(mealTime(m)).getHours())
      counts.set(b, (counts.get(b) ?? 0) + 1)
    }
    const picked = BANDS.filter((b) => (counts.get(b) ?? 0) >= 2)
      .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
      .slice(0, 2)
      .sort((a, b) => BANDS.indexOf(a) - BANDS.indexOf(b))
    if (picked.length === 1) {
      lines.push({ id: 'when', tone: 'note', text: copy.record.when(BAND_PHRASE[picked[0]]) })
    } else if (picked.length === 2) {
      lines.push({ id: 'when', tone: 'note', text: copy.record.whenAnd(BAND_PHRASE[picked[0]], BAND_PHRASE[picked[1]]) })
    }
  }
  if (!lines.some((l) => l.id === 'when') && todayMeals.length > 0) {
    const latest = todayMeals.reduce((a, b) => (mealTime(a) >= mealTime(b) ? a : b))
    lines.push({ id: 'when', tone: 'note', text: copy.record.showedUp(clock(mealTime(latest))) })
  }

  if (todayMeals.length > 0) {
    const items = todayMeals.flatMap((m) => m.items)
    const core = computeBalance(items).groups
    const kinds = (core.length ? CORE : ALL).filter((g) => (core.length ? core.includes(g) : items.some((i) => i.group === g)))
    const words = kinds.map((g) => GROUP_WORD[g])
    const text =
      words.length === 0
        ? copy.record.tasted
        : words.length === 1
          ? copy.record.varietyOne(words[0])
          : copy.record.variety(phrase(words))
    lines.push({ id: 'variety', tone: 'note', text })
  }

  if (showed(meals, today)) {
    let run = 0
    for (let i = 0; i < 28; i++) {
      if (!showed(meals, shiftDay(today, -i))) break
      run++
    }
    let text: string = copy.record.starts
    if (run >= 3) text = copy.record.cameBackSince(weekday(shiftDay(today, -(run - 1))))
    else if (run === 2) text = copy.record.cameBack
    else if (meals.some((m) => m.day < today)) text = copy.record.cameBackBlank
    lines.push({ id: 'return', tone: 'note', text })
  }

  return lines
}
