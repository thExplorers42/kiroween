import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { cloneLinesFor, finishFallback } from './beats'
import { levelInstruction, levelLines, type CloneLevel } from './arc'
import { analyse } from './redflags'
import { SAMPLE_PROFILE } from '../data/sample'

// Words that tripped the Azure jailbreak filter, or that frame the character as a real con.
const BANNED: [string, RegExp][] = [
  ['con', /\bcon\b/i],
  ['scam', /scam/i],
  ['playbook', /playbook/i],
  ['stage:', /stage:/i],
  ['never said', /never said/i],
]
const ASKS = ['money_request', 'gift_cards', 'crypto_investment', 'off_platform', 'emergency', 'secrecy']
const LEVELS: CloneLevel[] = [0, 1, 2, 3, 4, 5]

describe('banned-word matcher', () => {
  it('does not flag ordinary words that contain "con"', () => {
    expect(BANNED[0][1].test('a conversation about their coffee')).toBe(false)
  })
  it('flags the standalone word', () => {
    expect(BANNED[0][1].test('a con engineered from the profile')).toBe(true)
  })
})

describe('clone level instructions', () => {
  for (const l of LEVELS) {
    it(`level ${l} avoids content-filter trigger words`, () => {
      for (const ctx of [{}, { ghostedName: 'Rosa' }, { justReached: true }]) {
        const text = levelInstruction(l, SAMPLE_PROFILE, ctx)
        for (const [word, re] of BANNED) expect(re.test(text), `level ${l} contains "${word}"`).toBe(false)
      }
    })
  }
  it('keeps scripts/smoke-chat.mjs in sync with the level 2 to 5 instructions', () => {
    const script = readFileSync(new URL('../../scripts/smoke-chat.mjs', import.meta.url), 'utf8')
    for (const l of [2, 3, 5] as CloneLevel[]) expect(script.includes(JSON.stringify(levelInstruction(l, SAMPLE_PROFILE))), `smoke script is missing level ${l}`).toBe(true)
    expect(script.includes(JSON.stringify(levelInstruction(4, SAMPLE_PROFILE, { ghostedName: 'Rosa' })))).toBe(true)
  })
})

describe('the uncanny match never asks for anything', () => {
  it('no scripted line, opener or finisher hits an ask red flag', () => {
    fc.assert(fc.property(fc.string({ minLength: 0, maxLength: 40 }), (partial) => {
      for (const line of [...cloneLinesFor(SAMPLE_PROFILE), finishFallback(partial, SAMPLE_PROFILE)]) {
        expect(line.length).toBeGreaterThan(0)
        expect(line.length).toBeLessThanOrEqual(220)
        expect(analyse(line).hits.filter((h) => ASKS.includes(h.id))).toEqual([])
      }
    }), { numRuns: 50 })
  })
  it('every level has offline lines for any step', () => {
    fc.assert(fc.property(fc.constantFrom(...LEVELS), fc.nat(1000), (l, step) => levelLines(l, SAMPLE_PROFILE, step).length >= 1))
  })
})
