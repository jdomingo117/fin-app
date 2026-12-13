import { describe, expect, it } from 'vitest'
import { budgetCategoryRows, dailyAllowance, forecastSentence, daysAfterToday, heroFigures, heroQualification, heroQualified, periodDates, periodLine } from './budgetConsole'
import type { BudgetPresentation, BudgetValue } from './budgetPresentation'
import { categoryProgress } from './consoleHome'
import type { SpendingForecast } from './budgetForecast'
import { fmtCents } from '../data'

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

type Qualified = Omit<BudgetValue, 'availability' | 'cents'>
const qualification = { basis: 'budget-balance', coverage: 'complete', freshness: 'current', provisional: false, reasons: [], provenance: {} } as unknown as Qualified
const value = (cents: number | null, extra: Partial<Qualified> = {}) => ({ ...qualification, ...extra,
  ...cents === null ? { availability: 'unavailable' } : { availability: 'known', cents } }) as unknown as BudgetValue
/** A presentation with only the fields the hero reads. */
const budget = (asOf: string | null, remaining: number | null, { phase = 'current', spent = 37220, extra = {}, coverage = 'complete' }:
  { phase?: Dated['phase']; spent?: number | null; extra?: Partial<Qualified>; coverage?: BudgetPresentation['coverage'] } = {}) =>
  ({ ...at(asOf, phase), coverage, everyday: { remaining: value(remaining, extra), spent: value(spent), planned: value(95000) } }) as unknown as BudgetPresentation

describe('dailyAllowance', () => {
  it('spreads what is left over the days after today', () => {
    expect(dailyAllowance(budget('2026-11-22', 57780))).toEqual({ kind: 'per-day', cents: 7222, days: 8 })
    expect(dailyAllowance(budget('2026-11-01', 95000))).toEqual({ kind: 'per-day', cents: 3275, days: 29 })
    expect(dailyAllowance(budget('2026-11-29', 1234))).toEqual({ kind: 'per-day', cents: 1234, days: 1 })
  })
  it('rounds down to a whole cent so it never overstates the room left', () => {
    // 57780 / 8 = 7222.5
    expect(dailyAllowance(budget('2026-11-22', 57780))).toMatchObject({ cents: 7222 })
    // 100 / 29 = 3.45
    expect(dailyAllowance(budget('2026-11-01', 100))).toMatchObject({ cents: 3 })
  })
  it('is zero per day when nothing is left', () => {
    expect(dailyAllowance(budget('2026-11-22', 0))).toEqual({ kind: 'per-day', cents: 0, days: 8 })
  })
  it('names the final day instead of dividing by zero', () => {
    expect(dailyAllowance(budget('2026-11-30', 57780))).toEqual({ kind: 'last-day' })
    expect(dailyAllowance(budget('2026-12-01', 57780))).toEqual({ kind: 'last-day' })
  })
  it('says the plan is over rather than showing a negative allowance', () => {
    expect(dailyAllowance(budget('2026-11-22', -1))).toEqual({ kind: 'over' })
    expect(dailyAllowance(budget('2026-11-30', -5000))).toEqual({ kind: 'over' })
  })
  it('shows text outside a current period or without an amount, never a zero', () => {
    expect(dailyAllowance(budget('2026-11-22', 57780, { phase: 'past' }))).toEqual({ kind: 'none', text: 'Period ended' })
    expect(dailyAllowance(budget('2026-11-22', 57780, { phase: 'future' }))).toEqual({ kind: 'none', text: 'Not started' })
    expect(dailyAllowance(budget('2026-11-22', null))).toEqual({ kind: 'none', text: 'Unavailable' })
    expect(dailyAllowance(budget(null, 57780))).toEqual({ kind: 'none', text: 'Unavailable' })
  })
  it('keeps dividing a stale or partial amount, and the hero qualifies it', () => {
    const stale = budget('2026-11-22', 57780, { extra: { freshness: 'stale' } })
    expect(dailyAllowance(stale)).toMatchObject({ kind: 'per-day', cents: 7222 })
    expect(heroQualified(stale)).toBe(true)
    expect(heroQualification(stale)).toMatch(/^Previously loaded figures/)
    const partial = budget('2026-11-22', 57780, { coverage: 'partial' })
    expect(heroQualified(partial)).toBe(true)
    expect(heroQualification(partial)).toMatch(/^Known activity only/)
  })
})

describe('heroFigures', () => {
  it('names the balance by its state', () => {
    expect(heroFigures(budget('2026-11-22', 57780)).label).toBe('Left for everyday spending')
    expect(heroFigures(budget('2026-11-22', 57780), 1).label).toBe('Left for everyday spending, before missing activity')
    expect(heroFigures(budget('2026-11-22', -100), 1).label).toBe('Over the everyday plan')
  })

  it('calls an ended budget\'s figure what went unspent, or what went over', () => {
    expect(heroFigures(budget('2026-12-02', 125040, { phase: 'past' }))).toMatchObject({ label: 'Left unspent', shortLabel: 'Left unspent', remaining: 125040 })
    expect(heroFigures(budget('2026-12-02', 0, { phase: 'past' })).label).toBe('Left unspent')
    expect(heroFigures(budget('2026-12-02', -2500, { phase: 'past' }))).toMatchObject({ label: 'Went over the everyday plan', remaining: -2500 })
    expect(heroFigures(budget('2026-11-22', 57780), 1).shortLabel).toBe('Left for everyday spending')
    expect(heroFigures(budget('2026-11-02', 95000, { phase: 'future' })).label).toBe('Left for everyday spending')
    expect(heroFigures(budget('2026-11-22', null)).label).toBe('Left for everyday spending')
  })
  it('passes the exact amounts through and leaves unknown amounts out', () => {
    expect(heroFigures(budget('2026-11-22', 57780))).toMatchObject({ remaining: 57780, spent: 37220 })
    const unknown = heroFigures(budget('2026-11-22', null, { spent: null }))
    expect(unknown.remaining).toBeUndefined()
    expect(unknown.spent).toBeUndefined()
  })
  it('says the figures rest on recorded activity when an account is behind', () => {
    expect(heroQualification(budget('2026-11-22', 57780), 2)).toBe('Based on recorded activity so far.')
    expect(heroQualification(budget('2026-11-22', 57780))).toBe('Based on your selected-account history.')
  })
})

describe('categoryProgress', () => {
  it('rounds down, holds the meter between 0 and 100 and marks spending past the plan', () => {
    expect(categoryProgress(value(80000), value(55550))).toEqual({ progress: 69, over: false })
    expect(categoryProgress(value(30000), value(31240))).toEqual({ progress: 100, over: true })
    expect(categoryProgress(value(30000), value(30000))).toEqual({ progress: 100, over: false })
    expect(categoryProgress(value(30000), value(-500))).toEqual({ progress: 0, over: false })
  })
  it('measures nothing without both amounts or with no plan', () => {
    expect(categoryProgress(value(80000), value(null))).toEqual({ over: false })
    expect(categoryProgress(value(0), value(100))).toEqual({ over: false })
  })
})

describe('budgetCategoryRows', () => {
  const row = (planned: number, spent: number, remaining: number) => ({ planned: value(planned), spent: value(spent), remaining: value(remaining), carry: value(0) })
  const base = { everyday: { id: 'line', ...row(95000, 37220, 57780) }, other: row(30000, 10000, 20000) }
  it('lists each limit, then the rest of everyday spending', () => {
    const rows = budgetCategoryRows({ ...base, categoryMode: 'limits',
      categories: [{ id: 'limit-g', name: 'Groceries', ...row(80000, 55550, 24450) }] } as unknown as BudgetPresentation)
    expect(rows.map(r => [r.id, r.name, r.progress, r.over])).toEqual([['limit-g', 'Groceries', 69, false], ['other', 'Other everyday spending', 33, false]])
  })
  it('has one row for a plan without limits, and none when details are unavailable', () => {
    expect(budgetCategoryRows({ ...base, categoryMode: 'pool', categories: [] } as unknown as BudgetPresentation)
      .map(r => [r.id, r.name, r.progress])).toEqual([['line', 'Everyday spending', 39]])
    expect(budgetCategoryRows({ ...base, categoryMode: 'unavailable', categories: [] } as unknown as BudgetPresentation)).toEqual([])
  })
})

describe('forecastSentence', () => {
  const forecast = (flexible: Partial<SpendingForecast['flexible']>, phase: SpendingForecast['phase'] = 'current') =>
    ({ phase, flexible: { available: true, reason: null, status: 'within_plan', allocation_cents: 95000, projected_cents: 80000, ...flexible } }) as SpendingForecast
  const say = (f: SpendingForecast | undefined, problem: string | null = null, hidden = false) =>
    forecastSentence(f, problem, { endExclusive: '2026-12-01', ready: true, money: hidden ? undefined : fmtCents })
  it('says where everyday spending finishes against the plan', () => {
    expect(say(forecast({}))).toEqual({ kind: 'estimate', tone: 'plain',
      text: 'At this pace, everyday spending reaches about $800.00 by 30 Nov, $150.00 under your $950.00 plan.' })
    expect(say(forecast({ projected_cents: 95000 }))).toMatchObject({
      text: 'At this pace, everyday spending reaches about $950.00 by 30 Nov, right on your $950.00 plan.' })
  })
  it('warns when it is likely to go over, and keeps a small overage plain as Classic does', () => {
    expect(say(forecast({ projected_cents: 120000, status: 'likely_to_exceed' }))).toEqual({ kind: 'estimate', tone: 'warn',
      text: 'At this pace, everyday spending reaches about $1,200.00 by 30 Nov, $250.00 over your $950.00 plan.' })
    expect(say(forecast({ projected_cents: 96000 }))).toMatchObject({ tone: 'plain', text: expect.stringContaining('$10.00 over your $950.00 plan') })
  })
  it('says the plan is already over', () => {
    expect(say(forecast({ projected_cents: 130000, status: 'exceeded' }))).toEqual({ kind: 'estimate', tone: 'warn',
      text: 'You’ve already spent more than your $950.00 plan. At this pace, everyday spending reaches about $1,300.00 by 30 Nov.' })
  })
  it('calls a future plan provisional', () => {
    expect(say(forecast({}, 'future'))).toMatchObject({
      text: 'This provisional plan expects about $800.00 of everyday spending by 30 Nov, $150.00 under your $950.00 plan.' })
  })
  it('leaves the amounts out when balances are hidden', () => {
    expect(say(forecast({}), null, true)).toMatchObject({ text: 'At this pace, everyday spending finishes under your plan by 30 Nov.' })
    expect(say(forecast({ status: 'exceeded', projected_cents: 130000 }), null, true)).toMatchObject({
      text: 'You’ve already spent more than your everyday plan. At this pace, everyday spending finishes over your plan by 30 Nov.' })
    expect(say(forecast({}, 'future'), null, true)).toMatchObject({
      text: 'This provisional plan expects everyday spending to finish under your plan by 30 Nov.' })
  })
  it('explains an unavailable estimate with the existing reasons', () => {
    expect(say(undefined, 'Spending forecast unavailable. Refresh saved data to check the estimate.')).toEqual({ kind: 'unavailable', refresh: true,
      text: 'The saved budget didn’t include an estimate. Refresh to check again.' })
    expect(forecastSentence(undefined, 'Refresh saved data before relying on a spending estimate. Previously loaded facts may be out of date.',
      { endExclusive: '2026-12-01', ready: false })).toMatchObject({ kind: 'unavailable', refresh: true, text: expect.stringMatching(/^Refresh saved data/) })
    expect(say(forecast({ available: false, reason: 'not_enough_history', projected_cents: null, status: 'unavailable' }))).toEqual({
      kind: 'unavailable', refresh: false, text: expect.stringMatching(/^We need three complete months/) })
    expect(say(forecast({ available: false, reason: 'incomplete_coverage', projected_cents: null, status: 'check_data' }))).toMatchObject({
      text: expect.stringMatching(/until this budget’s spending is up to date/) })
  })
})
