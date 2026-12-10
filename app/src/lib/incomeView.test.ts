import { describe, expect, it } from 'vitest'
import { focusLabel, incomeCategories, incomePace, incomeSummary } from './incomeView'

const facet = (category: string, earned_cents: number, extra: Partial<{ period: string; deposit_count: number; largest_deposit_cents: number; latest_deposit: string | null }> = {}) => ({
  period: 'current', category, earned_cents, deposit_count: 1, largest_deposit_cents: earned_cents, latest_deposit: null, ...extra,
})
const flow = (earned: number, expense: number, categories: ReturnType<typeof facet>[] = []) => ({
  periods: { current: { earned_cents: earned, expense_cents: expense } }, categories,
})

describe('incomeSummary', () => {
  it('compares income with the comparison window and keeps what net spending leaves', () => {
    const current = flow(500_000, 320_000, [facet('Income', 450_000, { deposit_count: 2 }), facet('Interest', 50_000), facet('Groceries', 0, { deposit_count: 0 })])
    expect(incomeSummary(current, flow(400_000, 0), null)).toEqual({
      earned: 500_000, compared: 400_000, payments: 3, changePct: 25,
      balance: { netSpending: 320_000, left: 180_000, keptPct: 36 },
    })
  })

  it('has nothing to compare when the comparison window earned nothing', () => {
    expect(incomeSummary(flow(10_000, 0), flow(0, 0), null).changePct).toBeNull()
  })

  it('counts a shortfall as a negative amount kept', () => {
    expect(incomeSummary(flow(100_000, 150_000), flow(0, 0), null).balance).toEqual({ netSpending: 150_000, left: -50_000, keptPct: -50 })
  })

  it('reports no share kept when nothing was earned', () => {
    expect(incomeSummary(flow(0, 20_000), flow(0, 0), null).balance?.keptPct).toBeNull()
  })

  it('leaves out net spending and counts only the focused category while one is focused', () => {
    const current = flow(450_000, 0, [facet('Income', 450_000, { deposit_count: 2 }), facet('Interest', 50_000)])
    const summary = incomeSummary(current, flow(450_000, 0), 'Income')
    expect(summary.balance).toBeNull()
    expect(summary.payments).toBe(2)
    expect(summary.changePct).toBe(0)
  })
})

describe('incomeCategories', () => {
  it('sums subcategories, keeps the largest and latest payment, and ranks by income', () => {
    const current = flow(0, 0, [
      facet('Income', 300_000, { deposit_count: 1, latest_deposit: '2026-11-14' }),
      facet('Income', 150_000, { deposit_count: 2, largest_deposit_cents: 100_000, latest_deposit: '2026-11-28' }),
      facet('Interest', 2_500, { latest_deposit: '2026-11-30' }),
      facet('Income', 999_999, { period: 'prior' }),
      facet('Groceries', 0, { deposit_count: 0 }),
    ])
    const comparison = flow(0, 0, [facet('Income', 420_000), facet('Gifts', 5_000)])
    expect(incomeCategories(current, comparison)).toEqual([
      { category: 'Income', cents: 450_000, prior: 420_000, delta: 30_000, payments: 3, largest: 300_000, latest: '2026-11-28' },
      { category: 'Interest', cents: 2_500, prior: 0, delta: 2_500, payments: 1, largest: 2_500, latest: '2026-11-30' },
      { category: 'Gifts', cents: 0, prior: 5_000, delta: -5_000, payments: 0, largest: 0, latest: null },
    ])
  })

  it('names an empty category Other', () => {
    expect(incomeCategories(flow(0, 0, [facet('', 1_000)]), flow(0, 0))[0].category).toBe('Other')
  })
})

describe('incomePace', () => {
  it('runs a total through each day of a short range and finds the biggest day', () => {
    const pace = incomePace([
      { bucket: '2026-11-01', earned_cents: 0 },
      { bucket: '2026-11-02', earned_cents: 250_000 },
      { bucket: '2026-11-03', earned_cents: 1_000 },
    ], { from: '2026-11-01', to: '2026-11-03' })
    expect(pace.weekly).toBe(false)
    expect(pace.buckets.map(bucket => bucket.total)).toEqual([0, 250_000, 251_000])
    expect(pace.peak?.from).toBe('2026-11-02')
    expect(pace.withIncome).toBe(2)
    expect(pace.average).toBe(83_667)
  })

  it('groups a long range by week and averages whole weeks only', () => {
    const days = [{ bucket: '2026-01-01', earned_cents: 70_000 }, { bucket: '2026-02-05', earned_cents: 9_000 }]
    const pace = incomePace(days, { from: '2026-01-01', to: '2026-02-05' })
    expect(pace.weekly).toBe(true)
    expect(pace.buckets).toHaveLength(6)
    expect(pace.buckets.at(-1)).toMatchObject({ from: '2026-02-05', to: '2026-02-05', full: false, cents: 9_000, total: 79_000 })
    expect(pace.average).toBe(14_000)
  })

  it('has no peak when nothing was earned', () => {
    expect(incomePace([], { from: '2026-11-01', to: '2026-11-02' }).peak).toBeNull()
  })
})

describe('focusLabel', () => {
  it('names a focused category as income once', () => {
    expect(focusLabel('Salary')).toBe('Salary income')
    expect(focusLabel('Income')).toBe('Income')
    expect(focusLabel('Other income')).toBe('Other income')
  })
})
