import { describe, expect, it } from 'vitest'
import { daysAfterToday, periodDates, periodLine } from './budgetConsole'
import type { BudgetPresentation } from './budgetPresentation'

type Dated = Pick<BudgetPresentation, 'phase' | 'period'>
const november = { id: 'p', start: '2026-11-01', endExclusive: '2026-12-01', timezone: 'Australia/Sydney', frequency: 'monthly', transition: false }
const at = (asOf: string | null, phase: Dated['phase'] = 'current', period: Partial<typeof november> = {}): Dated =>
  ({ phase, period: { ...november, ...period, asOf } })

describe('daysAfterToday', () => {
  it('counts the days after today that are still in the period', () => {
    expect(daysAfterToday(at('2026-11-01'))).toBe(29)
    expect(daysAfterToday(at('2026-11-22'))).toBe(8)
    expect(daysAfterToday(at('2026-11-29'))).toBe(1)
  })
  it('is zero on the final day and after the end', () => {
    expect(daysAfterToday(at('2026-11-30'))).toBe(0)
    expect(daysAfterToday(at('2026-12-01'))).toBe(0)
  })
  it('counts a two-week period the same way', () => {
    expect(daysAfterToday(at('2026-10-01', 'current', { start: '2026-10-01', endExclusive: '2026-10-15', frequency: 'fortnightly' }))).toBe(13)
  })
  it('has no count outside a current period or without the local date', () => {
    expect(daysAfterToday(at('2026-11-22', 'past'))).toBeNull()
    expect(daysAfterToday(at('2026-11-22', 'future'))).toBeNull()
    expect(daysAfterToday(at(null))).toBeNull()
    expect(daysAfterToday({ phase: 'current', period: null })).toBeNull()
  })
})

describe('periodLine', () => {
  it('names a calendar month and the days left', () => {
    expect(periodLine(at('2026-11-22'))).toBe('November 2026 · 8 days left after today')
    expect(periodLine(at('2026-11-29'))).toBe('November 2026 · 1 day left after today')
    expect(periodLine(at('2026-11-30'))).toBe('November 2026 · Last day of the period')
  })
  it('gives a date range for a two-week or transition period', () => {
    expect(periodDates({ ...november, asOf: null, start: '2026-10-01', endExclusive: '2026-10-15', frequency: 'fortnightly' })).toBe('1 Oct 2026 – 14 Oct 2026')
    expect(periodDates({ ...november, asOf: null, start: '2026-11-15', endExclusive: '2026-12-15', transition: true })).toBe('15 Nov 2026 – 14 Dec 2026')
  })
  it('says when a period is finished or still to come', () => {
    expect(periodLine(at('2026-12-02', 'past'))).toBe('November 2026 · Completed period')
    expect(periodLine(at('2026-10-20', 'future'))).toBe('November 2026 · Future plan')
    expect(periodLine({ phase: 'unknown', period: null })).toBe('Spending plan')
  })
})
