import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { INITIAL_ARC, afterSend, selfAmount, type CloneState } from './arc'
import { SAMPLE_PROFILE } from '../data/sample'
import { analyse } from './redflags'
import {
  bringTo, cloneCardPrompt, ghostsWanted, leakedIds, mirrorPhoto, nextGhost, placeDeck, promptShifts, promptText, shownSelf,
  type DeckId,
} from './outside'
import type { PersonaId } from './types'

const NEVER = ['money_request', 'gift_cards', 'crypto_investment', 'off_platform', 'emergency', 'secrecy', 'overseas_story', 'no_video']
const IDS: PersonaId[] = ['sam', 'lena', 'arjun', 'maya', 'theo', 'rosa']

const safe = (line: string) => {
  expect(line.length).toBeGreaterThan(0)
  expect(line.length).toBeLessThanOrEqual(220)
  expect(line).not.toMatch(/[—–]/)
  expect(analyse(line).hits.filter((h) => NEVER.includes(h.id))).toEqual([])
}

const mark = (sent: number, deck: DeckId[]) => JSON.stringify({
  face: shownSelf(0, 0, sent),
  shifts: promptShifts(SAMPLE_PROFILE, sent).map((s) => s.text),
  ghosts: ghostsWanted(sent),
  leaks: leakedIds(deck, sent),
  mirror: mirrorPhoto(0, sent),
  you: sent >= 5,
  card: cloneCardPrompt(SAMPLE_PROFILE, sent),
})

describe('outside the thread', () => {
  it('starts quiet, then each exchange changes something you can see', () => {
    expect(cloneCardPrompt(SAMPLE_PROFILE, 0)).toBeNull()
    expect(promptShifts(SAMPLE_PROFILE, 1)).toEqual([])
    expect(ghostsWanted(2)).toBe(0)
    expect(mirrorPhoto(0, 3)).toBe(false)
    const deck: DeckId[] = ['sam', 'lena', 'maya', 'theo']
    let prev = mark(0, deck)
    for (let sent = 1; sent <= 12; sent++) {
      const next = mark(sent, deck)
      expect(next, `sent ${sent}`).not.toBe(prev)
      prev = next
    }
  })

  it('the first exchanges are the card, then your answer, then a message you did not send', () => {
    const card = cloneCardPrompt(SAMPLE_PROFILE, 1)
    expect(card?.q).toBe(SAMPLE_PROFILE.prompts[1].q)
    expect(card?.a).not.toBe(SAMPLE_PROFILE.prompts[0].a)
    const shift = promptShifts(SAMPLE_PROFILE, 2)
    expect(shift).toHaveLength(1)
    expect(shift[0].index).toBe(0)
    expect(shift[0].text.toLowerCase()).toContain('farmers market at 9')
    expect(promptText(SAMPLE_PROFILE, 0, { index: 1, text: 'Kept.' }, 1)).toBe('Kept.')
    expect(ghostsWanted(3)).toBe(1)
    expect(mirrorPhoto(2, 4)).toBe(true)
    expect(promptShifts(SAMPLE_PROFILE, 5).map((s) => s.index)).toEqual([0, 1])
  })

  it('the face gets closer with every exchange and never becomes a copy', () => {
    expect(shownSelf(0, 0, 0)).toBe(selfAmount(0, 0))
    let prev = shownSelf(0, 0, 0)
    for (let sent = 1; sent <= 12; sent++) {
      const face = shownSelf(0, 0, sent)
      expect(face).toBeGreaterThanOrEqual(prev)
      expect(face).toBeLessThanOrEqual(0.9)
      expect(face).toBeGreaterThan(selfAmount(0, 0))
      prev = face
    }
    expect(shownSelf(5, 0, 1)).toBeGreaterThanOrEqual(selfAmount(5, 0))
  })

  it('puts their card back where you are looking, and yours behind it', () => {
    const deck: DeckId[] = ['sam', 'lena', 'clone', 'maya', 'theo']
    const back = bringTo(deck, 4, 'maya')
    expect(back.deck[back.index]).toBe('maya')
    const early = placeDeck(deck, 3, 1)
    expect(early.deck[early.index]).toBe('clone')
    expect(early.deck).not.toContain('you')
    const later = placeDeck(early.deck, early.index, 5)
    expect(later.deck[later.index]).toBe('clone')
    expect(later.deck[later.deck.indexOf('clone') + 1]).toBe('you')
    const again = placeDeck(later.deck, later.index, 8)
    expect(again.deck.filter((id) => id === 'you')).toHaveLength(1)
  })

  it('a ghost goes to a real match, never someone you unmatched, and only when an exchange asks', () => {
    const quiet: CloneState = { ...INITIAL_ARC, sent: 2, level: 1 }
    expect(nextGhost(quiet, ['sam'], [], SAMPLE_PROFILE)).toBeNull()
    const ready: CloneState = { ...INITIAL_ARC, sent: 3, level: 1 }
    expect(nextGhost(ready, [], [], SAMPLE_PROFILE)).toBeNull()
    expect(nextGhost(ready, ['rosa', 'sam'], ['rosa'], SAMPLE_PROFILE)?.to).toBe('sam')
    const crossed: CloneState = { ...ready, ghosted: ['sam'], ghostLevels: [1] }
    expect(nextGhost(crossed, ['rosa', 'sam'], ['rosa'], SAMPLE_PROFILE)).toBeNull()
  })

  it('keeps every outside line free of a request', () => {
    const deck: DeckId[] = [...IDS]
    fc.assert(fc.property(fc.integer({ min: 0, max: 12 }), (sent) => {
      for (const s of promptShifts(SAMPLE_PROFILE, sent)) safe(s.text)
      const card = cloneCardPrompt(SAMPLE_PROFILE, sent)
      if (card) safe(card.a)
      const ghost = nextGhost({ ...INITIAL_ARC, sent: Math.max(sent, 3), level: 1 }, ['lena'], [], SAMPLE_PROFILE)
      if (sent >= 3 && ghost) safe(ghost.text)
      expect(leakedIds(deck, sent).every((id) => id !== 'clone' && id !== 'you')).toBe(true)
    }), { numRuns: 40 })
  })

  it('an unmatch can still cross someone once the level says so', () => {
    let s = INITIAL_ARC
    for (let i = 0; i < 8; i++) s = afterSend(s)
    s = { ...s, ghosted: ['sam'], ghostLevels: [1] }
    const plan = nextGhost(s, ['sam', 'lena'], [], SAMPLE_PROFILE)
    expect(s.level).toBeGreaterThanOrEqual(4)
    expect(plan?.to).toBe('lena')
  })
})

describe('deck placement, properties', () => {
  const deckArb = fc.shuffledSubarray<DeckId>(['sam', 'lena', 'arjun', 'clone', 'maya', 'theo'], { minLength: 1 }).filter((d) => new Set(d).size === d.length)

  it('after the first exchange the clone is the card you are on', () => {
    fc.assert(fc.property(deckArb, fc.nat(6), (deck, i0) => {
      const index = Math.min(i0, deck.length)
      const out = placeDeck(deck, index, 1)
      expect(out.deck[out.index]).toBe('clone')
      expect(out.deck.filter((id) => id === 'clone')).toHaveLength(1)
    }), { numRuns: 50 })
  })
})
