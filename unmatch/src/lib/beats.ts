import type { Profile } from './types'
import { firstName, townShort } from './clone'
import { cloneAnswer, levelLines, openerLines, type CloneLevel } from './arc'

/**
 * Every scripted line the uncanny match can send for this profile (openers and every level's offline bank).
 * Persona replies and the clone's acknowledgements are checked against this, so nobody else ever sounds like it.
 */
export function cloneLinesFor(p: Profile): string[] {
  const out: string[] = []
  for (let g = 0; g < 3; g++) out.push(...openerLines(p, g))
  for (let l = 0; l <= 5; l++) {
    for (let step = 0; step < 4; step++) out.push(...levelLines(l as CloneLevel, p, step))
    out.push(...levelLines(l as CloneLevel, p, 0, { justReached: true }))
  }
  for (const q of ['how did you know', 'who are you', 'what do you want', 'this is creepy', 'I will unmatch you', 'stop copying me', 'give it back']) out.push(cloneAnswer(q, p) ?? '')
  return out.filter(Boolean)
}

/** Fallback sentence-finisher used when the model is unavailable. */
export function finishFallback(partial: string, p: Profile): string {
  const t = partial.trim().toLowerCase()
  const first = firstName(p.name)
  if (/^who\b|who are/.test(t)) return `…who I am? Someone who read every word you wrote, ${first}.`
  if (/^how\b|how do|how did/.test(t)) return '…how I know? You told everyone. I just listened.'
  if (/^where\b|where do|where are/.test(t)) return `…where I am? ${p.town ? townShort(p.town) : 'Close'}. Same as you.`
  if (/^why\b/.test(t)) return '…why? Because you are exactly my type. You always were.'
  if (/^are you\b/.test(t)) return '…are you real? Real enough.'
  if (/^(what|whats|what's)\b/.test(t)) return '…what I want? Just to be close to you. Closer.'
  if (/^(stop|leave|go away|block)/.test(t)) return '…stop? You were enjoying this a minute ago.'
  if (/^(hi|hey|hello)/.test(t)) return `…hi ${first}. I knew you'd say that.`
  return "…you don't have to finish. I already know how it ends."
}
