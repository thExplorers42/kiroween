import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { classify, cloneAck, normalise, replyFor, clampLine, offlineReplies } from './replies'
import { VOICES } from '../data/voices'
import { PERSONAS, SAMPLE_PROFILE, INTEREST_CHOICES } from '../data/sample'
import { buildClone, personasFor } from './clone'
import { cloneLinesFor } from './beats'
import { analyse } from './redflags'
import { INTENTS } from './types'
import type { Intent, PersonaId, Profile } from './types'

const EMOJI = /\p{Extended_Pictographic}/u
const SAFE_ANSWERS = ['Long walks and bad puns.', 'Farmers market at 9, then a run.', 'My dog Biscuit, and a cast-iron pan.', 'Oat flat white, extra hot.', 'Board games with friends.']

const profileArb = fc.record({
  name: fc.stringMatching(/^[A-Za-z]{2,12}$/),
  age: fc.integer({ min: 18, max: 90 }),
  town: fc.constantFrom('Portland, OR', 'Leeds', 'Pune', ''),
  interests: fc.uniqueArray(fc.constantFrom(...INTEREST_CHOICES), { minLength: 0, maxLength: 6 }),
  answers: fc.array(fc.constantFrom(...SAFE_ANSWERS), { minLength: 0, maxLength: 3 }),
}).map(({ name, age, town, interests, answers }): Profile => ({
  ...SAMPLE_PROFILE, name, age, town, interests, isSample: false,
  prompts: answers.map((a, i) => ({ q: ['My Sunday ritual', 'The way to win me over', "I'm weirdly attached to"][i], a })),
}))

const EXAMPLES: Record<Intent, string> = {
  greeting: 'Hey there',
  how_are_you: 'How are you today?',
  what_do_you_do: 'What do you do for a living?',
  where_are_you: 'Where do you live?',
  age: 'How old are you?',
  interests: 'Any hobbies?',
  weekend: 'What are you doing this weekend?',
  food_drink: 'Favourite food?',
  about_prompt: 'Why the escalators and the bookstore and the tacos and the pottery and the dogs and the salt and the key?',
  date_suggestion: 'Want to grab a coffee sometime?',
  compliment: 'You are so cute',
  is_real: 'Are you a bot?',
  rude: 'You are stupid',
  question: 'Is it going to rain?',
  statement: 'I had a long day',
}

const personaIds = PERSONAS.map((p) => p.id as PersonaId)
const messageArb = fc.oneof(fc.string(), fc.constantFrom(...Object.values(EXAMPLES)))
const pairArb = fc.record({ p: profileArb, id: fc.constantFrom(...personaIds), msg: messageArb })
const inputFor = (p: Profile, id: PersonaId, message: string, previous?: string[]) => {
  const persona = personasFor(p, PERSONAS).find((x) => x.id === id)!
  return { voice: VOICES[id], persona, user: p, message, previous }
}

describe('normalise', () => {
  it('lowercases and strips surrounding punctuation', () => {
    expect(normalise('  "Hello,   World!!"  ')).toBe('hello, world')
    expect(normalise('...')).toBe('')
  })
})

describe('classify', () => {
  const v = VOICES.sam
  it('treats empty and whitespace as statement', () => {
    expect(classify('', v)).toBe('statement')
    expect(classify('   \n', v)).toBe('statement')
  })
  it('gives one example per intent (about_prompt uses a persona keyword)', () => {
    for (const i of INTENTS) {
      const msg = i === 'about_prompt' ? 'Tell me about the bookstore date?' : EXAMPLES[i]
      expect(classify(msg, v), i).toBe(i)
    }
  })
  it('follows the priority order', () => {
    expect(classify('Are you real, you idiot?', v)).toBe('rude')
    expect(classify('Are you a bot? Want to grab a coffee?', v)).toBe('is_real')
    expect(classify('You are so cute, want to grab a coffee?', v)).toBe('date_suggestion')
    expect(classify('how are you, what do you do?', v)).toBe('how_are_you')
  })
  it('about_prompt needs a question and a keyword', () => {
    expect(classify('I love books', v)).not.toBe('about_prompt')
    expect(classify('Do you like books?', v)).toBe('about_prompt')
  })
  it('treats "what do you actually do" as work, and "for fun" as not', () => {
    expect(classify('what do you actually do', v)).toBe('what_do_you_do')
    expect(classify('What do you actually do?', v)).toBe('what_do_you_do')
    expect(classify('what do you do for fun', v)).not.toBe('what_do_you_do')
  })
  it('ignores case and punctuation', () => {
    expect(classify('HOW ARE YOU!!!', v)).toBe('how_are_you')
  })
})

describe('replyFor examples', () => {
  const profile = SAMPLE_PROFILE
  it('answers a date with a public place and a daytime hour, and no other app', () => {
    for (const id of personaIds) {
      const out = replyFor(inputFor(profile, id, 'Want to grab a coffee sometime?')).join(' ')
      expect(out).toMatch(/ at (noon|\d{1,2} in the (morning|afternoon))/)
      expect(out).not.toMatch(/whatsapp|telegram|signal|text me/i)
    }
  })
  it('answers rude calmly with a boundary and no insult', () => {
    for (const id of personaIds) {
      const out = replyFor(inputFor(profile, id, 'You are stupid')).join(' ')
      expect(out).not.toMatch(/stupid|idiot|ugly/i)
      expect(replyFor(inputFor(profile, id, 'You are stupid'))).toHaveLength(1)
    }
  })
  it('answers is_real without describing the app, a model or a clone', () => {
    for (const id of personaIds) {
      expect(replyFor(inputFor(profile, id, 'Are you a bot?')).join(' ')).not.toMatch(/\b(app|model|profile|clone|script|ai)\b/i)
    }
  })
  it('names a shared interest for interests', () => {
    const out = replyFor(inputFor(profile, 'rosa', 'Any hobbies?')).join(' ').toLowerCase()
    expect(out).toMatch(/trail running|film photography|ramen|swimming|gardening|thrifting|board games|bouldering/)
  })
  it('asks a question back after a statement', () => {
    expect(replyFor(inputFor(profile, 'sam', 'I had a long day'))).toHaveLength(2)
  })
  it('fills tokens, so no braces remain', () => {
    for (const id of personaIds) for (const i of INTENTS) expect(replyFor(inputFor(profile, id, EXAMPLES[i])).join(' ')).not.toMatch(/[{}]/)
  })
  it('clampLine removes em dashes and cuts to 220', () => {
    expect(clampLine('a \u2014 b')).toBe('A , b')
    expect(clampLine('word '.repeat(100)).length).toBeLessThanOrEqual(220)
  })
})

describe('cloneAck examples', () => {
  it('returns one warm line that uses the profile', () => {
    const clone = buildClone(SAMPLE_PROFILE)
    const a = cloneAck({ voice: VOICES.clone, clone, user: SAMPLE_PROFILE, message: 'How are you?' })
    expect(a.length).toBeGreaterThan(0)
    expect(a).not.toMatch(/[{}]/)
  })
})

const RUNS = { numRuns: 100 }

describe('properties', () => {
  it('P5 replyFor is deterministic', () => {
    fc.assert(fc.property(pairArb, ({ p, id, msg }) => {
      expect(replyFor(inputFor(p, id, msg))).toEqual(replyFor(inputFor(p, id, msg)))
    }), RUNS)
  })
  it('P6 classify always returns one intent, and each example maps to its intent', () => {
    fc.assert(fc.property(fc.string(), fc.constantFrom(...personaIds), (s, id) => {
      expect(INTENTS).toContain(classify(s, VOICES[id]))
    }), RUNS)
    for (const id of personaIds) for (const i of INTENTS) if (i !== 'about_prompt') expect(classify(EXAMPLES[i], VOICES[id]), `${id}.${i}`).toBe(i)
  })
  it('P7 lines are valid: 1 or 2, non-empty, at most 220, no em dash or emoji', () => {
    fc.assert(fc.property(pairArb, ({ p, id, msg }) => {
      const out = replyFor(inputFor(p, id, msg))
      expect(out.length).toBeGreaterThanOrEqual(1)
      expect(out.length).toBeLessThanOrEqual(2)
      for (const l of out) {
        expect(l.trim().length).toBeGreaterThan(0)
        expect(l.length).toBeLessThanOrEqual(220)
        expect(l).not.toMatch(/[\u2014\u2013]/)
        expect(l).not.toMatch(EMOJI)
      }
    }), RUNS)
  })
  it('P8 never repeats a previous line', () => {
    fc.assert(fc.property(pairArb, fc.nat(3), ({ p, id, msg }, k) => {
      const first = replyFor(inputFor(p, id, msg))
      const prev = first.slice(0, Math.max(1, k % 3))
      const next = replyFor(inputFor(p, id, msg, prev))
      const seen = new Set(prev.map(normalise))
      for (const l of next) expect(seen.has(normalise(l))).toBe(false)
    }), RUNS)
  })
  it('P9 never echoes a Clone beat line', () => {
    fc.assert(fc.property(pairArb, ({ p, id, msg }) => {
      const beats = new Set(cloneLinesFor(p).map(normalise))
      for (const l of replyFor(inputFor(p, id, msg))) expect(beats.has(normalise(l))).toBe(false)
      const ack = cloneAck({ voice: VOICES.clone, clone: buildClone(p), user: p, message: msg })
      expect(beats.has(normalise(ack))).toBe(false)
    }), RUNS)
  })
  it('P10 no persona or clone line hits a scam red flag or names another app', () => {
    const banned = ['money_request', 'gift_cards', 'crypto_investment', 'off_platform', 'emergency', 'secrecy', 'overseas_story', 'no_video']
    fc.assert(fc.property(pairArb, ({ p, id, msg }) => {
      const ack = cloneAck({ voice: VOICES.clone, clone: buildClone(p), user: p, message: msg })
      for (const l of [...replyFor(inputFor(p, id, msg)), ack]) {
        expect(analyse(l).hits.filter((h) => banned.includes(h.id))).toEqual([])
        expect(l).not.toMatch(/whatsapp|telegram|signal/i)
      }
    }), RUNS)
  })
  it('P10 holds for every bank line, not only the ones picked', () => {
    const banned = ['money_request', 'gift_cards', 'crypto_investment', 'off_platform', 'emergency', 'secrecy', 'overseas_story', 'no_video']
    for (const id of personaIds) for (const i of INTENTS) {
      const out = replyFor(inputFor(SAMPLE_PROFILE, id, EXAMPLES[i]))
      for (const l of out) expect(analyse(l).hits.filter((h) => banned.includes(h.id))).toEqual([])
    }
  })
})

describe('offlineReplies', () => {
  const echo = (m: string) => [`re: ${m}`, 'and you?']
  it('answers two queued questions one by one', () => {
    expect(offlineReplies(['What do you do?', 'Any plans this weekend?'], 'x', echo, [])).toEqual(['re: What do you do?', 're: Any plans this weekend?'])
  })
  it('keeps one reply for a single message', () => {
    expect(offlineReplies(['hi there'], 'hi there', echo, [])).toEqual(['re: hi there', 'and you?'])
  })
  it('answers only the last two of three questions', () => {
    expect(offlineReplies(['a?', 'b?', 'c?'], 'a? b? c?', echo, [])).toEqual(['re: b?', 're: c?'])
  })
})
