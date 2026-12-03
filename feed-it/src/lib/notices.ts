import { copy } from '../copy'
import { dayKey, shiftDay } from './day'
import { msToMidnight } from './feast'
import { GRACE_MS, WINDOW_MS } from './hunger'
import type { Meal, Photo } from './types'

/**
 * Local whispers. One per occasion. Never about how much was eaten.
 * A day counts as showing up when a meal was logged, however small, or the
 * photo was released ("I didn't eat this"). An unlogged photo is the plate
 * whispers, not this blank-page one.
 */

export type NoticeKind = 'evening-unlogged' | 'midnight-waiting' | 'return-blank'

export interface Notice {
  kind: NoticeKind
  /** Stable for the occasion, so the same whisper is not sent twice. */
  key: string
  title: string
  body: string
}

export interface SentMark {
  kind: NoticeKind
  key: string
}

const EVENING_HOUR = 18
const MORNING_HOUR = 8
const MIDNIGHT_WINDOW_MS = 90 * 60 * 1000
const MIN_RUN = 2
const LOOKS: [number, number][] = [
  [MORNING_HOUR, 0],
  [EVENING_HOUR, 0],
  [22, 30],
]

function isMark(v: unknown): v is SentMark {
  if (!v || typeof v !== 'object') return false
  const m = v as SentMark
  return (m.kind === 'evening-unlogged' || m.kind === 'midnight-waiting' || m.kind === 'return-blank') && typeof m.key === 'string'
}

export function parseSent(raw: string | null): SentMark[] {
  if (!raw) return []
  try {
    const v = JSON.parse(raw) as unknown
    if (!Array.isArray(v)) return []
    return v.filter(isMark).slice(-40)
  } catch {
    return []
  }
}

export function storeSent(prev: SentMark[], mark: SentMark): SentMark[] {
  return [...prev.filter((s) => !(s.kind === mark.kind && s.key === mark.key)), mark].slice(-40)
}

/** A logged meal of any size, or a photo the person said they didn't eat. */
export function dayShown(day: string, photos: Photo[], meals: Meal[]): boolean {
  if (meals.some((m) => m.day === day)) return true
  return photos.some((p) => p.day === day && p.released)
}

/**
 * The blank day that ended a run of at least two shown days, if nothing has
 * been shown since. Null when the run is intact, too short, or they came back.
 */
export function blankAfterRun(photos: Photo[], meals: Meal[], today: string): string | null {
  for (let i = 1; i <= 7; i++) {
    const day = shiftDay(today, -i)
    if (!dayShown(day, photos, meals)) continue
    if (i === 1) return null
    let run = 0
    for (let j = i; j < i + 28; j++) {
      if (!dayShown(shiftDay(today, -j), photos, meals)) break
      run++
    }
    if (run < MIN_RUN) return null
    return shiftDay(today, -(i - 1))
  }
  return null
}

function waitingPlates(photos: Photo[], now: number): Photo[] {
  return photos.filter(
    (p) => !p.released && !p.mealId && p.takenAt <= now && now - p.takenAt > GRACE_MS && now - p.takenAt <= WINDOW_MS,
  )
}

/** The one whisper due now, if any. Already-sent marks suppress repeats. */
export function dueNotice(photos: Photo[], meals: Meal[], now: number, sent: SentMark[]): Notice | null {
  const today = dayKey(now)
  const hour = new Date(now).getHours()
  const sentHas = (kind: NoticeKind, key: string) => sent.some((s) => s.kind === kind && s.key === key)
  const waiting = waitingPlates(photos, now)
  const toMidnight = msToMidnight(now)
  const late = hour >= EVENING_HOUR && toMidnight <= MIDNIGHT_WINDOW_MS
  const evening = hour >= EVENING_HOUR && toMidnight > MIDNIGHT_WINDOW_MS

  if (late && waiting.length > 0 && !sentHas('midnight-waiting', today)) {
    return { kind: 'midnight-waiting', key: today, title: copy.notices.midnightTitle, body: copy.notices.midnightBody }
  }
  if (evening && waiting.length > 0 && !sentHas('evening-unlogged', today)) {
    return { kind: 'evening-unlogged', key: today, title: copy.notices.eveningTitle, body: copy.notices.eveningBody }
  }

  if (hour < MORNING_HOUR) return null
  if (dayShown(today, photos, meals)) return null
  const blank = blankAfterRun(photos, meals, today)
  if (!blank || sentHas('return-blank', blank)) return null
  // A photo left on that day is the plate whisper and the open jar, not a second nag.
  if (photos.some((p) => p.day === blank && !p.released && !p.mealId)) return null
  return { kind: 'return-blank', key: blank, title: copy.notices.returnTitle, body: copy.notices.returnBody }
}

/** Next 08:00, 18:00, or 22:30 local. */
export function nextLookAt(now: number): number {
  const d = new Date(now)
  const times: number[] = []
  for (let day = 0; day <= 1; day++) {
    for (const [h, m] of LOOKS) {
      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + day, h, m, 0, 0).getTime()
      if (t > now) times.push(t)
    }
  }
  return times.sort((a, b) => a - b)[0]
}

/** The next moment a whisper could become true: a clock boundary, or the end of a grace period. */
export function nextNoticeCheck(photos: Photo[], now: number): number {
  let at = nextLookAt(now)
  for (const p of photos) {
    if (p.released || p.mealId || p.takenAt > now) continue
    const due = p.takenAt + GRACE_MS + 1000
    if (due > now && due < at) at = due
  }
  return at
}
