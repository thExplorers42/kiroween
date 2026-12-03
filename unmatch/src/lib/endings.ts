import type { Ending, Intent, Persona, PersonaId, Profile } from './types'
import { VOICES } from '../data/voices'
import { hash32 } from './matching'
import { clampLine, fillTokens, replyFor } from './replies'

/**
 * Ordinary matches are not pen pals. They answer in their own voice a couple of times,
 * then the conversation stops: they are busy, they are asleep, or they ask to meet
 * and their card comes back to the deck. A date or a rude message ends it sooner.
 * Nothing here explains the app. The person just leaves.
 */
export const REAL_REPLIES = 3

const KINDS: readonly Ending[] = ['busy', 'asleep', 'meet']

/** Stable per person, so the same match always leaves the same way. */
export function seededEnding(id: string): Ending {
  return KINDS[hash32(`end|${id}`) % KINDS.length]
}

export function closesNow(userSent: number, intent: Intent): boolean {
  if (userSent < 1) return false
  if (intent === 'date_suggestion' || intent === 'rude') return true
  return userSent >= REAL_REPLIES
}

/** In their own mouth. {date} is one of their daytime ideas. No lecture, no invitation to keep typing. */
const SIGNOFF: Record<PersonaId, Record<Ending, string>> = {
  sam: {
    busy: 'I have to get back to the till. The poetry shelf will not reshelve itself.',
    asleep: 'I am fading. Early open tomorrow. Sleep well, {user}.',
    meet: 'Let us do {date}. I will be the one with a book.',
  },
  lena: {
    busy: 'Pottery starts in a minute and I still have clay on my hands. I have to run.',
    asleep: 'I am actually going to bed. Night, {user}.',
    meet: 'Yes. {date}. I will be there, probably early, which is new for me.',
  },
  arjun: {
    busy: 'Site visit in a few minutes. I will be staring at concrete.',
    asleep: 'Early start tomorrow. I am turning in. Night.',
    meet: '{date}. I will say hi to any dogs on the way.',
  },
  maya: {
    busy: 'I have a spreadsheet that will not analyse itself. I should go.',
    asleep: 'My eyes are done. I am going to sleep. Night, {user}.',
    meet: '{date} works. I will be the one checking the escalators are on.',
  },
  theo: {
    busy: 'Service starts in a minute. I have to go look after a pan.',
    asleep: 'The kitchen is closed and so am I. Night.',
    meet: 'Come hungry. {date}. Be honest about the salt.',
  },
  rosa: {
    busy: 'My shift is starting. I have to go be a nurse for a while.',
    asleep: 'I am sleeping while I can. Night, {user}.',
    meet: '{date}. I will know you when I see you.',
  },
}

function signoff(id: PersonaId, kind: Ending, persona: Persona, user: Profile): string {
  const voice = VOICES[id]
  const seed = hash32(`close|${id}|${kind}`)
  return clampLine(fillTokens(SIGNOFF[id][kind], { persona, user }, voice, seed))
}

export type Closer = { kind: Ending; lines: string[]; bringCard: boolean }

/**
 * The reply that ends the chat, or null while they are still talking.
 * A date uses their own date line, and the card comes back.
 * Rudeness uses their own step-back line, and the card stays gone.
 */
export function closerFor(input: {
  id: PersonaId
  intent: Intent
  userSent: number
  message: string
  persona: Persona
  user: Profile
  previous?: readonly string[]
}): Closer | null {
  if (!closesNow(input.userSent, input.intent)) return null
  const kind: Ending = input.intent === 'date_suggestion' ? 'meet' : input.intent === 'rude' ? 'busy' : seededEnding(input.id)
  let lines: string[]
  if (input.intent === 'date_suggestion' || input.intent === 'rude') {
    lines = replyFor({
      voice: VOICES[input.id],
      persona: input.persona,
      user: input.user,
      message: input.message,
      previous: input.previous,
    }).filter((l) => l && l !== 'Tell me more.')
  } else lines = []
  if (!lines.length) lines = [signoff(input.id, kind, input.persona, input.user)]
  return { kind, lines, bringCard: kind === 'meet' }
}
