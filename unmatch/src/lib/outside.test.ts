import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { INITIAL_ARC, afterSend, selfAmount, type CloneState } from './arc'
import { SAMPLE_PROFILE } from '../data/sample'
import { analyse } from './redflags'
import {
  bringTo, cloneCardPrompt, ghostsWanted, leakedIds, mirrorPhoto, nextGhost, offerSelfCard, placeDeck, promptShifts, promptText, shownSelf,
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

describe('outside the thread', () => {
  it('leaves his profile and everyone else alone', () => {
    expect(cloneCardPrompt(SAMPLE_PROFILE, 0)).toBeNull()
    expect(cloneCardPrompt(SAMPLE_PROFILE, 8)).toBeNull()
    expect(promptShifts(SAMPLE_PROFILE, 8)).toEqual([])
    expect(promptText(SAMPLE_PROFILE, 8, null, 0)).toBe(SAMPLE_PROFILE.prompts[0].a)
    expect(promptText(SAMPLE_PROFILE, 0, { index: 1, text: 'Kept.' }, 1)).toBe('Kept.')
    expect(mirrorPhoto(5, 8)).toBe(false)
    expect(leakedIds(['sam', 'lena', 'maya'], 12)).toEqual([])
    expect(ghostsWanted(2)).toBe(0)
    const said = JSON.stringify(promptShifts(SAMPLE_PROFILE, 8)) + JSON.stringify(cloneCardPrompt(SAMPLE_PROFILE, 8))
    expect(said).not.toMatch(/would have written|both of us|always been me/i)
  })

  it('the face moves a little closer and never becomes a copy', () => {
    expect(shownSelf(0, 0, 0)).toBe(selfAmount(0, 0))
    const closer = shownSelf(0, 0, 1)
    expect(closer).toBeGreaterThan(selfAmount(0, 0))
    expect(closer - selfAmount(0, 0)).toBeLessThan(0.1)
    expect(shownSelf(0, 0, 12)).toBe(closer)
    expect(closer).toBeLessThanOrEqual(0.9)
    expect(shownSelf(5, 0, 1)).toBeGreaterThanOrEqual(selfAmount(5, 0))
    expect(shownSelf(5, 0, 1)).toBeLessThanOrEqual(0.9)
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

describe('his card', () => {
  it('is the card he is looking at, and it is only there once', () => {
    const deck: DeckId[] = ['sam', 'lena', 'maya']
    const out = offerSelfCard(deck, 1)
    expect(out.deck[out.index]).toBe('you')
    const again = offerSelfCard(out.deck, out.index)
    expect(again.deck.filter((id) => id === 'you')).toHaveLength(1)
    expect(again.deck[again.index]).toBe('you')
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
