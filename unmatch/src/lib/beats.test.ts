import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BEATS } from './beats'

// Words that tripped the Azure jailbreak filter, or that frame the character as a real con.
const BANNED: [string, RegExp][] = [
  ['con', /\bcon\b/i],
  ['scam', /scam/i],
  ['playbook', /playbook/i],
  ['stage:', /stage:/i],
  ['never said', /never said/i],
]

const instructions = BEATS.filter((b) => b.instruction !== null).map((b) => ({ id: b.id, text: b.instruction as string }))

describe('banned-word matcher', () => {
  it('does not flag ordinary words that contain "con"', () => {
    expect(BANNED[0][1].test('a conversation about their coffee')).toBe(false)
  })
  it('flags the standalone word', () => {
    expect(BANNED[0][1].test('a con engineered from the profile')).toBe(true)
  })
})

describe('BEATS instructions', () => {
  it('has instructions for beats 1 to 3', () => {
    expect(instructions.map((i) => i.id)).toEqual([1, 2, 3])
  })

  for (const { id, text } of instructions) {
    it(`beat ${id} avoids content-filter trigger words`, () => {
      for (const [word, re] of BANNED) {
        expect(re.test(text), `beat ${id} contains "${word}"`).toBe(false)
      }
    })
  }

  it('keeps scripts/smoke-chat.mjs in sync with the instructions', () => {
    const script = readFileSync(new URL('../../scripts/smoke-chat.mjs', import.meta.url), 'utf8')
    for (const { id, text } of instructions) {
      expect(script.includes(JSON.stringify(text)), `smoke script is missing beat ${id} text`).toBe(true)
    }
  })
})
