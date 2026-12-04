import type { Profile } from './types'
import { firstName, townShort } from './clone'
import { hash32 } from './matching'
import { clampLine, classify, normalise } from './replies'

/**
 * What the match says, and what the chat offers to tap.
 * Both follow the line that was just written. Nothing here explains the trick,
 * and a suggestion that has already been shown does not come back.
 */

const LOUD =
  /\b(word for word|i(?:'|’)d have written|i would have written|both of us|always been me|i(?:'|’)m you|i am you|copying|you can rest|conversations going|reading my own|looking in a mirror|being you|sound(?:s|ing)? more like you|they think i am|i already know|give it back|stop copying)\b/i

const META =
  /\b(how (?:did|do|would|could) you know|who are you|what are you|are you (?:me|a copy|real)|you(?:'|’)re me|stop copying|give (?:it|me) back)\b/

const CANNED = new Set([
  'how did you know that',
  'who are you',
  'stop copying me',
  'word for word',
  'lucky guess',
  'have we met',
  'are you following me',
  'that sounds like me',
  'you are not me',
  'what do you want',
  'who am i, then',
  'who am i then',
  'give it back',
  'who else are you talking to',
  'ha, great minds',
  'ha great minds',
])

const STOP = new Set([
  'the', 'a', 'an', 'i', 'you', 'your', 'me', 'my', 'we', 'our', 'to', 'and', 'of', 'in', 'on', 'for', 'it', 'is', 'was',
  'that', 'this', 'with', 'just', 'too', 'do', 'did', 'have', 'has', 'had', 'so', 'but', 'if', 'or', 'be', 'am', 'are',
  'im', 'its', 'like', 'same', 'really', 'very', 'about', 'what', 'whats', 'who', 'how', 'when', 'where', 'why', 'hey',
  'hello', 'hi', 'yeah', 'yes', 'no', 'not', 'from', 'at', 'by', 'as', 'ok', 'okay', 'been', 'sounds', 'good', 'right',
  'kind', 'also', 'much', 'into', 'them', 'they', 'their', 'then', 'than', 'there', 'here', 'just', 'some', 'any',
])

const FALLBACK = ['How was your day?', 'What are you up to?', 'Tell me something small']

/** A line that says the game out loud. */
export function announces(line: string): boolean {
  return LOUD.test(line)
}

export function contentWords(message: string): string[] {
  return normalise(message)
    .split(/[^\p{L}\p{N}']+/u)
    .filter((w) => w.length > 2 && !STOP.has(w))
}

function cap(s: string): string {
  const t = s.trim()
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t
}

/** What they actually wrote, kept whole when it is already short. */
export function focus(message: string): string {
  const raw = message.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/g, '')
  const words = contentWords(raw)
  if (!words.length) return ''
  if (raw.length <= 72) return raw
  return words.slice(0, 4).join(' ')
}

function salient(text: string): string[] {
  let words = contentWords(text)
  // "Hi Jordan" is a hello, not a topic.
  if (/^(hi+|hey+|hello+|hiya)\b/i.test(text.trim()) && text.trim().split(/\s+/).length <= 3) words = []
  const out: string[] = []
  if (words.length >= 2) out.push(words.slice(0, 2).join(' '))
  if (words[0]) out.push(words[0])
  if (words.length >= 3) out.push(words.slice(1, 3).join(' '))
  return [...new Set(out)].slice(0, 3)
}

function fromPhrase(phrase: string): string[] {
  const nice = cap(phrase)
  const out = [`${nice}.`, `Same, ${phrase}`]
  if (phrase.split(' ').length <= 3) out.push(`More about ${phrase}?`)
  return out
}

/**
 * Two or three taps that answer the last exchange.
 * `used` is everything already sent or already offered. Those lines do not return.
 */
export function suggestReplies(lastThem: string, lastMe: string, used: readonly string[] = []): string[] {
  const usedN = new Set(used.map((u) => normalise(u)))
  const out: string[] = []
  const push = (s: string) => {
    const n = normalise(s)
    if (!n || s.length > 52) return
    if (usedN.has(n) || out.some((x) => normalise(x) === n)) return
    if (CANNED.has(n) || announces(s)) return
    out.push(s)
  }
  for (const phrase of [...salient(lastMe), ...salient(lastThem)]) {
    for (const s of fromPhrase(phrase)) push(s)
    if (out.length >= 3) break
  }
  if (!out.length) for (const s of FALLBACK) push(s)
  return out.slice(0, 3)
}

function options(message: string, profile: Profile): string[] {
  const n = normalise(message)
  const intent = classify(message, { promptKeywords: [] })
  const said = focus(message)
  const first = firstName(profile.name)
  const job = profile.job?.trim()
  const town = townShort(profile.town || '')
  const out: string[] = []
  const add = (s: string) => {
    const line = clampLine(s)
    if (line && !announces(line)) out.push(line)
  }
  if (META.test(n)) {
    add('Lucky guess.')
    add(`How's your night going, ${first}?`)
    return out
  }
  if (intent === 'greeting' || (!said && intent === 'statement')) {
    add(`Hi ${first}. How's your night?`)
    add('Hey. What are you doing tonight?')
    add('Hi. Glad you wrote.')
    return out
  }
  if (intent === 'how_are_you') {
    add('Pretty good. How is yours?')
    add('Quiet, which I like. You?')
    return out
  }
  if (intent === 'what_do_you_do' && job) {
    add(`${job}. The days are long. What are you up to?`)
    add(`${job}. I like the work.`)
    return out
  }
  if (intent === 'where_are_you' && town) {
    add(`${town}. Been here a while.`)
    add(`Around ${town}.`)
    return out
  }
  if (intent === 'age') {
    add(`${profile.age}. You?`)
    return out
  }
  if (intent === 'rude') {
    add("Alright. I'll leave it.")
    add('Okay. We can stop.')
    return out
  }
  if (intent === 'date_suggestion') {
    add(said ? `${cap(said)}. Daytime works for me.` : 'Daytime works. A coffee is easy.')
    add('A coffee in the afternoon is easy.')
    return out
  }
  if (said) {
    add(`${cap(said)}.`)
    add(`${cap(said)}. I get that.`)
    add(`${cap(said)}. Yeah.`)
    return out
  }
  add("Yeah. I'm listening.")
  add('Say that again?')
  return out
}

/** One reply to what they just typed. It does not repeat a line already in the thread. */
export function answerFor(message: string, profile: Profile, previous: readonly string[] = []): string {
  const prev = new Set(previous.map((l) => normalise(l)))
  const opts = options(message, profile)
  const seed = hash32(`${normalise(message)}|${previous.length}`)
  for (let i = 0; i < opts.length; i++) {
    const line = opts[(seed + i) % opts.length]
    if (line && !prev.has(normalise(line))) return line
  }
  const said = focus(message)
  const extra = said ? `${cap(said)}. Still here.` : 'Still here.'
  return clampLine(extra)
}

/** Enough back and forth to end the night. The words do not matter, only that he wrote them. */
export const NIGHT_AFTER = 4

export function nightReady(userMessages: number): boolean {
  return userMessages >= NIGHT_AFTER
}

/** The one sentence on the last screen. His own line, with nothing added. */
export function nightSentence(profile: Profile): string {
  const raw = profile.prompts.map((x) => x.a.trim()).find((s) => s.length > 0) ?? ''
  const one = raw.split(/(?<=[.!?])\s/)[0]?.replace(/\s*[—–]\s*/g, ', ').trim() ?? ''
  if (!one) return 'Goodnight.'
  const sentence = /[.!?]$/.test(one) ? one : `${one.replace(/[.!?]+$/, '')}.`
  return sentence.length <= 160 ? sentence : `${sentence.slice(0, 159).replace(/\s+\S*$/, '')}…`
}
