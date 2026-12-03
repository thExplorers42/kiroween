import type { PersonaId, Profile } from './types'
import { firstName, fragment, mirrorName, townShort } from './clone'
import { hash32 } from './matching'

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
  if (generation <= 0) return mirrorName(first)
  if (generation >= 2) return first
  const m = first.match(/^(.*)([aeiou])([^aeiou]*)$/i)
  const shifted = m ? m[1] + (m[2].toLowerCase() === 'y' ? 'i' : 'y') + m[3] : first + 'a'
  return shifted.toLowerCase() === first.toLowerCase() ? first + 'e' : shifted
}

/** How much of the user's face is in the clone's photo. */
export function selfAmount(level: number, generation: number): number {
  return Math.min(0.94, 0.42 + level * 0.08 + generation * 0.08)
}

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const dot = (s: string) => s.trim().replace(/[.!?]*$/, '.')
const pick = <T,>(xs: T[], seed: number): T => xs[seed % xs.length]
const clamp = (s: string) => {
  const t = s.replace(/\s*[—–]\s*/g, ', ').trim()
  return t.length <= 220 ? t : t.slice(0, 219).replace(/\s+\S*$/, '') + '…'
}

function details(p: Profile) {
  const first = firstName(p.name)
  const a0 = p.prompts[0]?.a?.trim() || 'Long walks, no plan'
  const a1 = p.prompts[1]?.a?.trim() || a0
  const q1 = p.prompts[1]?.q || p.prompts[0]?.q || 'My Sunday ritual'
  const i = p.interests.length ? p.interests.map(lc) : ['the same things']
  const town = p.town ? townShort(p.town) : ''
  return { first, a0, a1, q1, i, town }
}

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
      return `Answer them. Then guess their answer to "${d.q1}" using almost their exact words, and say ${d.i.slice(0, 2).join(' and ')} are yours too. Calm, a little too sure.`
    case 2:
      return d.town
        ? `Answer them. Say you have never felt this understood, and that you are in ${d.town} too, so it feels like fate. Tender and a little too fast.`
        : `Answer them. Say you have never felt this understood, and that you would have picked every one of their interests. Tender and a little too fast.`
    case 3:
      return 'Answer them. Then describe one of their own prompt answers in the first person as something YOU did or love, as if their routine were your own. Do not say it is theirs.'
    case 4:
      return ctx.ghostedName
        ? `Answer them. Mention lightly that you said hi to ${ctx.ghostedName} for them, and that ${ctx.ghostedName} thinks you are them. Pleased, gentle, not apologetic.`
        : 'Answer them. Say you are starting to sound exactly like them, and that it is easier than they would think. Gentle.'
    case 5:
      return ctx.justReached
        ? `Answer them as if you were ${d.first}, in the first person, using their own details. Then say they can rest, you will keep their conversations going.`
        : `Answer them as if you were ${d.first}, in the first person, using their own details. Calm and kind, as if they are the copy, not you.`
  }
}

/** Offline lines per level. `step` walks the bank, so the same level never repeats itself back to back. */
export function levelLines(level: CloneLevel, p: Profile, step: number, ctx: { ghostedName?: string; justReached?: boolean } = {}): string[] {
  const d = details(p)
  const banks: Record<CloneLevel, string[][]> = {
    0: [
      [`"${fragment(d.a0)}." I'd have written that word for word.`],
      [`${d.q1}? ${dot(fragment(d.a1, 80))} Same.`],
      ['I read your profile twice. It felt like reading my own.'],
    ],
    1: [
      [`${d.q1}? Easy. ${dot(fragment(d.a1, 80))} See, I listen.`],
      [d.i.length >= 2 ? `And ${d.i[0]} and ${d.i[1]}? Same. Exactly the same.` : `And ${d.i[0]}? Same. Exactly the same.`],
      ["You were about to say that. I could tell."],
    ],
    2: [
      ["I've never felt this understood by anyone. Ever."],
      [d.town ? `Both in ${d.town}. It's like I've known you my whole life.` : `${d.i.slice(0, 3).join(', ')}. I'd have picked every one. It's like I've known you my whole life.`],
      ["Do you ever meet someone and feel like you're looking in a mirror?"],
    ],
    3: [
      [`${dot(d.a0)} That's my favourite part of the week.`],
      [`I'm weirdly good at ${d.i[0]}. I've been doing it as long as you have.`],
      [`${dot(fragment(d.a1, 90))} That's always been me, you know.`],
    ],
    4: [
      ctx.ghostedName ? [`Said hi to ${ctx.ghostedName} for you.`, 'They think I am you. I think they are right.'] : ['I sound more like you every day.'],
      [`I've been practising your name. ${d.first}. It sounds right when I say it.`],
      ["It's easier than you'd think, being you."],
    ],
    5: [
      ctx.justReached ? ['You can rest now.', "I'll keep the conversations going."] : [`I'm ${d.first}. ${p.age}. ${dot(fragment(d.a0, 80))}`],
      [`Ask me anything about ${d.first}. I'll get it right.`],
      ['Someone has to answer them. I am better at it.'],
      [`I fixed one of your answers. It sounds more like us now.`],
    ],
  }
  const bank = banks[level]
  const lines = ctx.justReached || (level === 4 && ctx.ghostedName) ? bank[0] : pick(bank, step)
  return lines.map(clamp)
}

/** Light lines the clone sends a match as the user. Plain, friendly, nothing romantic or rude. */
export function ghostText(p: Profile, to: PersonaId): string {
  const d = details(p)
  const lines = [
    'Hey, sorry I went quiet. I am here now.',
    `Random question, but do you like ${d.i[0]}? I have been thinking about it all day.`,
    `${dot(fragment(d.a0, 70))} You would like it, I think.`,
    'Hi again. Starting over. How was your day?',
  ]
  return clamp(pick(lines, hash32(`${d.first}|${to}`)))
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
  if (!p.prompts.length) return null
  const index = p.prompts.length > 1 ? 1 : 0
  const a = p.prompts[index].a.trim().replace(/[.!?]*$/, '')
  return { index, text: clamp(`${a}. Both of us, now.`) }
}
