import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { cloneSlot, deckOrder, decideMatches } from './matching'
import { PERSONAS, SAMPLE_PROFILE, INTEREST_CHOICES } from '../data/sample'
import type { Profile } from './types'

const profileArb = fc.record({
  name: fc.string({ minLength: 2, maxLength: 12 }),
  age: fc.integer({ min: 18, max: 99 }),
  interests: fc.uniqueArray(fc.constantFrom(...INTEREST_CHOICES), { minLength: 3, maxLength: 5 }),
  a: fc.string({ minLength: 6, maxLength: 40 }),
}).map(({ name, age, interests, a }): Profile => ({ ...SAMPLE_PROFILE, name, age, interests, prompts: [{ q: 'A perfect first date', a }], isSample: false }))

describe('decideMatches', () => {
  it('matches between 2 and 4 of the 6 personas', () => {
    fc.assert(fc.property(profileArb, (p) => {
      const n = decideMatches(p, PERSONAS).size
      return n >= 2 && n <= 4
    }))
  })
  it('is deterministic', () => {
    fc.assert(fc.property(profileArb, (p) => [...decideMatches(p, PERSONAS)].join() === [...decideMatches({ ...p }, PERSONAS)].join()))
  })
  it('the sample profile gets some matches but not all', () => {
    const n = decideMatches(SAMPLE_PROFILE, PERSONAS).size
    expect(n).toBeGreaterThanOrEqual(2)
    expect(n).toBeLessThan(PERSONAS.length)
  })
})

describe('deckOrder', () => {
  it('puts the clone among the others, not first', () => {
    fc.assert(fc.property(profileArb, (p) => {
      const at = cloneSlot(p, 6)
      const d = deckOrder(['a', 'b', 'c', 'd', 'e', 'f'], at)
      return d.length === 7 && d.indexOf('clone') === at && at >= 3 && at <= 5 && d.filter((x) => x !== 'clone').join('') === 'abcdef'
    }))
  })
})
