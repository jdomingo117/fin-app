import { CADENCE_PER_MONTH } from './cadence'
import { daysUntil, planBills } from './consolePlan'
import type { DateRange } from './overview'
import { shiftedDay } from './recurrenceScope'
import { nextChargeDate, type Recurring, type Series } from './recurring'

/* Console Recurring derivations. Money is integer cents. Charges are positive
 * magnitudes, as `Series.charges` stores them. Every function is pure and works
 * on ISO dates. */

export const recurringTypes = ['Housing', 'Bills', 'Subscriptions', 'Transport'] as const
export type RecurringType = (typeof recurringTypes)[number]

const subscriptionSubcategories = new Set(['Streaming', 'Software & digital services', 'Memberships', 'Gaming'])

/** Home is housing, Transport is transport, digital services are subscriptions, and every other charge is a bill. */
export function recurringType({ cat, subcat }: Pick<Series, 'cat' | 'subcat'>): RecurringType {
  if (cat === 'Home') return 'Housing'
  if (cat === 'Transport') return 'Transport'
  if (cat === 'Lifestyle' && subscriptionSubcategories.has(subcat)) return 'Subscriptions'
  return 'Bills'
}

export type RecurringScope = Pick<Recurring, 'series' | 'active' | 'dormant' | 'untracked' | 'candidates'>

/** The recurring read narrowed to the chosen accounts. Null keeps every account. */
export function scopeRecurring(recurring: RecurringScope, accountIds: readonly string[] | null): RecurringScope {
  if (!accountIds) return recurring
  const keep = new Set(accountIds)
  const within = <T extends { accountId: string }>(rows: T[]) => rows.filter(row => keep.has(row.accountId))
  return {
    series: within(recurring.series), active: within(recurring.active), dormant: within(recurring.dormant),
    untracked: within(recurring.untracked), candidates: within(recurring.candidates),
  }
}

export const RECURRING_HORIZON_DAYS = 30

export type ProjectedCharge = { date: string; series: Series; cents: number; type: RecurringType; estimated: boolean }

/**
 * Every charge the active series are expected to make from today through the
 * horizon, soonest first and larger first on a shared day. Each series starts
 * at its next expected date, which honours a saved override, and steps by its
 * cadence. A next date already passed moves forward one cycle at a time.
 */
export function projectedCharges(active: Series[], today: string, days = RECURRING_HORIZON_DAYS): ProjectedCharge[] {
  const until = shiftedDay(today, days - 1)
  const charges: ProjectedCharge[] = []
  for (const series of planBills(active, today, days).upcoming) {
    let date = series.nextExpected
    for (let step = 0; step < 400 && date < today; step++) date = nextChargeDate(date, series.cadence)
    for (let step = 0; step < 64 && date <= until; step++) {
      charges.push({ date, series, cents: series.expected, type: recurringType(series), estimated: series.kind === 'variable' })
      date = nextChargeDate(date, series.cadence)
    }
  }
  return charges.sort((a, b) => a.date.localeCompare(b.date) || b.cents - a.cents || a.series.label.localeCompare(b.series.label))
}

const monthlyCents = (rows: readonly Series[]) => Math.round(rows.reduce((sum, series) => sum + series.monthly, 0))

/** The hero figures: monthly equivalent, due over the horizon, subscriptions, and what was paid in the range. */
export function recurringSummary(scope: RecurringScope, charges: readonly ProjectedCharge[], range: DateRange) {
  const subscriptions = scope.active.filter(series => recurringType(series) === 'Subscriptions')
  let paid = 0
  for (const series of scope.series) {
    for (const charge of series.charges) if (charge.date >= range.from && charge.date <= range.to) paid += charge.amount
  }
  return {
    monthly: monthlyCents(scope.active),
    dueCents: charges.reduce((sum, charge) => sum + charge.cents, 0),
    dueCount: charges.length,
    subscriptions: subscriptions.length,
    subscriptionsMonthly: monthlyCents(subscriptions),
    paid,
  }
}
export type RecurringSummary = ReturnType<typeof recurringSummary>

export type RecurringMonth = { month: string; total: number; byType: Record<RecurringType, number>; current: boolean }

/** What the series charged in each of the last `months` calendar months, this month included, split by type. */
export function recurringByMonth(series: readonly Series[], today: string, months = 6): RecurringMonth[] {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7)) - 1
  const rows: RecurringMonth[] = Array.from({ length: months }, (_, i) => {
    const date = new Date(Date.UTC(year, month - (months - 1 - i), 1)).toISOString().slice(0, 10)
    return { month: date, total: 0, current: i === months - 1,
      byType: { Housing: 0, Bills: 0, Subscriptions: 0, Transport: 0 } }
  })
  const slot = new Map(rows.map(row => [row.month.slice(0, 7), row]))
  for (const item of series) {
    const type = recurringType(item)
    for (const charge of item.charges) {
      const row = charge.date <= today ? slot.get(charge.date.slice(0, 7)) : undefined
      if (!row) continue
      row.total += charge.amount
      row.byType[type] += charge.amount
    }
  }
  return rows
}

export type PriceStep = { from: number; to: number; since: string }

/**
 * A fixed charge that moved to a new price: the latest run of equal charges
 * differs from at least two equal charges before it. The detector's own step,
 * found when a larger rise made the run look variable, is used when present.
 */
export function priceStep(series: Series): PriceStep | null {
  if (series.priceChange) {
    const { from, to, date } = series.priceChange
    return { from: Math.round(from), to: Math.round(to), since: date }
  }
  if (series.kind !== 'fixed') return null
  const amounts = series.charges.map(charge => charge.amount)
  let start = amounts.length - 1
  while (start > 0 && amounts[start - 1] === amounts[start]) start--
  if (start < 2 || amounts[start - 1] !== amounts[start - 2]) return null
  return { from: amounts[start - 1], to: amounts[start], since: series.charges[start].date }
}

export type PriceNotice = PriceStep & { series: Series; change: number; yearly: number }

/** The most recent price step on an active series, with the change per charge and its yearly effect at the series' cadence. */
export function priceNotice(active: readonly Series[]): PriceNotice | null {
  let latest: PriceNotice | null = null
  for (const series of active) {
    const step = series.status === 'active' ? priceStep(series) : null
    if (!step || (latest && latest.since >= step.since)) continue
    const change = step.to - step.from
    latest = { ...step, series, change, yearly: Math.round(change * CADENCE_PER_MONTH[series.cadence] * 12) }
  }
  return latest
}

/** A reminder the person asked for is due once the next charge is within their chosen number of days. */
export function reminderDue(series: Series, today: string) {
  if (series.status !== 'active' || series.reminderDaysBefore === null) return false
  const days = daysUntil(series.nextExpected, today)
  return days >= 0 && days <= series.reminderDaysBefore
}

/** The last six charges, oldest first, for a row's sparkline. */
export const recentCharges = (series: Series) => series.charges.slice(-6).map(charge => charge.amount)
