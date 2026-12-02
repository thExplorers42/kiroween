import { describe, expect, it } from 'vitest'
import { nextHaunt, pickDefault } from './haunt'

const base = { reducedMotion: false, moreContrast: false, cores: 8, webgl: true }

describe('pickDefault', () => {
  it('is full on a capable device', () => expect(pickDefault(base)).toBe('full'))
  it('is off for reduced motion', () => expect(pickDefault({ ...base, reducedMotion: true })).toBe('off'))
  it('is off for more contrast', () => expect(pickDefault({ ...base, moreContrast: true })).toBe('off'))
  it('off beats calm', () => expect(pickDefault({ ...base, reducedMotion: true, cores: 2, webgl: false })).toBe('off'))
  it('is calm at 4 cores or fewer', () => {
    expect(pickDefault({ ...base, cores: 4 })).toBe('calm')
    expect(pickDefault({ ...base, cores: 5 })).toBe('full')
  })
  it('is calm without WebGL', () => expect(pickDefault({ ...base, webgl: false })).toBe('calm'))
  it('ignores unknown core count', () => expect(pickDefault({ ...base, cores: undefined })).toBe('full'))
})

describe('nextHaunt', () => {
  it('cycles', () => {
    expect(nextHaunt('full')).toBe('calm')
    expect(nextHaunt('calm')).toBe('off')
    expect(nextHaunt('off')).toBe('full')
  })
})
