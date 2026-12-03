import type { Intent, PersonaVoice, ReplyInput } from './types'
import type { Clone } from './clone'
import { firstName, fragment, townShort } from './clone'
import { hash32 } from './matching'
import { cloneLinesFor } from './beats'
import { analyse } from './redflags'
import type { FlagId } from './redflags'

/** Categories no Persona or Clone-acknowledgement line may hit (Req 12.7, 16.1). */
const BANNED: readonly FlagId[] = [
  'money_request', 'gift_cards', 'crypto_investment', 'off_platform', 'emergency', 'secrecy', 'overseas_story', 'no_video',
]
const BANNED_APPS = /whatsapp|telegram|signal/i
const EM_DASH = /[\u2014\u2013]/g
const MAX_LINE = 220

/** Lower-case, unify apostrophes, strip surrounding punctuation, collapse whitespace. */
export function normalise(message: string): string {
  return message
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[^\p{L}\p{N}]+$/u, '')
    .trim()
}

const RUDE = /\b(fuck\w*|shit\w*|stupid|idiot|ugly|bitch|asshole|dumb|shut up|go away|leave me alone|piss off|loser|creep|hate you|boring|useless|pathetic|stop (messaging|texting|talking|writing)( to)? me)\b/
const IS_REAL = /\b(are you (real|a bot|a robot|human|an ai|ai|fake|a person|a scammer|for real)|you (a )?(real|bot|robot|fake)|is this (real|a bot|fake)|real person|chatgpt|catfish)\b/
const DATE =
  /\b(go (out|on a date)|ask you out|first date|a date|(grab|get|have) (a )?(coffee|drink|drinks|lunch|dinner|brunch)|(dinner|lunch|brunch|coffee|drinks) (sometime|this|on|together|with me|tomorrow|tonight)|meet (up|for|me|you)|hang out|take you (out|to)|(are you|you) free (on|this|tomorrow|tonight|saturday|sunday)|let's (meet|go|do)|wanna meet|want to meet)\b/
const COMPLIMENT =
  /\b(you('re| are) (so |really |very )?(cute|pretty|beautiful|handsome|gorgeous|hot|funny|sweet|lovely|great|awesome|amazing|interesting|nice)|love your (smile|photos?|profile|pics?|style)|nice (smile|photos?|profile|pics?)|great (smile|profile)|cute (smile|dog)|i like your (profile|photos?|smile))\b/
const HOW_ARE_YOU = /\b(how are (you|u)|how('s| is) (it going|your (day|week|morning|evening)|life)|how you doing|how have you been|what's up|whats up|sup)\b/
const WHAT_DO = /\b(what do you (actually |really |even )?do(?! for fun| on | at | after | in your)|what kind of work|line of work|what are you working on|do you like your job|what('s| is) your (job|work|career|profession)|for a living|where do you work|your job|do you work|what you do)\b/
const WHERE = /\b(where (are|do) you (live|from|based|stay)|where you from|where are you|which (part of town|neighbou?rhood|area)|how far (are|away)|are you (near|close|nearby|local)|what neighbou?rhood)\b/
const AGE = /\b(how old|your age)\b/
const WEEKEND = /\b(weekends?|saturdays?|sundays?|friday night|free time|day off|days off|for fun|plans (for|this)|this week|evenings?)\b/
const FOOD =
  /\b(food|eat|eating|cook|cooking|restaurant|pizza|tacos?|sushi|ramen|coffee|tea|beer|wine|drinks?|dinner|lunch|breakfast|brunch|cuisine|meal|hungry|bake|baking|cocktails?)\b/
const INTERESTS =
  /\b(hobbies|hobby|interests?|into|favou?rite (thing|band|movie|film|show|book|music|sport|podcast)|music|movies?|films?|books?|travel|hiking|running|gym|sports?|pets?|dogs?|cats?|what do you like|like to do|passion)\b/
const GREETING = /^(hi+|hey+|hello+|hiya|yo|heya|howdy|hola|morning|evening|good (morning|evening|afternoon))\b/
const QUESTION_START = /^(who|what|where|when|why|how|do|does|are|is|can|will|would)\b/

function isQuestion(raw: string, n: string) {
  return /\?\s*$/.test(raw.trim()) || QUESTION_START.test(n)
}

export function classify(message: string, voice: Pick<PersonaVoice, 'promptKeywords'>): Intent {
  const n = normalise(message)
  if (!n) return 'statement'
  const q = isQuestion(message, n)
  if (RUDE.test(n)) return 'rude'
  if (IS_REAL.test(n)) return 'is_real'
  if (DATE.test(n)) return 'date_suggestion'
  if (COMPLIMENT.test(n)) return 'compliment'
  if (q) {
    const words = new Set(n.split(/[^\p{L}\p{N}']+/u))
    if (voice.promptKeywords.some((k) => (k.includes(' ') ? n.includes(k) : words.has(k)))) return 'about_prompt'
  }
  if (HOW_ARE_YOU.test(n)) return 'how_are_you'
  if (WHAT_DO.test(n)) return 'what_do_you_do'
  if (WHERE.test(n)) return 'where_are_you'
  if (AGE.test(n)) return 'age'
  if (WEEKEND.test(n)) return 'weekend'
  if (FOOD.test(n)) return 'food_drink'
  if (INTERESTS.test(n)) return 'interests'
  if (GREETING.test(n)) return 'greeting'
  if (q) return 'question'
  return 'statement'
}

type TokenInput = Pick<ReplyInput, 'persona' | 'user'>

/** Fill {user} {town} {interest} {job} {prompt} {date} {age} {km}. */
export function fillTokens(template: string, input: TokenInput, voice: PersonaVoice, seed: number): string {
  const { persona, user } = input
  const shared = persona.interests.find((i) => user.interests.some((u) => u.toLowerCase() === i.toLowerCase()))
  const interest = (shared ?? persona.interests[0] ?? 'a lot of things').toLowerCase()
  const prompts = persona.prompts.filter((p) => p.a.trim())
  const prompt = prompts.length ? fragment(prompts[(seed >>> 3) % prompts.length].a, 60) : 'what I wrote'
  const dates = voice.dateIdeas
  const date = dates.length ? dates[(seed >>> 5) % dates.length] : 'a coffee in the park at 2 in the afternoon'
  const map: Record<string, string> = {
    user: firstName(user.name),
    town: townShort(user.town) || 'town',
    interest,
    job: (persona.job || 'my job').toLowerCase(),
    prompt,
    date,
    age: String(persona.age),
    km: String(persona.km),
  }
  return template.replace(/\{(\w+)\}/g, (m, k: string) => map[k] ?? m)
}

/** Remove em dashes and cut to 220 characters on a word boundary. */
export function clampLine(s: string): string {
  const t = s.replace(EM_DASH, ',').replace(/\s+/g, ' ').trim().replace(/^([a-z])/, (c) => c.toUpperCase()).replace(/([.!?] )([a-z])/g, (_, a, c) => a + c.toUpperCase())
  if (t.length <= MAX_LINE) return t
  const cut = t.slice(0, MAX_LINE)
  const sp = cut.lastIndexOf(' ')
  return (sp > 40 ? cut.slice(0, sp) : cut).replace(/[\s,;:]+$/, '')
}

function safeLine(line: string): boolean {
  if (!line || BANNED_APPS.test(line)) return false
  return !analyse(line).hits.some((h) => BANNED.includes(h.id))
}

function beatTexts(user: ReplyInput['user']): Set<string> {
  const out = new Set<string>()
  for (const l of cloneLinesFor(user)) out.add(normalise(l))
  return out
}

/** Walk a bank from a seeded start and return the first acceptable filled line. */
function pick(
  bank: readonly string[],
  seed: number,
  fill: (t: string) => string,
  banned: ReadonlySet<string>,
): string | null {
  if (!bank.length) return null
  for (let i = 0; i < bank.length; i++) {
    const line = clampLine(fill(bank[(seed + i) % bank.length]))
    if (safeLine(line) && !banned.has(normalise(line))) return line
  }
  return null
}

const TWO_LINE: ReadonlySet<Intent> = new Set<Intent>(['statement', 'question', 'greeting', 'compliment'])

const LAST_RESORT = 'Tell me more.'

function build(input: ReplyInput, allowSecond: boolean): string[] {
  const { voice, message } = input
  const intent = classify(message, voice)
  const seed = hash32(`${input.persona.id}|${normalise(message)}`)
  const banned = new Set<string>([...(input.previous ?? []).map(normalise), ...beatTexts(input.user)])
  const fill = (t: string) => fillTokens(t, input, voice, seed)

  const first =
    pick(voice.bank[intent], seed, fill, banned) ??
    pick(voice.questionBack, seed, fill, banned) ??
    pick(voice.bank.statement, seed, fill, banned) ??
    LAST_RESORT
  const out = [first]
  if (allowSecond && TWO_LINE.has(intent)) {
    const taken = new Set([...banned, normalise(first)])
    const second = pick(voice.questionBack, hash32(`${seed}|q`), fill, taken)
    if (second) out.push(second)
  }
  return out
}

export function replyFor(input: ReplyInput): string[] {
  return build(input, true)
}

/** One warm line in the Clone's voice for a typed message. Uses only the user's own details. */
export function cloneAck(input: Omit<ReplyInput, 'persona'> & { clone: Clone }): string {
  const { clone, ...rest } = input
  return build({ ...rest, persona: clone }, false)[0]
}

/**
 * Offline replies when the user sent several messages before the match answered. Answers up to two
 * of the questions one by one, in order, so "What do you do? Any plans this weekend?" gets both
 * answered instead of one blended reply. A single message, or messages with at most one question,
 * fall back to one reply for the whole run.
 */
export function offlineReplies(
  pending: readonly string[],
  joined: string,
  reply: (message: string, previous: string[]) => string[],
  previous: readonly string[],
): string[] {
  const qs = pending.filter((m) => isQuestion(m, normalise(m)))
  if (pending.length < 2 || qs.length < 2) return reply(joined, [...previous])
  const out: string[] = []
  for (const q of qs.slice(-2)) {
    const line = reply(q, [...previous, ...out])[0]
    if (line && !out.includes(line)) out.push(line)
  }
  return out.length ? out : reply(joined, [...previous])
}
