import type { MatchId, Persona, PersonaVoice, Profile, Thread, ThreadMsg } from './types'
import { firstName } from './clone'
import { hash32 } from './matching'
import { fillTokens, clampLine } from './replies'

export const THREAD_CAP = 100

/** Append a message and drop the oldest beyond the cap. Never mutates the input. */
export function addMessage(t: Thread, m: ThreadMsg, cap = THREAD_CAP): Thread {
  const messages = [...t.messages, m]
  return { ...t, messages: messages.length > cap ? messages.slice(messages.length - cap) : messages }
}

/** Last message time, or the time of the match when the thread is empty. */
export function lastActivity(t: Thread): number {
  const last = t.messages[t.messages.length - 1]
  return last ? last.ts : t.matchedAt
}

/** Unread while the newest message from the match is newer than the time the user last opened the thread. */
export function isUnread(t: Thread): boolean {
  let newest = -Infinity
  for (const m of t.messages) if (m.from === 'them' && m.ts > newest) newest = m.ts
  return newest > t.readAt
}

/** A message the uncanny match sent as the user, still unseen. It should light the thread even though it says "You". */
export function hasFreshGhost(t: Thread): boolean {
  let newest = -Infinity
  for (const m of t.messages) if (m.ghost && m.ts > newest) newest = m.ts
  return newest > t.readAt
}

export function markRead(t: Thread, now: number): Thread {
  const newest = t.messages.reduce((n, m) => (m.from === 'them' && m.ts > n ? m.ts : n), 0)
  return { ...t, readAt: Math.max(now, newest) }
}

export type MatchRow = { id: MatchId; name: string; photo: string; preview: string; at: number; unread: boolean }

/** Newest activity first, ties by id ascending. Returns a new array. */
export function sortRows(rows: MatchRow[]): MatchRow[] {
  return [...rows].sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** Opening line for a Persona who starts the chat. Seeded by id and first name. */
export function openingFor(voice: PersonaVoice, persona: Persona, user: Profile): string | null {
  if (!voice.opensChat) return null
  const bank = voice.bank.greeting
  if (!bank.length) return null
  const seed = hash32(`${persona.id}|${firstName(user.name).toLowerCase()}`)
  const line = clampLine(fillTokens(bank[seed % bank.length], { persona, user }, voice, seed))
  return line || null
}
