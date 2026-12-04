import type { Profile } from './types'
import { firstName } from './clone'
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

/** Fallback when a half-typed line needs a quiet continuation. It does not explain anything. */
export function finishFallback(partial: string, p: Profile): string {
  const t = partial.trim().replace(/\s*[—–]\s*/g, ', ')
  const first = firstName(p.name)
  if (!t) return `…okay, ${first}.`
  const clipped = t.length > 160 ? t.slice(0, 160).replace(/\s+\S*$/, '') : t
  return clipped.startsWith('…') ? clipped : `…${clipped}`
}
