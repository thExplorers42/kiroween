import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { addMessage, hasFreshGhost, isUnread, lastActivity, markRead, openingFor, sortRows, THREAD_CAP } from './threads'
import type { MatchRow } from './threads'
import { VOICES } from '../data/voices'
import { PERSONAS, SAMPLE_PROFILE } from '../data/sample'
import type { MatchId, PersonaId, Thread, ThreadMsg } from './types'

const msgArb = (i: number) =>
  fc.record({ from: fc.constantFrom('me' as const, 'them' as const), ts: fc.integer({ min: 1, max: 1_000_000 }) })
    .map((m): ThreadMsg => ({ id: `m${i}`, text: 'hi', ...m }))
const threadArb = fc.record({
  matchedAt: fc.integer({ min: 0, max: 1000 }),
  readAt: fc.integer({ min: 0, max: 1_000_000 }),
  n: fc.integer({ min: 0, max: 130 }),
}).chain(({ matchedAt, readAt, n }) =>
  fc.tuple(...Array.from({ length: n }, (_, i) => msgArb(i))).map((messages): Thread => ({ matchId: 'sam', matchedAt, readAt, messages })))

const ids: MatchId[] = ['sam', 'lena', 'arjun', 'maya', 'theo', 'rosa', 'clone']
const rowArb = fc.record({
  id: fc.constantFrom(...ids), at: fc.integer({ min: 0, max: 20 }),
}).map(({ id, at }): MatchRow => ({ id, name: id, photo: '', preview: '', at, unread: false }))

const empty: Thread = { matchId: 'sam', matchedAt: 50, messages: [], readAt: 0 }
const m = (from: 'me' | 'them', ts: number): ThreadMsg => ({ id: `${from}${ts}`, from, text: 'x', ts })

describe('thread helpers', () => {
  it('lastActivity falls back to matchedAt', () => {
    expect(lastActivity(empty)).toBe(50)
    expect(lastActivity(addMessage(empty, m('me', 90)))).toBe(90)
  })
  it('an empty thread is not unread; a them message after readAt is', () => {
    expect(isUnread(empty)).toBe(false)
    expect(isUnread(addMessage(empty, m('them', 60)))).toBe(true)
    expect(isUnread(addMessage(empty, m('me', 60)))).toBe(false)
  })
  it('a ghost from you is fresh until the thread is opened', () => {
    const ghost = addMessage(empty, { id: 'g', from: 'me', text: 'Hey', ts: 80, ghost: true })
    expect(hasFreshGhost(ghost)).toBe(true)
    expect(isUnread(ghost)).toBe(false)
    expect(hasFreshGhost(markRead(ghost, 90))).toBe(false)
  })
  it('does not mutate its input', () => {
    const t = addMessage(empty, m('me', 1))
    expect(empty.messages).toHaveLength(0)
    expect(t.messages).toHaveLength(1)
  })
  it('caps at 100 and drops the oldest first', () => {
    let t = empty
    for (let i = 0; i < 105; i++) t = addMessage(t, m('me', i + 1))
    expect(t.messages).toHaveLength(THREAD_CAP)
    expect(t.messages[0].ts).toBe(6)
  })
})

describe('openingFor', () => {
  it('is null for non-openers and a non-empty line for openers', () => {
    for (const p of PERSONAS) {
      const v = VOICES[p.id as PersonaId]
      const out = openingFor(v, p, SAMPLE_PROFILE)
      if (v.opensChat) expect(out && out.length).toBeGreaterThan(0)
      else expect(out).toBeNull()
    }
  })
})

describe('properties', () => {
  it('P11 addMessage caps at 100 and keeps the newest', () => {
    fc.assert(fc.property(threadArb, msgArb(999), (t, extra) => {
      const out = addMessage(t, extra)
      expect(out.messages.length).toBeLessThanOrEqual(THREAD_CAP)
      expect(out.messages[out.messages.length - 1]).toEqual(extra)
    }), { numRuns: 100 })
  })
  it('P11 sortRows orders by at desc then id asc, as a permutation', () => {
    fc.assert(fc.property(fc.array(rowArb, { maxLength: 20 }), (rows) => {
      const copy = [...rows]
      const out = sortRows(rows)
      expect(rows).toEqual(copy)
      expect(out).toHaveLength(rows.length)
      for (let i = 1; i < out.length; i++) {
        const a = out[i - 1], b = out[i]
        expect(a.at > b.at || (a.at === b.at && a.id <= b.id)).toBe(true)
      }
      const key = (r: MatchRow) => `${r.id}|${r.at}`
      expect(out.map(key).sort()).toEqual(rows.map(key).sort())
    }), { numRuns: 100 })
  })
  it('P12 markRead clears unread, and a later them message sets it again', () => {
    fc.assert(fc.property(threadArb, (t) => {
      const now = 2_000_000
      const read = markRead(t, now)
      expect(isUnread(read)).toBe(false)
      expect(isUnread(addMessage(read, m('them', now + 1)))).toBe(true)
      expect(isUnread(addMessage(read, m('me', now + 1)))).toBe(false)
    }), { numRuns: 100 })
  })
  it('P13 openingFor is deterministic and non-null exactly when opensChat', () => {
    fc.assert(fc.property(fc.constantFrom(...PERSONAS), fc.stringMatching(/^[A-Za-z]{1,10}$/), (p, name) => {
      const v = VOICES[p.id as PersonaId]
      const user = { ...SAMPLE_PROFILE, name }
      const a = openingFor(v, p, user)
      expect(a).toEqual(openingFor(v, p, user))
      expect(a !== null).toBe(v.opensChat)
      if (a) expect(a.length).toBeLessThanOrEqual(220)
    }), { numRuns: 100 })
  })
})
