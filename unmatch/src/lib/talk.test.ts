import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { SAMPLE_PROFILE } from '../data/sample'
import { normalise } from './replies'
import { announces, answerFor, focus, nightReady, nightSentence, suggestReplies } from './talk'

const CANNED = ['how did you know that', 'who are you', 'stop copying me']
const LOUD = /would have written|word for word|copying me|i am you|i'm you|conversations going|both of us, now/i

describe('suggestions follow the last line', () => {
  it('a hello is not turned into a question about his name', () => {
    const chips = suggestReplies('Hi Jordan.', '', [])
    expect(chips.join(' ').toLowerCase()).not.toContain('jordan')
    expect(chips.length).toBeGreaterThan(0)
  })

  it('uses what he just typed, and a different line gets different taps', () => {
    const ramen = suggestReplies('Sure.', 'I had ramen tonight', [])
    const climb = suggestReplies('Sure.', 'Been bouldering after work', [])
    expect(ramen.some((s) => s.toLowerCase().includes('ramen'))).toBe(true)
    expect(climb.some((s) => s.toLowerCase().includes('bouldering'))).toBe(true)
    expect(ramen.join('|')).not.toBe(climb.join('|'))
  })

  it('never offers the old three questions, and does not bring a used line back', () => {
    const messages = ['I had ramen tonight', 'Been bouldering', 'The river was cold', 'Board games after', 'Hey', 'What do you do']
    fc.assert(
      fc.property(fc.constantFrom(...messages), fc.constantFrom('Hi.', 'Yeah.', 'The market sounds nice', ''), (me, them) => {
        let used: string[] = []
        const seen = new Set<string>()
        for (let turn = 0; turn < 4; turn++) {
          const next = suggestReplies(them, me, used)
          for (const s of next) {
            const n = normalise(s)
            expect(CANNED).not.toContain(n)
            expect(announces(s)).toBe(false)
            expect(seen.has(n)).toBe(false)
            seen.add(n)
            used = [...used, s]
          }
        }
      }),
      { numRuns: 20 },
    )
  })

  it('an exhausted exchange offers nothing rather than starting the list again', () => {
    const first = suggestReplies('Hi.', 'Hey', [])
    const again = suggestReplies('Hi.', 'Hey', first)
    expect(again.every((s) => !first.includes(s))).toBe(true)
    const third = suggestReplies('Hi.', 'Hey', [...first, ...again])
    expect(third).toEqual([])
  })
})

describe('replies follow what was typed', () => {
  it('answers the message in front of it', () => {
    expect(answerFor('I had ramen tonight', SAMPLE_PROFILE).toLowerCase()).toContain('ramen')
    expect(answerFor('What do you do for work?', SAMPLE_PROFILE).toLowerCase()).toContain('physio')
    expect(answerFor('Where are you based?', SAMPLE_PROFILE).toLowerCase()).toContain('portland')
    expect(focus('I had ramen tonight')).toContain('ramen')
  })

  it('does not explain the trick, and does not repeat itself across a chat', () => {
    const asked = ['I had ramen tonight', 'Been bouldering', 'The river was cold', 'Board games after', 'who are you', 'how did you know that', 'stop copying me']
    const lines = asked.map((m) => answerFor(m, SAMPLE_PROFILE, []))
    expect(new Set(lines.slice(0, 4)).size).toBe(4)
    for (const line of lines) {
      expect(LOUD.test(line)).toBe(false)
      expect(announces(line)).toBe(false)
    }
    const again = answerFor('I had ramen tonight', SAMPLE_PROFILE, [lines[0]])
    expect(normalise(again)).not.toBe(normalise(lines[0]))
  })
})

describe('the night', () => {
  it('is ready after a few real messages, whatever they say', () => {
    expect(nightReady(0)).toBe(false)
    expect(nightReady(3)).toBe(false)
    expect(nightReady(4)).toBe(true)
    expect(nightReady(9)).toBe(true)
  })

  it('ends on a sentence he already wrote', () => {
    const line = nightSentence(SAMPLE_PROFILE)
    expect(line.toLowerCase()).toContain('farmers market at 9')
    expect(line).not.toMatch(LOUD)
    expect(nightSentence({ ...SAMPLE_PROFILE, prompts: [] })).toBe('Goodnight.')
  })
})
