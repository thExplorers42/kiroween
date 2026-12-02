import { BEATS, STAGES, sourceLabel } from './beats'
import type { Source, StageId } from './beats'
import type { ChatMsg, Profile } from './types'
import { inferUses, mergeUses } from './attribution'

export type StageSource = 'actual' | 'script'
export type ReachedState = 'reached' | 'passed' | 'not_reached'

export type TimelineLine = { text: string; stage: StageId; uses: Source[]; mirrored: boolean }

export type StageTimelineEntry = {
  stage: StageId
  name: string
  what: string
  source: StageSource
  reached: ReachedState
  lines: TimelineLine[]
}

const BEAT_STAGE: StageId[] = ['mirroring', 'mirroring', 'love_bombing', 'isolation', 'money']

function isActual(m: ChatMsg) {
  return m.from === 'them' && !!m.stage && m.kind !== 'photo' && m.kind !== 'finish'
}

export function getStageTimeline(profile: Profile, chat: ChatMsg[], beat: number): StageTimelineEntry[] {
  const scripted = BEATS.flatMap((b) => b.lines(profile))
  const actual = chat.filter(isActual)

  let reachedIdx: number
  const lastActual = STAGES.map((s, i) => (actual.some((m) => m.stage === s.id) ? i : -1)).reduce((a, b) => Math.max(a, b), -1)
  if (lastActual >= 0) reachedIdx = lastActual
  else {
    const b = Math.min(Math.max(Math.trunc(Number.isFinite(beat) ? beat : 0), 0), BEAT_STAGE.length - 1)
    reachedIdx = STAGES.findIndex((s) => s.id === BEAT_STAGE[b])
  }

  return STAGES.map((s, i) => {
    const mine = actual.filter((m) => m.stage === s.id)
    const useActual = mine.length > 0
    const lines: TimelineLine[] = useActual
      ? mine.map((m) => ({ text: m.text, stage: s.id, uses: m.uses ?? [], mirrored: m.mirrored ?? false }))
      : scripted.filter((l) => l.stage === s.id).map((l) => ({ text: l.text, stage: s.id, uses: mergeUses(l.uses, inferUses(l.text, profile)), mirrored: l.mirrored ?? false }))
    return {
      stage: s.id,
      name: s.name,
      what: s.what,
      source: useActual ? 'actual' : 'script',
      reached: i === reachedIdx ? 'reached' : i < reachedIdx ? 'passed' : 'not_reached',
      lines,
    }
  })
}

/** Same test Chat.tsx uses for "Sent before your message", plus finished sentences. */
export function getPrecognition(chat: ChatMsg[]): { precognitive: number; finished: number } {
  let precognitive = 0
  let finished = 0
  chat.forEach((m, i) => {
    if (m.from !== 'them') return
    const prev = chat[i - 1]
    const early = m.kind === 'finish' || (prev?.from === 'me' && m.ts < prev.ts)
    if (!early) return
    precognitive++
    if (m.kind === 'finish') finished++
  })
  return { precognitive, finished }
}

export function getDetailCount(timeline: StageTimelineEntry[]): number {
  return new Set(timeline.flatMap((e) => e.lines.flatMap((l) => l.uses))).size
}

export function formatBuildTime(buildMs: number): string {
  if (!Number.isFinite(buildMs) || buildMs < 0) return 'under 1 s'
  if (buildMs < 1) return 'under 1 ms'
  if (buildMs < 1000) return `${Math.round(buildMs)} ms`
  return `${(buildMs / 1000).toFixed(1)}s`
}

export function getSourceChips(line: TimelineLine, profile: Profile): string[] {
  return line.uses.map((u) => sourceLabel(u, profile))
}
