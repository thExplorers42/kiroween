import { describe, expect, it } from 'vitest'
import { mirrorName, fragment } from './clone'

describe('mirrorName (break-ui worst cases)', () => {
  it('reverses ordinary names', () => expect(mirrorName('Jordan')).toBe('Nadroj'))
  it('keeps combining accents attached', () => expect(mirrorName('Zoë')).toBe('Ëoz'))
  it('does not split emoji', () => expect(mirrorName('Ana🌻')).toBe('🌻ana'))
  it('nudges palindromes', () => expect(mirrorName('Anna')).not.toBe('Anna'))
  it('handles one letter and empty', () => {
    expect(mirrorName('J')).toBe('Jh')
    expect(mirrorName('   ')).toBe('Uoy')
  })
})

describe('fragment', () => {
  it('cuts long answers at a word boundary', () => {
    const f = fragment('Farmers market at 9, then the long run along the river and then a very long brunch with friends.', 40)
    expect(f.length).toBeLessThanOrEqual(41)
    expect(f.endsWith('…')).toBe(true)
  })
})
