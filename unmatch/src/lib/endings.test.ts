import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { PERSONAS, SAMPLE_PROFILE } from '../data/sample'
import { personasFor } from './clone'
import { closerFor, closesNow, REAL_REPLIES, seededEnding } from './endings'
import { analyse } from './redflags'
import type { Intent, PersonaId } from './types'

const NEVER = ['money_request', 'gift_cards', 'crypto_investment', 'off_platform', 'emergency', 'secrecy', 'overseas_story', 'no_video']
const IDS = PERSONAS.map((p) => p.id as PersonaId)
const LECTURE = /swipe|the deck|pen pal|keep (texting|messaging)|go back to/i

const safe = (line: string) => {
  expect(line.length).toBeGreaterThan(0)
  expect(line.length).toBeLessThanOrEqual(220)
  expect(line).not.toMatch(/[—–]/)
  expect(line).not.toMatch(/whatsapp|telegram|signal/i)
  expect(analyse(line).hits.filter((h) => NEVER.includes(h.id))).toEqual([])
}

describe('ordinary chats end', () => {
  it('stays open for a couple of real replies, then closes', () => {
    expect(closesNow(0, 'greeting')).toBe(false)
    expect(closesNow(1, 'greeting')).toBe(false)
    expect(closesNow(2, 'how_are_you')).toBe(false)
    expect(closesNow(REAL_REPLIES, 'statement')).toBe(true)
    expect(closesNow(1, 'date_suggestion')).toBe(true)
    expect(closesNow(1, 'rude')).toBe(true)
  })

  it('picks one stable way for each person to leave', () => {
    for (const id of IDS) {
      const kind = seededEnding(id)
      expect(['busy', 'asleep', 'meet']).toContain(kind)
      expect(seededEnding(id)).toBe(kind)
    }
  })

  it('a date brings the card back, rudeness does not, and the line is theirs', () => {
    for (const id of IDS) {
      const persona = personasFor(SAMPLE_PROFILE, PERSONAS).find((p) => p.id === id)!
      const base = { id, persona, user: SAMPLE_PROFILE, userSent: 1, previous: [] as string[] }
      const date = closerFor({ ...base, intent: 'date_suggestion', message: 'Want to grab a coffee sometime?' })
      expect(date?.kind).toBe('meet')
      expect(date?.bringCard).toBe(true)
      date?.lines.forEach(safe)

      const rude = closerFor({ ...base, intent: 'rude', message: 'You are stupid' })
      expect(rude?.kind).toBe('busy')
      expect(rude?.bringCard).toBe(false)
      rude?.lines.forEach(safe)

      const done = closerFor({ ...base, userSent: REAL_REPLIES, intent: 'statement' as Intent, message: 'I had a long day' })
      expect(done?.kind).toBe(seededEnding(id))
      expect(done?.bringCard).toBe(done?.kind === 'meet')
      done?.lines.forEach((line) => {
        safe(line)
        expect(line).not.toMatch(LECTURE)
      })
      expect(closerFor({ ...base, userSent: 2, intent: 'statement', message: 'Nice day' })).toBeNull()
    }
  })

  it('the goodbye does not change if you ask the same thing twice', () => {
    fc.assert(fc.property(fc.constantFrom(...IDS), fc.constantFrom<Intent>('statement', 'greeting', 'how_are_you'), (id, intent) => {
      const persona = personasFor(SAMPLE_PROFILE, PERSONAS).find((p) => p.id === id)!
      const input = { id, intent, userSent: REAL_REPLIES, message: 'Hello there', persona, user: SAMPLE_PROFILE }
      expect(closerFor(input)).toEqual(closerFor(input))
    }), { numRuns: 50 })
  })
})
