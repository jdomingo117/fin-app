import { describe, expect, it } from 'vitest'
import {
  bucketAverage, busiestWeekday, comparisonWindow, customRangeError, presetRange, rangeFor,
  spendingBuckets, spendingSummary, weekdayAverages,
} from './spending'

const today = '2026-11-22'
const days = (from: string, values: number[]) => values.map((gross_cents, i) => ({
  bucket: new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10), gross_cents,
}))

describe('presetRange', () => {
  it('names each preset as dates ending today, except last month', () => {
    expect(presetRange('month', today)).toEqual({ preset: 'month', from: '2026-11-01', to: today })
    expect(presetRange('last-month', today)).toEqual({ preset: 'last-month', from: '2026-10-01', to: '2026-10-31' })
    expect(presetRange('30', today)).toEqual({ preset: '30', from: '2026-10-24', to: today })
    expect(presetRange('180', today).from).toBe('2026-05-27')
  })

  it('reaches back into December from January', () => {
    expect(presetRange('last-month', '2027-01-05')).toEqual({ preset: 'last-month', from: '2026-12-01', to: '2026-12-31' })
  })
})

describe('rangeFor', () => {
  it('recognises a preset, so a link from the Overview opens This month', () => {
    expect(rangeFor('2026-11-01', today, today).preset).toBe('month')
    expect(rangeFor('2026-11-02', today, today)).toEqual({ preset: 'custom', from: '2026-11-02', to: today })
  })
})

describe('customRangeError', () => {
  it('accepts a range inside the history and refuses the rest', () => {
    expect(customRangeError('2026-06-01', '2026-06-30', '2025-12-01', today)).toBeNull()
    expect(customRangeError('', '2026-06-30', '2025-12-01', today)).toBe('Choose both dates.')
    expect(customRangeError('2026-07-01', '2026-06-30', '2025-12-01', today)).toMatch(/start date/)
    expect(customRangeError('2026-11-01', '2026-11-23', '2025-12-01', today)).toMatch(/up to today/)
  })
})

describe('comparisonWindow', () => {
  it('compares this month with the same days last month', () => {
    expect(comparisonWindow(presetRange('month', today)))
      .toEqual({ basis: 'same-days-last-month', from: '2026-10-01', to: '2026-10-22' })
  })

  it('compares other ranges with the equal span before them', () => {
    expect(comparisonWindow(presetRange('30', today)))
      .toEqual({ basis: 'previous-span', from: '2026-09-24', to: '2026-10-23' })
    expect(comparisonWindow(presetRange('last-month', today)))
      .toEqual({ basis: 'previous-span', from: '2026-08-31', to: '2026-09-30' })
  })
})

describe('spendingBuckets', () => {
  it('keeps one bucket a day up to 35 days', () => {
    const range = { from: '2026-11-01', to: '2026-11-03' }
    expect(spendingBuckets(days('2026-11-01', [100, 0, 250]), range).map(bucket => bucket.cents)).toEqual([100, 0, 250])
  })

  it('groups longer ranges into weeks from the first day, with a short last week', () => {
    const range = { from: '2026-09-01', to: '2026-10-08' }
    const buckets = spendingBuckets(days('2026-09-01', Array(38).fill(100)), range)
    expect(buckets).toHaveLength(6)
    expect(buckets[0]).toEqual({ from: '2026-09-01', to: '2026-09-07', cents: 700, full: true })
    expect(buckets.at(-1)).toEqual({ from: '2026-10-06', to: '2026-10-08', cents: 300, full: false })
    expect(bucketAverage(buckets)).toBe(700)
  })

  it('ignores days outside the range', () => {
    const buckets = spendingBuckets(days('2026-10-31', [999, 100]), { from: '2026-11-01', to: '2026-11-01' })
    expect(buckets.map(bucket => bucket.cents)).toEqual([100])
  })
})

describe('weekdayAverages', () => {
  it('averages each weekday over the days it occurs, Monday first', () => {
    // 2 November 2026 is a Monday.
    const averages = weekdayAverages(days('2026-11-02', [700, 0, 0, 0, 0, 2000, 0, 300]), { from: '2026-11-02', to: '2026-11-09' })
    expect(averages[0]).toEqual({ weekday: 'Monday', cents: 500, days: 2 })
    expect(averages[5]).toEqual({ weekday: 'Saturday', cents: 2000, days: 1 })
    expect(busiestWeekday(averages, 375)).toMatchObject({ weekday: 'Saturday', abovePct: 433 })
  })

  it('has no busiest day without spending', () => {
    expect(busiestWeekday(weekdayAverages(days('2026-11-02', [0, 0]), { from: '2026-11-02', to: '2026-11-03' }), 0)).toBeNull()
  })
})

describe('spendingSummary', () => {
  const facet = (category: string, gross_cents: number, expense_count: number, period = 'current') =>
    ({ period, category, gross_cents, expense_count })
  const flow = (gross: number, categories: ReturnType<typeof facet>[]) =>
    ({ periods: { current: { gross_cents: gross, expense_attention_count: 0 } }, categories })

  it('counts transactions in the range, or only the focused category', () => {
    const current = flow(30_000, [facet('Groceries', 10_000, 3), facet('Housing', 20_000, 1), facet('Housing', 5_000, 9, 'prior')])
    const comparison = flow(40_000, [facet('Groceries', 40_000, 2)])
    const range = { from: '2026-11-01', to: '2026-11-10' }
    expect(spendingSummary(current, comparison, range, null)).toMatchObject({
      spent: 30_000, compared: 40_000, changePct: -25, dailyAverage: 3_000, days: 10, count: 4,
    })
    expect(spendingSummary(current, comparison, range, 'Groceries').count).toBe(3)
  })

  it('has no change without comparison spending', () => {
    const summary = spendingSummary(flow(100, [facet('Groceries', 100, 1)]), flow(0, []), { from: '2026-11-01', to: '2026-11-01' }, null)
    expect(summary.changePct).toBeNull()
    expect(summary.categories).toEqual([{ category: 'Groceries', current: 100, prior: 0, delta: 100 }])
  })
})
