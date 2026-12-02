import { describe, expect, it } from 'vitest'
import { redact } from './redact'

describe('redact', () => {
  it('removes emails, links, handles, phones and long digit runs', () => {
    expect(redact('mail me at sam@example.com')).toBe('mail me at [email]')
    expect(redact('see https://evil.example/x?a=1 now')).toBe('see [link] now')
    expect(redact('find me @sam_99 ok')).toBe('find me [handle] ok')
    expect(redact('call +44 7700 900123 today')).toBe('call [phone] today')
    expect(redact('card 12345678')).toBe('card [number]')
  })
  it('keeps amounts and times', () => {
    expect(redact('I need $500 by 9am')).toBe('I need $500 by 9am')
  })
})
