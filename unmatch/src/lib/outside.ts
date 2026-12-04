import type { CloneState } from './arc'
import { ghostText, planGhost, selfAmount } from './arc'
import type { PersonaId, Profile } from './types'

/**
 * What the match does outside its own thread.
 * His profile stays his. Other people keep their own cards.
 * After a real conversation, the deck can offer one card that is him.
 */
export type DeckId = PersonaId | 'clone' | 'you'

/** Face blend you actually see. A little closer after you have talked, never a jump to a copy. */
export function shownSelf(level: number, generation: number, sent: number): number {
  const base = selfAmount(level, generation)
  if (sent <= 0) return base
  return Math.min(0.9, base + 0.04)
}

/** His own answers stay his. The match does not rewrite them. */
export function promptShifts(p: Profile, sent: number): { index: number; text: string }[] {
  void p
  void sent
  return []
}

export function promptText(p: Profile, sent: number, edited: { index: number; text: string } | null, index: number): string {
  const shift = promptShifts(p, sent).find((s) => s.index === index)
  if (shift) return shift.text
  if (edited?.index === index) return edited.text
  return p.prompts[index]?.a ?? ''
}

/** His profile photo is not flipped. The oddness stays on the match. */
export function mirrorPhoto(level: number, sent: number): boolean {
  return false && level + sent < 0
}

/**
 * The clone's card keeps the prompt it was given.
 * Nothing is pasted on afterwards, and nothing remarks on the words.
 */
export function cloneCardPrompt(p: Profile, sent: number): { q: string; a: string } | null {
  void p
  void sent
  return null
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

/** Other people's cards keep their own answers. */
export function leakedIds(remaining: readonly DeckId[], sent: number): DeckId[] {
  void remaining
  void sent
  return []
}

export function moveToIndex<T>(deck: readonly T[], id: T, index: number): T[] {
  const without = deck.filter((x) => x !== id)
  const removedBefore = deck.slice(0, index).includes(id) ? 1 : 0
  const at = Math.min(without.length, Math.max(0, index - removedBefore))
  return [...without.slice(0, at), id, ...without.slice(at)]
}

/** Put his own card where he is looking. Opening it is the end of the night. */
export function offerSelfCard<T extends string>(deck: readonly T[], index: number): { deck: T[]; index: number } {
  const you = 'you' as T
  const base = deck.includes(you) ? deck : [...deck, you]
  return bringTo(base, index, you)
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
