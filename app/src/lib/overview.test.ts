import { describe, expect, it } from 'vitest'
import {
  allocationGroups, assetShare, monotonePath, monthChange, monthToDateWindows, netWorthAxis, overviewStats, spendingComparison,
} from './overview'

const summary = { net_worth_cents: 18_300_000, cash_asset_cents: 8_788_000, investment_asset_cents: 9_644_000, net_movement_30d_cents: 394_000 }

describe('monthToDateWindows', () => {
  it('compares the month so far with the same days last month', () => {
    expect(monthToDateWindows('2026-11-22')).toEqual({
      days: 22,
      current: { from: '2026-11-01', to: '2026-11-22' },
      prior: { from: '2026-10-01', to: '2026-10-22' },
    })
  })

  it('clamps a day past the end of last month', () => {
    expect(monthToDateWindows('2026-03-31').prior).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(monthToDateWindows('2028-03-30').prior).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })

  it('reaches back into December from January', () => {
    expect(monthToDateWindows('2027-01-05').prior).toEqual({ from: '2026-12-01', to: '2026-12-05' })
  })
})

describe('overviewStats', () => {
  const history = [{ month: '2026-10-01', value: 18_100_000 }, { month: '2026-11-01', value: 18_300_000 }]

  it('derives liabilities from net worth less cash and investments', () => {
    expect(overviewStats(summary, history, '2026-11-22').liabilities).toBe(-132_000)
  })

  it('reports this month as the latest month less the month before', () => {
    expect(overviewStats(summary, history, '2026-11-22').change).toEqual({ basis: 'month', cents: 200_000 })
  })

  it('falls back to the 30-day movement when the history does not end with this month', () => {
    expect(overviewStats(summary, history, '2026-12-02').change).toEqual({ basis: '30 days', cents: 394_000 })
    expect(monthChange([{ month: '2026-11-01', value: 1 }], '2026-11-22')).toBeNull()
    expect(monthChange([{ month: '2026-09-01', value: 1 }, { month: '2026-11-01', value: 2 }], '2026-11-22')).toBeNull()
  })

  it('has no figures before the reports arrive', () => {
    expect(overviewStats(null, null, '2026-11-22')).toEqual({
      netWorth: undefined, change: { basis: 'month', cents: undefined }, cash: undefined, liabilities: undefined,
    })
  })
})

describe('allocationGroups', () => {
  it('groups positive balances by account type, largest first, and leaves out empty groups', () => {
    const groups = allocationGroups([
      { type: 'Liquid', balance: 1_288_000 },
      { type: 'Liquid', balance: -50_000 },
      { type: 'Invest', balance: 9_644_000 },
      { type: 'Savings', balance: 0 },
      { type: 'Credit Card', balance: -131_240 },
      { type: 'Liquid', balance: 200 },
    ])
    expect(groups).toEqual([
      { key: 'investments', label: 'Investments', cents: 9_644_000, accountCount: 1 },
      { key: 'everyday', label: 'Everyday', cents: 1_288_200, accountCount: 2 },
    ])
  })

  it('gives a share of gross assets only to positive asset balances', () => {
    expect(assetShare({ type: 'Savings', balance: 2_500 }, 10_000)).toBe(.25)
    expect(assetShare({ type: 'Credit Card', balance: 2_500 }, 10_000)).toBeNull()
    expect(assetShare({ type: 'Liquid', balance: -2_500 }, 10_000)).toBeNull()
  })
})

const flow = (gross: number, categories: [string, number][], attention = 0) => ({
  periods: { current: { gross_cents: gross, expense_attention_count: attention } },
  categories: [
    ...categories.map(([category, gross_cents]) => ({ period: 'current', category, gross_cents })),
    { period: 'prior', category: 'Ignored', gross_cents: 99_999 },
  ],
})

describe('spendingComparison', () => {
  it('compares categories with the same days last month', () => {
    const result = spendingComparison(
      flow(130_000, [['Groceries', 40_000], ['Housing', 75_000], ['Shopping', 5_000], ['Groceries', 10_000]], 2),
      flow(140_000, [['Groceries', 30_000], ['Housing', 75_000], ['Shopping', 21_000], ['Transport', 14_000]]),
      10,
    )
    expect(result).toMatchObject({ spent: 130_000, priorSpent: 140_000, dailyAverage: 13_000, changePct: -7, reviewCount: 2 })
    expect(result.categories).toEqual([
      { category: 'Housing', current: 75_000, prior: 75_000, delta: 0 },
      { category: 'Groceries', current: 50_000, prior: 30_000, delta: 20_000 },
      { category: 'Shopping', current: 5_000, prior: 21_000, delta: -16_000 },
      { category: 'Transport', current: 0, prior: 14_000, delta: -14_000 },
    ])
    expect(result.biggestDrop?.category).toBe('Shopping')
    expect(result.biggestRise?.category).toBe('Groceries')
  })

  it('never names uncategorised spending as the biggest drop or rise', () => {
    const result = spendingComparison(
      flow(60_000, [['Uncategorized', 50_000], ['Groceries', 10_000]]),
      flow(60_000, [['Uncategorized', 10_000], ['Groceries', 15_000], ['Shopping', 35_000]]),
      5,
    )
    expect(result.categories.map(change => change.category)).toContain('Uncategorized')
    expect(result.biggestRise).toBeNull()
    expect(result.biggestDrop?.category).toBe('Shopping')
  })

  it('has no change, drop or rise without spending last month', () => {
    const result = spendingComparison(flow(40_000, [['Groceries', 40_000]]), flow(0, []), 4)
    expect(result).toMatchObject({ changePct: null, biggestDrop: null, biggestRise: null, dailyAverage: 10_000 })
  })
})

/** Samples every cubic segment of an `M … C …` path. */
function segments(path: string) {
  const numbers = path.match(/-?[\d.]+/g)!.map(Number)
  const result: { from: number[]; to: number[]; ys: number[] }[] = []
  for (let i = 2; i + 5 < numbers.length + 1; i += 6) {
    const [x0, y0] = [numbers[i - 2], numbers[i - 1]]
    const [, c1y, , c2y, x1, y1] = numbers.slice(i, i + 6)
    const ys = Array.from({ length: 21 }, (_, step) => {
      const t = step / 20
      return (1 - t) ** 3 * y0 + 3 * (1 - t) ** 2 * t * c1y + 3 * (1 - t) * t ** 2 * c2y + t ** 3 * y1
    })
    result.push({ from: [x0, y0], to: [x1, y1], ys })
  }
  return result
}

describe('monotonePath', () => {
  it('passes through every point', () => {
    const points = [[0, 50], [40, 10], [80, 60], [120, 55]] as const
    const ends = segments(monotonePath(points)).map(segment => segment.to)
    expect(ends).toEqual(points.slice(1).map(point => [...point]))
  })

  it('never leaves the range of the two points a segment joins, even across a dip', () => {
    const points = [[0, 20], [30, 22], [60, 90], [90, 24], [120, 21], [150, 21], [180, 5]] as const
    for (const { from, to, ys } of segments(monotonePath(points))) {
      const [low, high] = [Math.min(from[1], to[1]), Math.max(from[1], to[1])]
      for (const y of ys) {
        expect(y).toBeGreaterThanOrEqual(low - 1e-6)
        expect(y).toBeLessThanOrEqual(high + 1e-6)
      }
    }
  })

  it('draws a lone point as a move', () => {
    expect(monotonePath([[4, 8]])).toBe('M4 8')
    expect(monotonePath([])).toBe('')
  })
})

describe('netWorthAxis', () => {
  const values = [16_245_000, 16_893_000, 17_358_000, 18_432_000]

  it('starts bars at zero', () => {
    const axis = netWorthAxis(values, 'bar')
    expect(axis.min).toBe(0)
    expect(axis.max).toBeGreaterThanOrEqual(18_432_000)
    expect(axis.ticks[0]).toBe(0)
    expect(new Set(axis.ticks.slice(1).map((tick, i) => tick - axis.ticks[i])).size).toBe(1)
  })

  it('fits the line to the values on round steps', () => {
    const axis = netWorthAxis(values, 'line')
    expect(axis.min).toBeGreaterThan(0)
    expect(axis.min).toBeLessThan(16_245_000)
    expect(axis.max).toBeGreaterThan(18_432_000)
    const steps = new Set(axis.ticks.slice(1).map((tick, i) => tick - axis.ticks[i]))
    expect(steps.size).toBe(1)
    expect(axis.ticks.at(0)).toBe(axis.min)
    expect(axis.ticks.at(-1)).toBe(axis.max)
  })

  it('keeps a positive line above zero and a flat line visible', () => {
    expect(netWorthAxis([100, 2_000], 'line').min).toBe(0)
    const flat = netWorthAxis([500_000, 500_000], 'line')
    expect(flat.min).toBeLessThan(500_000)
    expect(flat.max).toBeGreaterThan(500_000)
  })
})
