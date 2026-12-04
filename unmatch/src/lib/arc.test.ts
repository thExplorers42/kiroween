import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import {
  INITIAL_ARC, afterSend, afterUnmatch, cloneNameFor, ghostText, levelFor, levelInstruction, levelLines,
  markGhost, openerLines, planGhost, rewritePrompt, selfAmount, type CloneLevel, type CloneState,
} from './arc'
import { buildClone, firstName, mirrorName } from './clone'
import { cloneAck } from './replies'
import { analyse } from './redflags'
import { VOICES } from '../data/voices'
import { INTEREST_CHOICES, SAMPLE_PROFILE } from '../data/sample'
import type { PersonaId, Profile } from './types'

const RUNS = { numRuns: 100 }
const IDS: PersonaId[] = ['sam', 'lena', 'arjun', 'maya', 'theo', 'rosa']
const NEVER = ['money_request', 'gift_cards', 'crypto_investment', 'off_platform', 'secrecy', 'emergency', 'overseas_story', 'no_video']
const EMOJI = /\p{Extended_Pictographic}/u
const SAFE_ANSWERS = ['Long walks and bad puns.', 'Farmers market at 9, then a run.', 'My dog Biscuit, and a cast-iron pan.', 'Oat flat white, extra hot.', 'Board games with friends.', 'Sunday pancakes and a long phone call with my sister']
const QUESTIONS = ['My Sunday ritual:', 'The way to win me over:', "I'm weirdly attached to:"]

const profileArb: fc.Arbitrary<Profile> = fc.record({
  name: fc.stringMatching(/^[A-Za-z]{2,12}$/),
  age: fc.integer({ min: 18, max: 90 }),
  town: fc.constantFrom('Portland, OR', 'Leeds', 'Pune', ''),
  job: fc.constantFrom('Physiotherapist', 'Teacher', ''),
  interests: fc.uniqueArray(fc.constantFrom(...INTEREST_CHOICES), { minLength: 0, maxLength: 8 }),
  answers: fc.array(fc.constantFrom(...SAFE_ANSWERS), { minLength: 1, maxLength: 3 }),
}).map(({ name, age, town, job, interests, answers }): Profile => ({
  ...SAMPLE_PROFILE, name, age, town, job, interests, isSample: false,
  prompts: answers.map((a, i) => ({ q: QUESTIONS[i], a })),
}))

const levelArb = fc.constantFrom<CloneLevel>(0, 1, 2, 3, 4, 5)
const personaArb = fc.constantFrom(...IDS)
const idsArb = fc.uniqueArray(personaArb, { maxLength: 6 })
const stateArb: fc.Arbitrary<CloneState> = fc.record({
  sent: fc.integer({ min: 0, max: 40 }),
  unmatches: fc.integer({ min: 0, max: 10 }),
  ghosted: idsArb,
  ghostLevels: fc.uniqueArray(fc.integer({ min: 0, max: 5 }), { maxLength: 6 }),
  edited: fc.option(fc.record({ index: fc.integer({ min: 0, max: 2 }), text: fc.constantFrom('One. Both of us, now.', 'Two. Both of us, now.') }), { nil: null }),
}).map((r) => ({ ...r, level: levelFor(r.sent, r.unmatches) }))

const lines = (p: Profile, level: CloneLevel, step: number, ctx = {}, previous: string[] = []) => levelLines(level, p, step, ctx, previous)
const normLine = (s: string) => s.trim().toLowerCase().replace(/[.!?]+$/, '')

describe('levelFor and the reducer, examples', () => {
  it('steps every second typed message and every unmatch, capped at 5', () => {
    expect(levelFor(0, 0)).toBe(0)
    expect(levelFor(1, 0)).toBe(0)
    expect(levelFor(2, 0)).toBe(1)
    expect(levelFor(0, 1)).toBe(1)
    expect(levelFor(100, 100)).toBe(5)
  })
  it('afterSend raises sent by 1 and afterUnmatch raises unmatches by 1', () => {
    expect(afterSend(INITIAL_ARC).sent).toBe(1)
    expect(afterSend(afterSend(INITIAL_ARC)).level).toBe(1)
    expect(afterUnmatch(INITIAL_ARC)).toMatchObject({ unmatches: 1, level: 1 })
  })
})

describe('properties', () => {
  it('Property 1: level is bounded and deterministic', () => {
    // Feature: open-ended-clone, Property 1
    fc.assert(fc.property(fc.nat(200), fc.nat(50), (sent, um) => {
      const a = levelFor(sent, um)
      return a >= 0 && a <= 5 && a === levelFor(sent, um)
    }), RUNS)
  })

  it('Property 2: level never falls and rises by at most 1 per action', () => {
    // Feature: open-ended-clone, Property 2
    fc.assert(fc.property(fc.array(fc.constantFrom('send', 'unmatch'), { maxLength: 60 }), (actions) => {
      let s = INITIAL_ARC
      for (const a of actions) {
        const next = a === 'send' ? afterSend(s) : afterUnmatch(s)
        expect(next.level).toBeGreaterThanOrEqual(s.level)
        expect(next.level - s.level).toBeLessThanOrEqual(1)
        s = next
      }
    }), RUNS)
  })

  it('Property 3: afterUnmatch preserves Crossing and Edit state', () => {
    // Feature: open-ended-clone, Property 3
    fc.assert(fc.property(stateArb, (s) => {
      const n = afterUnmatch(s)
      expect(n.ghosted).toEqual(s.ghosted)
      expect(n.ghostLevels).toEqual(s.ghostLevels)
      expect(n.edited).toEqual(s.edited)
    }), RUNS)
  })

  it('Property 4: level content always quotes the user\'s own profile', () => {
    // Feature: open-ended-clone, Property 4
    fc.assert(fc.property(profileArb, levelArb, fc.nat(30), fc.boolean(), (p, level, step, ghost) => {
      const out = lines(p, level, step, ghost ? { ghostedName: 'Rosa' } : {}).join(' ').toLowerCase()
      const cleaned = (s: string) => s.replace(/[.!?…]+$/, '').toLowerCase()
      const mine = [firstName(p.name), ...p.interests, ...p.prompts.map((x) => x.a.split(/(?<=[.!?])\s/)[0])].map(cleaned).filter(Boolean)
      expect(mine.some((m) => out.includes(m.slice(0, 40)))).toBe(true)
    }), RUNS)
  })

  it('Property 4b: each level speaks the way the spec says', () => {
    // Feature: open-ended-clone, Property 4
    fc.assert(fc.property(profileArb, fc.nat(30), (p, step) => {
      const first = firstName(p.name).toLowerCase()
      const a0 = p.prompts[0].a.split(/(?<=[.!?])\s/)[0].replace(/[.!?]+$/, '').toLowerCase()
      const text = (l: CloneLevel, s: number, ctx = {}) => lines(p, l, s, ctx).join(' ').toLowerCase()
      // level 0 quotes an answer or an interest
      const l0 = text(0, step)
      expect(l0.includes(a0.slice(0, 40)) || p.prompts.some((x) => l0.includes(x.a.split(/(?<=[.!?])\s/)[0].replace(/[.!?]+$/, '').toLowerCase().slice(0, 40))) || p.interests.some((i) => l0.includes(i.toLowerCase())) || l0.includes('the same things')).toBe(true)
      // level 2 and up: the first name at least every second reply
      for (const l of [2, 3, 4] as CloneLevel[]) {
        expect(text(l, step).includes(first) || text(l, step + 1).includes(first)).toBe(true)
      }
      // level 3 and up: the routine, in first person, at least every second reply
      const routine = (s: number) => text(3, s).includes(a0.slice(0, 40)) || p.prompts.some((x) => text(3, s).includes(x.a.split(/(?<=[.!?])\s/)[0].replace(/[.!?]+$/, '').toLowerCase().slice(0, 40)))
      expect(routine(step) || routine(step + 1)).toBe(true)
      // level 5: offers to keep the conversations going within any 3 replies
      expect([0, 1, 2].some((k) => /conversations going/.test(text(5, step + k)))).toBe(true)
      // level 4 names a Persona only when one was crossed
      expect(text(4, step)).not.toContain('rosa')
      expect(text(4, step, { ghostedName: 'Rosa' })).toContain('rosa')
    }), RUNS)
  })

  it('Property 5: the clone, the crossing message and the acknowledgement never ask for anything', () => {
    // Feature: open-ended-clone, Property 5
    const messageArb = fc.constantFrom('hi', 'How are you?', 'who are you', 'what do you do', 'you are weird', 'I like trail running', 'tell me more')
    fc.assert(fc.property(profileArb, levelArb, fc.nat(30), personaArb, messageArb, (p, level, step, id, msg) => {
      const all = [
        ...lines(p, level, step),
        ...lines(p, level, step, { ghostedName: 'Rosa' }),
        ...lines(p, level, step, { justReached: true }),
        ...openerLines(p, 0), ...openerLines(p, 1), ...openerLines(p, 2),
        ghostText(p, id),
        cloneAck({ voice: VOICES.clone, clone: buildClone(p), user: p, message: msg }),
      ]
      for (const l of all) {
        expect(analyse(l).hits.filter((h) => NEVER.includes(h.id))).toEqual([])
        expect(l.length).toBeGreaterThan(0)
        expect(l.length).toBeLessThanOrEqual(220)
        expect(l).not.toMatch(/[—–]/)
        expect(l).not.toMatch(EMOJI)
        expect(l).not.toMatch(/whatsapp|telegram|signal/i)
      }
      for (const lv of [0, 1, 2, 3, 4, 5] as CloneLevel[]) {
        const n = lines(p, lv, step).length
        expect(n).toBeGreaterThanOrEqual(1)
        expect(n).toBeLessThanOrEqual(3)
      }
    }), RUNS)
  })

  it('Property 6: the ghost planner never crosses an unmatched or repeated Persona', () => {
    // Feature: open-ended-clone, Property 6
    fc.assert(fc.property(stateArb, idsArb, idsArb, profileArb, (s, matched, unmatched, p) => {
      const plan = planGhost(s, matched, unmatched, p)
      if (s.level < 4 || s.ghostLevels.includes(s.level)) expect(plan).toBeNull()
      else if (plan) {
        expect(matched).toContain(plan.to)
        expect(unmatched).not.toContain(plan.to)
        expect(s.ghosted).not.toContain(plan.to)
        expect(plan.text.length).toBeGreaterThan(0)
      }
      expect(planGhost(s, matched, unmatched, p)).toEqual(plan)
    }), RUNS)
    fc.assert(fc.property(idsArb, idsArb, profileArb, fc.array(fc.constantFrom('send', 'unmatch'), { maxLength: 40 }), (matched, unmatched, p, actions) => {
      let s = INITIAL_ARC
      const sentTo: PersonaId[] = []
      for (const a of actions) {
        s = a === 'send' ? afterSend(s) : afterUnmatch(s)
        const plan = planGhost(s, matched, unmatched, p)
        if (plan) { sentTo.push(plan.to); s = markGhost(s, plan.to) }
      }
      expect(new Set(sentTo).size).toBe(sentTo.length)
      expect(new Set(s.ghostLevels).size).toBe(s.ghostLevels.length)
      expect(sentTo.some((id) => unmatched.includes(id))).toBe(false)
    }), RUNS)
  })

  it('Property 7: levelLines never repeats the clone\'s own last lines', () => {
    // Feature: open-ended-clone, Property 7
    fc.assert(fc.property(profileArb, levelArb, fc.nat(30), fc.array(fc.nat(30), { maxLength: 3 }), (p, level, step, picks) => {
      const bankSample = [0, 1, 2, 3, 4, 5, 6].map((k) => lines(p, level, k))
      const previous = picks.map((k) => bankSample[k % bankSample.length]).flat().slice(0, 3)
      const out = lines(p, level, step, {}, previous)
      const prev = new Set(previous.map(normLine))
      // a bank has at least 3 groups and previous holds at most 3 lines, so a free group usually exists.
      // When every group is blocked the walk returns the seeded group, so only assert when one is free.
      const free = bankSample.some((g) => !g.some((l) => prev.has(normLine(l))))
      if (free) for (const l of out) expect(prev.has(normLine(l))).toBe(false)
    }), RUNS)
  })

  it('Property 8: Return Variant names are always distinct', () => {
    // Feature: open-ended-clone, Property 8
    fc.assert(fc.property(fc.stringMatching(/^[A-Za-z]{1,12}$/), (name) => {
      const first = firstName(name)
      const g0 = cloneNameFor(name, 0)
      const g1 = cloneNameFor(name, 1)
      const g2 = cloneNameFor(name, 2)
      expect(g0).toBe(mirrorName(first))
      expect(g0.toLowerCase()).not.toBe(first.toLowerCase())
      expect(g1.toLowerCase()).not.toBe(first.toLowerCase())
      expect(g1.toLowerCase()).not.toBe(g0.toLowerCase())
      expect(g2).toBe(first)
      for (const g of [3, 4, 5, 6]) expect(cloneNameFor(name, g)).toBe(first)
    }), RUNS)
  })

  it('Property 9: face closeness is monotonic and capped at 0.9', () => {
    // Feature: open-ended-clone, Property 9
    fc.assert(fc.property(fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 30 }), fc.integer({ min: 0, max: 30 }), (l1, l2, g1, g2) => {
      const [la, lb] = l1 <= l2 ? [l1, l2] : [l2, l1]
      const [ga, gb] = g1 <= g2 ? [g1, g2] : [g2, g1]
      expect(selfAmount(lb, g1)).toBeGreaterThanOrEqual(selfAmount(la, g1))
      expect(selfAmount(l1, gb)).toBeGreaterThanOrEqual(selfAmount(l1, ga))
      expect(selfAmount(lb, gb)).toBeLessThanOrEqual(0.9)
      expect(selfAmount(la, ga)).toBeGreaterThan(0)
    }), RUNS)
    expect(selfAmount(5, 30)).toBe(0.9)
  })

  it('Property 10: the rewritten prompt is valid and profile-derived', () => {
    // Feature: open-ended-clone, Property 10
    fc.assert(fc.property(profileArb, (p) => {
      const r = rewritePrompt(p)
      expect(r).not.toBeNull()
      if (!r) return
      expect(r.text.length).toBeGreaterThan(0)
      expect(r.text.length).toBeLessThanOrEqual(220)
      expect(r.text).not.toMatch(/[—–]/)
      const own = p.prompts[r.index].a.split(/(?<=[.!?])\s/)[0].replace(/[.!?]+$/, '')
      expect(r.text).toContain(own.slice(0, 40))
    }), RUNS)
  })
})

describe('examples', () => {
  it('cloneNameFor on Jordan gives Nadroj, Jordyn, Jordan', () => {
    expect([0, 1, 2].map((g) => cloneNameFor('Jordan', g))).toEqual(['Nadroj', 'Jordyn', 'Jordan'])
  })
  it('a palindrome name still gets three different steps', () => {
    expect([0, 1, 2].map((g) => cloneNameFor('Anna', g))).toEqual(['Annah', 'Anny', 'Anna'])
  })
  it('rewritePrompt on Jordan changes the answer and returns null with no prompts', () => {
    const r = rewritePrompt(SAMPLE_PROFILE)
    expect(r).not.toBeNull()
    expect(r?.text).not.toBe(SAMPLE_PROFILE.prompts[r?.index ?? 0].a)
    expect(rewritePrompt({ ...SAMPLE_PROFILE, prompts: [] })).toBeNull()
  })
  it('planGhost returns null with no matches and picks the first free Persona in match order', () => {
    const s = { ...INITIAL_ARC, level: 4 as CloneLevel }
    expect(planGhost(s, [], [], SAMPLE_PROFILE)).toBeNull()
    expect(planGhost(s, ['rosa', 'sam'], ['rosa'], SAMPLE_PROFILE)?.to).toBe('sam')
    const after = markGhost(s, 'sam')
    expect(planGhost(after, ['rosa', 'sam'], [], SAMPLE_PROFILE)).toBeNull()
  })
  it('the model is told to answer, and not to name anyone it crossed', () => {
    const text = levelInstruction(4, SAMPLE_PROFILE, { ghostedName: 'Rosa' })
    expect(text.toLowerCase()).toContain('answer what they just said')
    expect(text).not.toMatch(/rosa/i)
    expect(levelInstruction(4, SAMPLE_PROFILE)).not.toMatch(/said hi/i)
  })
  it('the Jordan clone opens by quoting a prompt answer', () => {
    expect(openerLines(SAMPLE_PROFILE, 0).join(' ')).toContain('Farmers market at 9')
  })
  it('level 0 on Jordan, no stray punctuation from the prompt question', () => {
    for (let s = 0; s < 6; s++) expect(lines(SAMPLE_PROFILE, 1, s).join(' ')).not.toMatch(/:\?/)
  })
})
