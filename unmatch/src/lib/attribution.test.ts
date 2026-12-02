import { describe, expect, it } from 'vitest'
import { inferUses } from './attribution'
import { SAMPLE_PROFILE } from '../data/sample'

describe('inferUses', () => {
  it('finds a pet name in a model-written line', () => {
    expect(inferUses("Keep me to yourself for now. I remember Biscuit and your oat flat white.", SAMPLE_PROFILE)).toEqual(expect.arrayContaining(['prompt2', 'prompt1']))
  })
  it('finds town and job', () => {
    expect(inferUses("I live in Portland and I'm a physiotherapist too.", SAMPLE_PROFILE)).toEqual(expect.arrayContaining(['town', 'job']))
  })
  it('finds the routine prompt', () => {
    expect(inferUses('See you at the farmers market at 9?', SAMPLE_PROFILE)).toContain('prompt0')
  })
  it('returns nothing for pure script', () => {
    expect(inferUses("I've never felt this understood by anyone. Ever.", SAMPLE_PROFILE)).toEqual([])
  })
})
