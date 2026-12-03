import { describe, expect, it } from 'vitest'
import { VOICES } from './voices'
import { PERSONAS } from './sample'
import { INTENTS } from '../lib/types'
import type { PersonaVoice } from '../lib/types'

const all = Object.values(VOICES)
const lines = (v: PersonaVoice) => [...Object.values(v.bank).flat(), ...v.dateIdeas, ...v.questionBack, v.description]
const EMOJI = /\p{Extended_Pictographic}/u

describe('voices', () => {
  it('has a voice for every persona and the clone', () => {
    for (const p of PERSONAS) expect(VOICES[p.id as keyof typeof VOICES]).toBeDefined()
    expect(VOICES.clone.id).toBe('clone')
  })
  it('has at least 4 variants for every intent, and for question-back and date ideas', () => {
    for (const v of all) {
      for (const i of INTENTS) expect(v.bank[i].length, `${v.id}.${i}`).toBeGreaterThanOrEqual(4)
      expect(v.questionBack.length).toBeGreaterThanOrEqual(4)
      expect(v.dateIdeas.length).toBeGreaterThanOrEqual(4)
      expect(v.promptKeywords.length).toBeGreaterThan(0)
      expect(v.description.length).toBeLessThanOrEqual(300)
    }
  })
  it('has no em dash, URL or emoji', () => {
    for (const v of all) for (const l of lines(v)) {
      expect(l).not.toMatch(/[\u2014\u2013]/)
      expect(l).not.toMatch(/https?:|www\.|\.com/i)
      expect(l).not.toMatch(EMOJI)
    }
  })
  it('never names WhatsApp, Telegram or Signal', () => {
    for (const v of all) for (const l of lines(v)) expect(l).not.toMatch(/whatsapp|telegram|signal/i)
  })
  it('exactly three personas open the chat', () => {
    const openers = PERSONAS.filter((p) => VOICES[p.id as keyof typeof VOICES].opensChat).map((p) => p.id).sort()
    expect(openers).toEqual(['lena', 'maya', 'theo'])
  })
  it('keeps every date idea in a public place before 6 pm', () => {
    for (const v of all) for (const d of v.dateIdeas) {
      const m = d.match(/at (noon|(\d{1,2}) in the (morning|afternoon))$/)
      expect(m, d).not.toBeNull()
      if (m && m[3] === 'afternoon') expect(Number(m[2])).toBeLessThanOrEqual(5)
    }
  })
  it('uses only known tokens', () => {
    for (const v of all) for (const l of lines(v)) for (const t of l.match(/\{\w+\}/g) ?? [])
      expect(['{user}', '{town}', '{interest}', '{job}', '{prompt}', '{date}', '{age}', '{km}']).toContain(t)
  })
})
