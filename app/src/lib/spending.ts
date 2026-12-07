import { inclusiveDayCount, previousPeriodRange } from './period'
import { monthToDateWindows, spendingComparison, type DateRange } from './overview'

/* Console Spending derivations. Money is integer cents; spending is the
 * positive `gross_cents` outflow that `cash_flow_report` returns. Every function
 * is pure and works on ISO dates, so time zones never move a day. */

export const spendingPresets = [
  { id: 'month', label: 'This month' },
  { id: 'last-month', label: 'Last month' },
  { id: '30', label: 'Last 30 days' },
  { id: '90', label: 'Last 90 days' },
  { id: '180', label: 'Last 180 days' },
] as const
export type SpendingPreset = (typeof spendingPresets)[number]['id']
export type SpendingRange = DateRange & { preset: SpendingPreset | 'custom' }

const DAY_MS = 86_400_000
const utc = (date: string) => Date.parse(`${date}T00:00:00Z`)
const isoOf = (time: number) => new Date(time).toISOString().slice(0, 10)
export const shiftDays = (date: string, days: number) => isoOf(utc(date) + days * DAY_MS)

export function presetRange(preset: SpendingPreset, today: string): SpendingRange {
  if (preset === 'month') return { preset, ...monthToDateWindows(today).current }
  if (preset === 'last-month') {
    const firstOfMonth = `${today.slice(0, 7)}-01`
    const to = shiftDays(firstOfMonth, -1)
    return { preset, from: `${to.slice(0, 7)}-01`, to }
  }
  return { preset, from: shiftDays(today, 1 - Number(preset)), to: today }
}

/** A range a link or a person chose: a preset when it is one, otherwise custom. */
export function rangeFor(from: string, to: string, today: string): SpendingRange {
  const preset = spendingPresets.find(({ id }) => {
    const range = presetRange(id, today)
    return range.from === from && range.to === to
  })
  return preset ? presetRange(preset.id, today) : { preset: 'custom', from, to }
}

/** Why a custom range can't be applied, or null when it can. */
export function customRangeError(from: string, to: string, earliest: string, today: string): string | null {
  if (!from || !to) return 'Choose both dates.'
  if (from > to) return 'The start date must be on or before the end date.'
  if (from < earliest || to > today) return 'Choose dates within the last 12 months, up to today.'
  return null
}

export type SpendingComparisonWindow = DateRange & { basis: 'same-days-last-month' | 'previous-span' }

/**
 * This month compares with the same days last month, as the Overview does.
 * Every other range compares with the span of equal length just before it.
 */
export function comparisonWindow(range: SpendingRange): SpendingComparisonWindow {
  if (range.preset === 'month') return { basis: 'same-days-last-month', ...monthToDateWindows(range.to).prior }
  return { basis: 'previous-span', ...previousPeriodRange(range.from, range.to) }
}

export type DayTotal = { bucket: string; gross_cents: number }
export type SpendingBucket = DateRange & { cents: number; full: boolean }

/** Days up to 35 days, then seven-day spans from the range's first day; the last span may be short. */
export function spendingBuckets(days: readonly DayTotal[], range: DateRange): SpendingBucket[] {
  const length = inclusiveDayCount(range.from, range.to)
  const width = length <= 35 ? 1 : 7
  const buckets: SpendingBucket[] = []
  for (let start = 0; start < length; start += width) {
    const end = Math.min(length, start + width) - 1
    buckets.push({ from: shiftDays(range.from, start), to: shiftDays(range.from, end), cents: 0, full: end - start + 1 === width })
  }
  for (const day of days) {
    const offset = Math.round((utc(day.bucket) - utc(range.from)) / DAY_MS)
    if (offset >= 0 && offset < length) buckets[Math.floor(offset / width)].cents += day.gross_cents
  }
  return buckets
}

/** The average of whole buckets, so a short last week doesn't pull the line down. */
export function bucketAverage(buckets: readonly SpendingBucket[]): number {
  const whole = buckets.filter(bucket => bucket.full)
  return whole.length ? Math.round(whole.reduce((sum, bucket) => sum + bucket.cents, 0) / whole.length) : 0
}

export const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export type WeekdayAverage = { weekday: (typeof weekdayNames)[number]; cents: number; days: number }

/** Average spend on each weekday, Monday first, over every day in the range. */
export function weekdayAverages(days: readonly DayTotal[], range: DateRange): WeekdayAverage[] {
  const totals = weekdayNames.map(weekday => ({ weekday, total: 0, days: 0 }))
  for (const day of days) {
    if (day.bucket < range.from || day.bucket > range.to) continue
    const slot = totals[(new Date(utc(day.bucket)).getUTCDay() + 6) % 7]
    slot.total += day.gross_cents
    slot.days++
  }
  return totals.map(({ weekday, total, days }) => ({ weekday, days, cents: days ? Math.round(total / days) : 0 }))
}

/** The weekday with the highest average, and how far it sits above the daily average in whole percent. */
export function busiestWeekday(averages: readonly WeekdayAverage[], dailyAverage: number) {
  const top = averages.reduce<WeekdayAverage | null>((best, day) => day.cents > (best?.cents ?? 0) ? day : best, null)
  if (!top) return null
  return { ...top, abovePct: dailyAverage > 0 ? Math.round((top.cents / dailyAverage - 1) * 100) : null }
}

type Flow = {
  periods: { current: { gross_cents: number; expense_attention_count: number } }
  categories: readonly { period: string; category: string; gross_cents: number; expense_count: number }[]
}

/**
 * The hero and category figures for a range against its comparison window.
 * The totals follow a focused category, because `cash_flow_report` filters its
 * periods by `p_categories`; the category rows always cover every category.
 */
export function spendingSummary(current: Flow, comparison: Flow, range: DateRange, focus: string | null) {
  const days = inclusiveDayCount(range.from, range.to)
  const { spent, priorSpent, changePct, dailyAverage, categories } = spendingComparison(current, comparison, days)
  const count = current.categories.reduce((sum, facet) =>
    facet.period === 'current' && (!focus || facet.category === focus) ? sum + facet.expense_count : sum, 0)
  return { spent, compared: priorSpent, changePct, dailyAverage, days, count, categories }
}
export type SpendingSummary = ReturnType<typeof spendingSummary>
