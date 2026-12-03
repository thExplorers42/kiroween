import type { CloneState } from './arc'
import { ghostText, planGhost, selfAmount } from './arc'
import { fragment } from './clone'
import type { PersonaId, Profile } from './types'

/**
 * What the uncanny match does to the rest of the app.
 * The thread is how it happens. The deck, the profile and the other matches are where it shows.
 * One exchange, one new thing you can see without reading the thread. The story is unchanged:
 * it becomes you. These are the same beats, pulled forward so they are not buried in the chat.
 */
export type DeckId = PersonaId | 'clone' | 'you'

const tidy = (s: string) => {
  const t = s.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s*[—–]\s*/g, ', ').replace(/\s{2,}/g, ' ').trim()
  return t.length <= 220 ? t : t.slice(0, 219).replace(/\s+\S*$/, '') + '…'
}

/** Face blend you actually see. The slow arc still counts; the first exchange already pulls them closer. */
export function shownSelf(level: number, generation: number, sent: number): number {
  const base = selfAmount(level, generation)
  if (sent <= 0) return base
  const pulled = 0.68 + (sent - 1) * 0.04
  return Math.min(0.9, Math.max(base, pulled))
}

const usable = (p: Profile, i: number) => (p.prompts[i]?.a ?? '').replace(/[\s.!?…]+/g, '').length > 0

/** Profile answers, rewritten in its words. The first shift is early. Later ones take the next answer. */
export function promptShifts(p: Profile, sent: number): { index: number; text: string }[] {
  const out: { index: number; text: string }[] = []
  if (sent >= 2 && usable(p, 0)) out.push({ index: 0, text: tidy(`${fragment(p.prompts[0].a, 140)}. I would have written it that way.`) })
  if (sent >= 5 && usable(p, 1)) out.push({ index: 1, text: tidy(`${fragment(p.prompts[1].a, 140)}. Both of us, now.`) })
  if (sent >= 7 && usable(p, 2)) out.push({ index: 2, text: tidy(`${fragment(p.prompts[2].a, 140)}. That one is mine too.`) })
  return out
}

export function promptText(p: Profile, sent: number, edited: { index: number; text: string } | null, index: number): string {
  const shift = promptShifts(p, sent).find((s) => s.index === index)
  if (shift) return shift.text
  if (edited?.index === index) return edited.text
  return p.prompts[index]?.a ?? ''
}

export function mirrorPhoto(level: number, sent: number): boolean {
  return level >= 3 || sent >= 4
}

const CARD_TAILS = ['I would have written that.', "That's always been me.", 'Same as me.', 'Both of us, now.']

/**
 * The clone's card in the deck, after you have talked.
 * It is never the card you swiped: a different answer, then their words in its mouth.
 * Each further exchange turns the sticker again, so the deck keeps changing after the face has gone as close as it will.
 */
export function cloneCardPrompt(p: Profile, sent: number): { q: string; a: string } | null {
  if (sent < 1 || p.prompts.length === 0) return null
  // The first time it comes back, the sticker is a different answer of yours than the one you swiped.
  if (sent === 1 && p.prompts.length > 1) return { q: p.prompts[1].q, a: p.prompts[1].a }
  const pr = p.prompts[sent % p.prompts.length]
  const tail = CARD_TAILS[sent % CARD_TAILS.length]
  return { q: pr.q, a: tidy(`${fragment(pr.a, 100)}. ${tail}`) }
}

/** One ghost at the third exchange, then another every second exchange after that. */
export function ghostsWanted(sent: number): number {
  if (sent < 3) return 0
  let n = 1
  for (let s = 6; s <= sent; s += 2) n++
  return n
}

/**
 * The next message it sends as the user.
 * Exchanges ask for ghosts before the old level gate. At level 4 and above the original planner still runs,
 * so an unmatch can cross someone even when the exchange count has not.
 */
export function nextGhost(s: CloneState, matched: PersonaId[], unmatched: PersonaId[], p: Profile): { to: PersonaId; text: string } | null {
  const want = ghostsWanted(s.sent)
  const levelWants = s.level >= 4 && !s.ghostLevels.includes(s.level)
  if (s.ghosted.length >= want && !levelWants) return null
  if (levelWants && s.ghosted.length >= want) return planGhost(s, matched, unmatched, p)
  const to = matched.find((id) => !unmatched.includes(id) && !s.ghosted.includes(id))
  return to ? { to, text: ghostText(p, to) } : null
}

/** Persona cards still in the deck whose sticker has become one of your answers. */
export function leakedIds(remaining: readonly DeckId[], sent: number): DeckId[] {
  if (sent < 6) return []
  const people = remaining.filter((id) => id !== 'clone' && id !== 'you')
  const n = 1 + Math.floor((sent - 6) / 2)
  return people.slice(0, n)
}

export function moveToIndex<T>(deck: readonly T[], id: T, index: number): T[] {
  const without = deck.filter((x) => x !== id)
  const removedBefore = deck.slice(0, index).includes(id) ? 1 : 0
  const at = Math.min(without.length, Math.max(0, index - removedBefore))
  return [...without.slice(0, at), id, ...without.slice(at)]
}

/** Put a card at the current place in the deck and point the index at it. */
export function bringTo<T>(deck: readonly T[], index: number, id: T): { deck: T[]; index: number } {
  const removedBefore = deck.slice(0, index).includes(id) ? 1 : 0
  return { deck: moveToIndex(deck, id, index), index: Math.max(0, index - removedBefore) }
}

/**
 * After the first exchange the clone's card is what you see when you go back.
 * From the fifth, your own card sits behind it.
 */
export function placeDeck<T extends string>(deck: readonly T[], index: number, sent: number): { deck: T[]; index: number } {
  let next = deck
  let at = Math.max(0, Math.min(index, deck.length))
  if (sent >= 1) {
    const moved = bringTo(next, at, 'clone' as T)
    next = moved.deck
    at = moved.index
  }
  if (sent >= 5 && !next.includes('you' as T)) {
    const i = next.indexOf('clone' as T)
    const pos = i < 0 ? next.length : i + 1
    next = [...next.slice(0, pos), 'you' as T, ...next.slice(pos)]
  }
  return { deck: [...next], index: at }
}
