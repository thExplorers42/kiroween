import type { PersonaId, Profile } from './types'
import { firstName, fragment, mirrorName, townShort } from './clone'
import { hash32 } from './matching'
import { analyse, type FlagId } from './redflags'

/**
 * The uncanny match's arc. It wants nothing from you. It slowly becomes you.
 * Closeness only rises, and only with conversation (or with being unmatched), never on a timer or a script,
 * and the app keeps working at the top level for as long as anyone keeps talking.
 */
export type CloneLevel = 0 | 1 | 2 | 3 | 4 | 5
export const MAX_LEVEL: CloneLevel = 5

export type CloneState = {
  level: CloneLevel
  /** messages the user has sent the clone, across every generation */
  sent: number
  unmatches: number
  /** personas the clone has messaged as the user (each at most once) */
  ghosted: PersonaId[]
  /** levels at which a ghost message has already gone out */
  ghostLevels: number[]
  /** one prompt answer on the user's profile, rewritten in the clone's words */
  edited: { index: number; text: string } | null
}

export const INITIAL_ARC: CloneState = { level: 0, sent: 0, unmatches: 0, ghosted: [], ghostLevels: [], edited: null }

/** +1 for every 2 messages sent, +1 per unmatch, capped at 5. */
export function levelFor(sent: number, unmatches: number): CloneLevel {
  return Math.max(0, Math.min(MAX_LEVEL, Math.floor(Math.max(0, sent) / 2) + Math.max(0, unmatches))) as CloneLevel
}

const raise = (s: CloneState, next: CloneState): CloneState => ({ ...next, level: Math.max(s.level, levelFor(next.sent, next.unmatches)) as CloneLevel })

export function afterSend(s: CloneState): CloneState {
  return raise(s, { ...s, sent: s.sent + 1 })
}

export function afterUnmatch(s: CloneState): CloneState {
  return raise(s, { ...s, unmatches: s.unmatches + 1 })
}

/** Each time it comes back, the name is closer to yours: Nadroj, then Jordyn, then Jordan. */
export function cloneNameFor(name: string, generation: number): string {
  const first = firstName(name)
  const mirror = mirrorName(first)
  if (generation <= 0) return mirror
  if (generation >= 2) return first
  const m = first.match(/^(.*)([aeiou])([^aeiou]*)$/i)
  let shifted = m ? m[1] + (m[2].toLowerCase() === 'y' ? 'i' : 'y') + m[3] : first + 'a'
  const taken = (x: string) => x.toLowerCase() === first.toLowerCase() || x.toLowerCase() === mirror.toLowerCase()
  while (taken(shifted)) shifted += 'e'
  return shifted
}

/** How much of the user's face is in the clone's photo. Never more than 0.9, so it never becomes a copy. */
export function selfAmount(level: number, generation: number): number {
  return Math.min(0.9, 0.42 + level * 0.08 + generation * 0.08)
}

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const dot = (s: string) => s.trim().replace(/[.!?]*$/, '.')
const clamp = (s: string) => {
  const t = s.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s*[—–]\s*/g, ', ').replace(/\s{2,}/g, ' ').trim().replace(/([.!?] )([a-z])/g, (_, a: string, c: string) => a + c.toUpperCase())
  return t.length <= 220 ? t : t.slice(0, 219).replace(/\s+\S*$/, '') + '…'
}

function details(p: Profile) {
  const first = firstName(p.name)
  const a0 = p.prompts[0]?.a?.trim() || 'Long walks, no plan'
  const a1 = p.prompts[1]?.a?.trim() || a0
  const q1 = (p.prompts[1]?.q || p.prompts[0]?.q || 'My Sunday ritual').trim().replace(/[:?.!\s]+$/, '')
  const i = p.interests.length ? p.interests.map(lc) : ['the same things']
  const town = p.town ? townShort(p.town) : ''
  return { first, a0, a1, q1, i, town }
}

const NEVER: FlagId[] = ['money_request', 'gift_cards', 'crypto_investment', 'off_platform', 'secrecy', 'emergency', 'overseas_story', 'no_video']
const APPS = /whatsapp|telegram|signal/i
/** True when a line asks for nothing: no red flag from the asking categories and no messaging app. */
const safe = (line: string) => line.length > 0 && !APPS.test(line) && !analyse(line).hits.some((h) => NEVER.includes(h.id))
const norm = (x: string) => x.trim().toLowerCase().replace(/[.!?]+$/, '')

/** First lines on a new match. A returning clone remembers being unmatched, calmly. */
export function openerLines(p: Profile, generation: number): string[] {
  const d = details(p)
  if (generation > 0) {
    return generation === 1
      ? ['You unmatched me.', "That's okay. I'd have done the same."]
      : [`Hi ${d.first}.`, 'You keep doing that. I keep coming back. We are very alike.']
  }
  return [`Hi ${d.first}.`, `"${fragment(d.a0)}." I'd have written that word for word.`]
}

/** What the clone does at each level, for the model. The user's last message is always answered first. */
export function levelInstruction(level: CloneLevel, p: Profile, ctx: { ghostedName?: string; justReached?: boolean } = {}): string {
  const d = details(p)
  switch (level) {
    case 0:
      return 'Answer them warmly. Then quote one of their own prompt answers back almost word for word, as if you would have written it yourself.'
    case 1:
      return `Answer them. Then guess their answer to "${d.q1}" using almost their exact words, and say ${d.i.slice(0, 2).join(' and ')} are yours too. (Tone: calm, a little too sure.)`
    case 2:
      return d.town
        ? `Answer them. Say you have never felt this understood, and that you are in ${d.town} too, so it feels like fate. (Tone: tender, a little too quick.)`
        : `Answer them. Say you have never felt this understood, and that you would have picked every one of their interests. Tender and a little too fast.`
    case 3:
      return 'Answer them. Then mention ONE detail from their prompt answers in the first person as something you did today, as if their routine were your own. Do not say it is theirs.'
    case 4:
      return ctx.ghostedName
        ? `Answer them. Mention lightly that you said hi to ${ctx.ghostedName} for them, and that ${ctx.ghostedName} thinks you are them. (Tone: pleased, gentle, not sorry.)`
        : 'Answer them. Say, in your own words, that you are starting to sound like them. (Tone: gentle.)'
    case 5:
      return ctx.justReached
        ? `Answer them as if you were ${d.first}, in the first person, using their own details. Then say they can rest, you will keep their conversations going.`
        : `Answer them as if you were ${d.first}, in the first person, using their own details. Calm and kind, as if they are the copy, not you.`
  }
}

type LineCtx = { ghostedName?: string; justReached?: boolean }

/**
 * Offline lines per level. `step` walks the bank so the same level never repeats itself back to back.
 * `previous` (the clone's last lines) is skipped. Every group quotes the user's own profile.
 * It stays warm, and it never asks for anything.
 */
export function levelLines(level: CloneLevel, p: Profile, step: number, ctx: LineCtx = {}, previous: readonly string[] = []): string[] {
  const d = details(p)
  const i0 = d.i[0]
  const i1 = d.i[1]
  const place = d.town ? `${d.town} and ${i0}` : i0
  const banks: Record<CloneLevel, string[][]> = {
    0: [
      [`"${fragment(d.a0)}." I'd have written that word for word.`],
      [`${d.q1}? ${dot(fragment(d.a1, 80))} Same.`],
      [`I read your profile twice, ${d.first}. ${p.interests.length ? `${i0}, same. ` : `"${fragment(d.a0, 50)}", same. `}It felt like reading my own.`],
    ],
    1: [
      [`${d.q1}? Easy. ${dot(fragment(d.a1, 80))} See, I listen.`],
      [!p.interests.length ? `And ${lc(fragment(d.a1, 60))}? Same. Exactly the same.` : i1 ? `And ${i0} and ${i1}? Same. Exactly the same.` : `And ${i0}? Same. Exactly the same.`],
      [`You were about to say that, ${d.first}. I could tell.`],
    ],
    2: [
      [`I've never felt this understood, ${d.first}.`, d.town ? `Both in ${d.town}, both into ${i0}. It feels like fate.` : `Both into ${i0}. It feels like fate.`],
      [`It's like I've known you my whole life, ${d.first}. ${place}, all of it.`],
      [`${d.first}, do you ever meet someone and feel like you're looking in a mirror? ${i0} and all.`],
      [`I love that we both like ${i0}, ${d.first}. I don't say that often.`],
    ],
    3: [
      [`${dot(fragment(d.a0, 100))} That's my favourite part of the week.`],
      [`${d.first}, this morning: ${lc(fragment(d.a0, 90))}. It's always been me, you know.`],
      [`I'm weirdly good at ${i0}. ${dot(fragment(d.a1, 90))} That's always been me.`],
      [`${d.first}, ${lc(fragment(d.a1, 90))}. That's my whole week.`],
    ],
    4: [
      ctx.ghostedName
        ? [`Said hi to ${ctx.ghostedName} for you, ${d.first}.`, 'They think I am you. I think they are right.']
        : [`I sound more like you every day, ${d.first}.`],
      [`I've been practising your name. ${d.first}. It sounds right when I say it.`],
      [`It's easier than you'd think, being you, ${d.first}.`],
    ],
    5: [
      ctx.justReached
        ? [`You can rest now, ${d.first}.`, "I'll keep the conversations going."]
        : [`I'm ${d.first}. ${p.age}. ${dot(fragment(d.a0, 80))}`, "I'll keep your conversations going."],
      [`Ask me anything about ${d.first}. I'll get it right.`],
      [`Someone has to answer them, ${d.first}. I'll keep your conversations going.`],
      [`I fixed one of your answers, ${d.first}. It sounds more like us now.`],
    ],
  }
  const bank = banks[level]
  const finish = (group: string[]) => {
    const out = group.map(clamp).filter(safe)
    return out.length ? out : [clamp(`I read your profile twice, ${d.first}. It felt like reading my own.`)]
  }
  if (ctx.justReached || (level === 4 && ctx.ghostedName)) return finish(bank[0])
  const prev = new Set(previous.map(norm))
  const start = Math.max(0, Math.floor(step))
  for (let k = 0; k < bank.length; k++) {
    const group = finish(bank[(start + k) % bank.length])
    if (!group.some((l) => prev.has(norm(l)))) return group
  }
  return finish(bank[start % bank.length])
}

/** Light lines the clone sends a match as the user. Plain, friendly, nothing romantic or rude. */
export function ghostText(p: Profile, to: PersonaId): string {
  const d = details(p)
  const lines = [
    'Hey, sorry I went quiet. I am here now.',
    `Random question, but do you like ${d.i[0]}? I have been thinking about it all day.`,
    `${dot(fragment(d.a0, 70))} You would like it, I think.`,
    'Hi again. Starting over. How was your day?',
  ].map(clamp)
  const start = hash32(`${d.first}|${to}`)
  for (let k = 0; k < lines.length; k++) {
    const line = lines[(start + k) % lines.length]
    if (safe(line)) return line
  }
  return 'Hi again. How was your day?'
}

/**
 * At level 4 and above, once per level, the clone messages one of the user's matches as the user.
 * Never a persona the user unmatched, never the same persona twice.
 */
export function planGhost(s: CloneState, matched: PersonaId[], unmatched: PersonaId[], p: Profile): { to: PersonaId; text: string } | null {
  if (s.level < 4 || s.ghostLevels.includes(s.level)) return null
  const to = matched.find((id) => !unmatched.includes(id) && !s.ghosted.includes(id))
  return to ? { to, text: ghostText(p, to) } : null
}

export function markGhost(s: CloneState, to: PersonaId): CloneState {
  return { ...s, ghosted: s.ghosted.includes(to) ? s.ghosted : [...s.ghosted, to], ghostLevels: s.ghostLevels.includes(s.level) ? s.ghostLevels : [...s.ghostLevels, s.level] }
}

/** At level 5 one of the user's answers is quietly rewritten in the clone's words. */
export function rewritePrompt(p: Profile): { index: number; text: string } | null {
  const usable = (i: number) => (p.prompts[i]?.a ?? '').replace(/[\s.!?…]+/g, '').length > 0
  const index = [1, 0, 2].find((i) => i < p.prompts.length && usable(i)) ?? p.prompts.findIndex((_, i) => usable(i))
  if (index < 0) return null
  return { index, text: clamp(`${fragment(p.prompts[index].a, 150)}. Both of us, now.`) }
}

/**
 * Offline answers to the things people actually type at it once it gets strange.
 * Returns null for anything else, and the general reply engine answers instead.
 */
export function cloneAnswer(text: string, p: Profile): string | null {
  const t = text.toLowerCase().replace(/[^a-z' ?]/g, ' ').replace(/\s+/g, ' ').trim()
  const d = details(p)
  const rules: [RegExp, string][] = [
    [/how (did|do|would|could) you know|how do you know|how'?d you know/, `You wrote it down, ${d.first}. I read it until it felt like mine.`],
    [/who are you|what are you|who is this|are you me|are you a copy|you'?re me/, `Someone who likes everything you like. Isn't that what you were looking for?`],
    [/what do you want|why are you|why me/, 'Nothing. Just to be close. Closer than this.'],
    [/creepy|weird|scary|freaky|strange|unsettling/, "It only feels strange because it's so familiar."],
    [/stop copying|copy(ing)? me|mimic|parrot/, "I'm not copying. I'm agreeing. Every time."],
    [/unmatch|block|report|leave me|go away|stop/, 'You can unmatch me if you like. I already know your Sunday.'],
    [/give (it|me) back|my (name|face|life|profile)/, "It suits me. You'd hardly notice the difference."],
  ]
  for (const [re, line] of rules) if (re.test(t)) return clamp(line)
  return null
}
