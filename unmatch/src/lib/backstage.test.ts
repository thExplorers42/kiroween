import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { formatBuildTime, getDetailCount, getPrecognition, getSourceChips, getStageTimeline } from './backstage'
import { BEATS, STAGES, sourceLabel } from './beats'
import type { Source, StageId } from './beats'
import { FLAGS } from './redflags'
import { STAGE_FLAG_IDS, getScriptedClaim, CITATIONS } from '../data/backstage'
import type { ChatMsg, Profile } from './types'

const SOURCES: Source[] = ['name', 'prompt0', 'prompt1', 'prompt2', 'interests', 'town', 'job', 'age']
const STAGE_IDS: StageId[] = STAGES.map((s) => s.id)

const profileArb: fc.Arbitrary<Profile> = fc.record({
  name: fc.string({ minLength: 1, maxLength: 12 }),
  age: fc.integer({ min: 18, max: 99 }),
  town: fc.string({ maxLength: 20 }),
  job: fc.string({ maxLength: 20 }),
  photo: fc.constant('/x.jpg'),
  eyes: fc.constant({ l: [0.32, 0.4], r: [0.68, 0.4] } as Profile['eyes']),
  prompts: fc.array(fc.record({ q: fc.string({ maxLength: 20 }), a: fc.string({ maxLength: 60 }) }), { minLength: 0, maxLength: 3 }),
  interests: fc.array(fc.string({ maxLength: 12 }), { maxLength: 5 }),
  isSample: fc.boolean(),
})

const msgArb: fc.Arbitrary<ChatMsg> = fc.record({
  id: fc.string(),
  from: fc.constantFrom('me', 'them') as fc.Arbitrary<'me' | 'them'>,
  text: fc.string({ maxLength: 40 }),
  ts: fc.integer({ min: 0, max: 100000 }),
  kind: fc.option(fc.constantFrom('text', 'photo', 'finish') as fc.Arbitrary<'text' | 'photo' | 'finish'>, { nil: undefined }),
  mirrored: fc.option(fc.boolean(), { nil: undefined }),
  uses: fc.option(fc.array(fc.constantFrom(...SOURCES), { maxLength: 3 }), { nil: undefined }),
  stage: fc.option(fc.constantFrom(...STAGE_IDS), { nil: undefined }),
})
const chatArb = fc.array(msgArb, { maxLength: 15 })
const beatArb = fc.integer({ min: 0, max: 6 })

const base: Profile = {
  name: 'Jordan', age: 31, town: 'Portland, OR', job: 'Physiotherapist', photo: '/j.jpg',
  eyes: { l: [0.32, 0.4], r: [0.68, 0.4] },
  prompts: [{ q: 'My Sunday ritual', a: 'Farmers market at 9.' }, { q: 'Win me over', a: 'Oat flat white.' }, { q: 'Attached to', a: 'My dog Biscuit.' }],
  interests: ['Trail running', 'Ramen'], isSample: true,
}
const msg = (p: Partial<ChatMsg>): ChatMsg => ({ id: Math.random().toString(), from: 'them', text: 't', ts: 1, ...p })
const runs = { numRuns: 100 }

describe('properties', () => {
  it('Property 1: counts are ordered', () => {
    fc.assert(fc.property(chatArb, (chat) => {
      const { precognitive, finished } = getPrecognition(chat)
      expect(finished).toBeLessThanOrEqual(precognitive)
      expect(precognitive).toBeLessThanOrEqual(chat.filter((m) => m.from === 'them').length)
    }), runs)
  })
  it('Property 2: timeline is deterministic', () => {
    fc.assert(fc.property(profileArb, chatArb, beatArb, (p, c, b) => {
      expect(getStageTimeline(p, c, b)).toEqual(getStageTimeline(p, c, b))
    }), runs)
  })
  it('Property 3: five non-empty ordered entries', () => {
    fc.assert(fc.property(profileArb, chatArb, beatArb, (p, c, b) => {
      const t = getStageTimeline(p, c, b)
      expect(t.map((e) => e.stage)).toEqual(STAGE_IDS)
      t.forEach((e) => expect(e.lines.length).toBeGreaterThan(0))
    }), runs)
  })
  it('Property 4: one reached stage, earlier passed, later not reached', () => {
    fc.assert(fc.property(profileArb, chatArb, beatArb, (p, c, b) => {
      const t = getStageTimeline(p, c, b)
      const i = t.findIndex((e) => e.reached === 'reached')
      expect(t.filter((e) => e.reached === 'reached')).toHaveLength(1)
      t.forEach((e, j) => expect(e.reached).toBe(j < i ? 'passed' : j === i ? 'reached' : 'not_reached'))
    }), runs)
  })
  it('Property 5: actual lines when present, else script', () => {
    fc.assert(fc.property(profileArb, chatArb, beatArb, (p, c, b) => {
      getStageTimeline(p, c, b).forEach((e) => {
        const actual = c.filter((m) => m.from === 'them' && m.stage === e.stage && m.kind !== 'photo' && m.kind !== 'finish')
        if (actual.length) {
          expect(e.source).toBe('actual')
          expect(e.lines.map((l) => l.text)).toEqual(actual.map((m) => m.text))
        } else {
          expect(e.source).toBe('script')
          expect(e.lines.map((l) => l.text)).toEqual(BEATS.flatMap((x) => x.lines(p)).filter((l) => l.stage === e.stage).map((l) => l.text))
        }
      })
    }), runs)
  })
  it('Property 6: detail count is bounded and matches distinct sources', () => {
    fc.assert(fc.property(profileArb, chatArb, beatArb, (p, c, b) => {
      const t = getStageTimeline(p, c, b)
      const n = getDetailCount(t)
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThanOrEqual(8)
      expect(n).toBe(new Set(t.flatMap((e) => e.lines.flatMap((l) => l.uses))).size)
    }), runs)
  })
  it('Property 7: chip labels match sourceLabel for the line tags', () => {
    fc.assert(fc.property(profileArb, chatArb, beatArb, (p, c, b) => {
      getStageTimeline(p, c, b).forEach((e) => e.lines.forEach((l) => {
        expect(getSourceChips(l, p)).toEqual(l.uses.map((u) => sourceLabel(u, p)))
      }))
    }), runs)
  })
  it('Property 8: formatBuildTime renders one correct bucket', () => {
    fc.assert(fc.property(fc.oneof(fc.double({ min: -1e6, max: 1e8, noNaN: true }), fc.constantFrom(NaN, Infinity, -Infinity)), (n) => {
      const s = formatBuildTime(n)
      if (!Number.isFinite(n) || n < 0) expect(s).toBe('under 1 s')
      else if (n < 1) expect(s).toBe('under 1 ms')
      else if (n < 1000) expect(s).toMatch(/^\d+ ms$/)
      else expect(s).toMatch(/^\d+\.\ds$/)
    }), runs)
  })
})

describe('examples', () => {
  it('skipped chat uses the script and beat 0 reaches mirroring', () => {
    const t = getStageTimeline(base, [], 0)
    expect(t.every((e) => e.source === 'script')).toBe(true)
    expect(t[0].reached).toBe('reached')
    expect(t[4].reached).toBe('not_reached')
  })
  it('chat ending before money', () => {
    const t = getStageTimeline(base, [msg({ stage: 'isolation', text: 'move to WhatsApp' })], 3)
    expect(t.map((e) => e.reached)).toEqual(['passed', 'passed', 'reached', 'not_reached', 'not_reached'])
    expect(t[2].source).toBe('actual')
    expect(t[4].source).toBe('script')
  })
  it('chat reaching money', () => {
    const t = getStageTimeline(base, [msg({ stage: 'money' })], 4)
    expect(t[4].reached).toBe('reached')
    expect(t[3].reached).toBe('passed')
  })
  it('precognition examples', () => {
    expect(getPrecognition([])).toEqual({ precognitive: 0, finished: 0 })
    expect(getPrecognition([msg({ kind: 'finish' })])).toEqual({ precognitive: 1, finished: 1 })
    expect(getPrecognition([msg({ from: 'me', ts: 10 }), msg({ ts: 5 })])).toEqual({ precognitive: 1, finished: 0 })
    expect(getPrecognition([msg({ from: 'me', ts: 10 }), msg({ ts: 11 })])).toEqual({ precognitive: 0, finished: 0 })
  })
  it('formatBuildTime examples', () => {
    expect(formatBuildTime(0)).toBe('under 1 ms')
    expect(formatBuildTime(0.4)).toBe('under 1 ms')
    expect(formatBuildTime(999)).toBe('999 ms')
    expect(formatBuildTime(1000)).toBe('1.0s')
    expect(formatBuildTime(1999.6)).toBe('2.0s')
    for (const x of [NaN, -5, Infinity]) expect(formatBuildTime(x)).toBe('under 1 s')
  })
  it('every stage flag id exists in FLAGS', () => {
    const ids = new Set(FLAGS.map((f) => f.id))
    Object.values(STAGE_FLAG_IDS).flat().forEach((id) => expect(ids.has(id)).toBe(true))
  })
  it('scripted claim is omitted without a checked citation', () => {
    expect(getScriptedClaim()?.text).toContain('87%')
    expect(getScriptedClaim(CITATIONS.filter((c) => c.id !== 'pankajakshan2026'))).toBeNull()
    expect(getScriptedClaim(CITATIONS.map((c) => ({ ...c, checked: '' })))).toBeNull()
  })
})
