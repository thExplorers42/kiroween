import { describe, expect, it } from 'vitest'
import { analyse, FLAGS, NORMAL_EXAMPLE, SCAM_EXAMPLE } from './redflags'
// @ts-expect-error plain ESM build without types
import * as mjs from '../../powers/romance-scam-check/lib/redflags.mjs'

const JUDGE =
  "lol my car broke down on the way, I'll pay you back for the coffee next time. Want to grab ramen Saturday at 7? Text me on WhatsApp if easier"

const ids = (t: string) => analyse(t).byFlag.map((x) => x.def.id)

describe('risk level', () => {
  it('does not rate the judge message High', () => {
    expect(analyse(JUDGE).level).not.toBe('high')
  })
  it.each([
    ['direct money ask', 'Please send me $500 today'],
    ['wire the funds', 'You need to wire the funds tonight'],
    ['direct gift card ask', 'Can you buy an Apple gift card for me?'],
    ['direct crypto platform ask', 'Open an account on this trading platform and deposit'],
  ])('rates a %s High', (_n, t) => {
    expect(analyse(t).level).toBe('high')
  })
  it('caps a lone "pay you back" at Elevated', () => {
    expect(analyse("I'll pay you back next week").level).not.toBe('high')
  })
  it('caps a lone "WhatsApp" at Elevated', () => {
    expect(analyse('Text me on WhatsApp').level).not.toBe('high')
    expect(analyse('Do you use WhatsApp?').level).not.toBe('high')
  })
  it('keeps a weak mention of gift cards or investment below High', () => {
    expect(analyse('I got a gift card for my birthday').level).not.toBe('high')
    expect(analyse('I work in investment banking').level).not.toBe('high')
  })
  it('rates two real categories with score >= 5 High', () => {
    expect(analyse('You are my destiny. I am in hospital and it is urgent.').score).toBe(4)
    expect(analyse('You are my destiny, I am in hospital, send a text on whatsapp').level).toBe('high')
    expect(analyse('You are my destiny, I am stuck at the airport, call me at 555 1234 on WhatsApp').level).toBe('high')
  })
  it('keeps Elevated for score 2 to 4 without a direct ask', () => {
    expect(analyse('You are my soulmate, my love').level).toBe('elevated')
  })
})

describe('love-bombing', () => {
  it.each([
    "Hey beautiful, I feel like I've known you forever",
    'I have known you for ever',
    'I have never met anyone like you.',
    'HEY GORGEOUS!',
    'Hey, beautiful',
    "I can't stop thinking about you",
    'I cant stop thinking of you',
  ])('flags %s', (t) => {
    const a = analyse(t)
    expect(ids(t)).toContain('love_bombing')
    expect(a.hits.some((h) => h.id === 'love_bombing' && h.text.length > 0)).toBe(true)
  })
})

describe('unchanged behaviour', () => {
  it('SCAM_EXAMPLE stays High with 9 of 10 categories, not mirroring', () => {
    const a = analyse(SCAM_EXAMPLE)
    expect(a.level).toBe('high')
    expect(ids(SCAM_EXAMPLE).sort()).toEqual(FLAGS.map((f) => f.id).filter((i) => i !== 'mirroring').sort())
  })
  it('NORMAL_EXAMPLE stays Low with no hits', () => {
    const a = analyse(NORMAL_EXAMPLE)
    expect(a.level).toBe('low')
    expect(a.hits).toEqual([])
  })
  it('empty and plain text is Low', () => {
    expect(analyse('').level).toBe('low')
    expect(analyse('See you at the market').hits).toEqual([])
  })
  it('scores distinct categories, not matches', () => {
    expect(analyse('soulmate destiny meant to be').score).toBe(2)
  })
  it('drops overlapping hits', () => {
    const { hits } = analyse(SCAM_EXAMPLE)
    for (let i = 1; i < hits.length; i++) expect(hits[i].start).toBeGreaterThanOrEqual(hits[i - 1].end)
  })
})

describe('.ts and .mjs engines agree', () => {
  const inputs = [
    JUDGE, SCAM_EXAMPLE, NORMAL_EXAMPLE, '', "Hey beautiful, I feel like I've known you forever",
    'Please send me $500 today', 'Can you buy an Apple gift card for me?',
    'Open an account on this trading platform', "I'll pay you back next week", 'Text me on WhatsApp',
  ]
  it.each(inputs.map((t) => [t.slice(0, 30), t]))('same result for %s', (_n, t) => {
    const a = analyse(t)
    const b = mjs.analyse(t)
    expect(b.level).toBe(a.level)
    expect(b.score).toBe(a.score)
    expect(b.hits).toEqual(a.hits)
  })
})
