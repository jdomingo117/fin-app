import { describe, expect, it } from 'vitest'
import { callsignInitials, formatSettingsTimestamp } from './useSettingsWorkspace'

describe('callsignInitials', () => {
  it('takes up to two uppercase initials from words', () => {
    expect(callsignInitials('Alex Rivera')).toBe('AR')
    expect(callsignInitials('  single  ')).toBe('S')
    expect(callsignInitials('One Two Three')).toBe('OT')
  })

  it('falls back to an em dash when blank', () => {
    expect(callsignInitials('')).toBe('—')
    expect(callsignInitials('   ')).toBe('—')
  })
})

describe('formatSettingsTimestamp', () => {
  it('formats valid ISO timestamps day-first without ISO dates', () => {
    const formatted = formatSettingsTimestamp('2026-11-22T03:30:00Z')
    expect(formatted).not.toMatch(/\b2026-11-22\b/)
    expect(formatted).not.toMatch(/\bNov\.?\s+22\b/)
    expect(formatted).toMatch(/\b22\s+Nov\s+2026\b/)
  })

  it('returns an em dash for invalid timestamps', () => {
    expect(formatSettingsTimestamp('not-a-date')).toBe('—')
  })
})
