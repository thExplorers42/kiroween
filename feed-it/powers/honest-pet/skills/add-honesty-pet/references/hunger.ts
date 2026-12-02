// Reference: generic honesty-only hunger. Adapted from Feed It's src/lib/hunger.ts.
// Pure: no React, no storage, no Date.now() inside (the default is only for callers).
// "Capture" = something recorded before logging (photo, receipt, timer). "Log" = the confirmed record.

export interface Capture {
  id: string
  takenAt: number // epoch ms
  logId?: string // set once the user logs it
  released?: boolean // user chose "let it go": excluded, never deleted
}

export interface Log {
  id: string
  loggedAt: number
  /** The tracked quantity (money, minutes, kcal). Only compared with the estimate; never a hunger input by itself. */
  quantity: number
  /** The tool's own number for the same capture, if there was one. */
  estimate?: number
}

export type Mood = 'content' | 'full' | 'peckish' | 'hungry' | 'ravenous' | 'sleepy'

export interface Offence {
  kind: 'unlogged' | 'underlogged'
  captureId: string
  since: number
}

export interface HungerState {
  level: 0 | 1 | 2 | 3
  mood: Mood
  offences: Offence[]
  /** captureId -> bite stage. A visual mask only; nothing is deleted. */
  bites: Record<string, 1 | 2 | 3>
}

export const GRACE_MS = 45 * 60_000 // snap now, log later is fine
export const UNDERLOG_RATIO = 0.6 // logged below 60% of the estimate = more than 40% under
export const MIN_ESTIMATE = 150 // tiny estimates are too noisy to judge (use your domain's unit)
export const WINDOW_MS = 36 * 3_600_000 // old offences are forgiven
const FED_RECENTLY_MS = 90 * 60_000
const PECKISH_AFTER_MS = 5 * 3_600_000

export function findOffences(captures: Capture[], logs: Log[], now: number): Offence[] {
  const byId = new Map(logs.map((l) => [l.id, l]))
  const out: Offence[] = []
  for (const c of captures) {
    if (c.released || c.takenAt > now || now - c.takenAt > WINDOW_MS) continue
    if (!c.logId) {
      if (now - c.takenAt > GRACE_MS) out.push({ kind: 'unlogged', captureId: c.id, since: c.takenAt + GRACE_MS })
      continue
    }
    const log = byId.get(c.logId)
    if (!log || !log.estimate || log.estimate < MIN_ESTIMATE) continue
    if (log.quantity < log.estimate * UNDERLOG_RATIO) {
      out.push({ kind: 'underlogged', captureId: c.id, since: log.loggedAt })
    }
  }
  return out.sort((a, b) => a.since - b.since)
}

/** Peckish is cosmetic. Hungry moods appear only when there are offences. */
function moodFor(level: number, captures: Capture[], logs: Log[], now: number, hour: number): Mood {
  if (level >= 2) return 'ravenous'
  if (level === 1) return 'hungry'
  const lastLog = logs.reduce((t, l) => Math.max(t, l.loggedAt), 0)
  if (now - lastLog < FED_RECENTLY_MS) return 'full'
  if (hour >= 23 || hour < 6) return 'sleepy'
  if (hour >= 10 && now - lastLog > PECKISH_AFTER_MS) return 'peckish'
  return 'content'
}

export function computeHunger(captures: Capture[], logs: Log[], now: number, hour = new Date(now).getHours()): HungerState {
  const offences = findOffences(captures, logs, now)
  const hours = offences.length ? (now - offences[0].since) / 3_600_000 : 0
  // offences raise the level; the longer the oldest stands, the deeper it goes. Capped at 3.
  const level = (offences.length === 0 ? 0 : Math.min(3, offences.length + (hours > 3 ? 1 : 0))) as HungerState['level']

  const bites: HungerState['bites'] = {}
  if (level > 0) {
    const offending = new Set(offences.map((o) => o.captureId))
    captures
      .filter((c) => !offending.has(c.id) && !c.released) // never bite the item that needs fixing
      .sort((a, b) => b.takenAt - a.takenAt)
      .slice(0, level * 2)
      .forEach((c, i) => {
        const stage = Math.max(1, Math.min(3, level - Math.floor(i / 2) + (i === 0 && hours > 1 ? 1 : 0)))
        bites[c.id] = stage as 1 | 2 | 3
      })
  }
  return { level, mood: moodFor(level, captures, logs, now, hour), offences, bites }
}
