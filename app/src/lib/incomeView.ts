import type { DateRange } from './overview'
import { bucketAverage, spendingBuckets, type SpendingBucket } from './spending'

/* Console Income derivations. Money is integer cents. Income is `cash_flow_report`'s
 * `earned_cents`: settled inflows whose kind is income, so transfers, refunds and
 * reimbursements never count. Net spending is `expense_cents`, spending less refunds. */

type Totals = { earned_cents: number; expense_cents: number }
type Facet = {
  period: string; category: string; earned_cents: number; deposit_count: number
  largest_deposit_cents: number; latest_deposit: string | null
}
type Flow = { periods: { current: Totals }; categories: readonly Facet[] }

/** The hero label while a category is focused: "Salary income", but "Income" for a category already named for income. */
export const focusLabel = (name: string) => /\bincome$/i.test(name) ? name : `${name} income`

/**
 * The hero figures for a range against its comparison window. `cash_flow_report`
 * filters its totals by a focused category, so net spending would read as the
 * category's own spending; the page leaves it out while a category is focused.
 */
export function incomeSummary(current: Flow, comparison: Flow, focus: string | null) {
  const earned = current.periods.current.earned_cents
  const compared = comparison.periods.current.earned_cents
  const netSpending = current.periods.current.expense_cents
  const left = earned - netSpending
  const payments = current.categories.reduce((sum, facet) =>
    facet.period === 'current' && (!focus || facet.category === focus) ? sum + facet.deposit_count : sum, 0)
  return {
    earned, compared, payments,
    changePct: compared > 0 ? Math.round((earned - compared) * 100 / compared) : null,
    balance: focus ? null : { netSpending, left, keptPct: earned > 0 ? Math.round(left * 100 / earned) : null },
  }
}
export type IncomeSummary = ReturnType<typeof incomeSummary>

export type IncomeCategory = {
  category: string; cents: number; prior: number; delta: number
  payments: number; largest: number; latest: string | null
}

/** Income by category, subcategories summed, against the comparison window. Largest first. */
export function incomeCategories(current: Flow, comparison: Flow): IncomeCategory[] {
  const rows = new Map<string, IncomeCategory>()
  const row = (category: string) => {
    const key = category || 'Other'
    let found = rows.get(key)
    if (!found) rows.set(key, found = { category: key, cents: 0, prior: 0, delta: 0, payments: 0, largest: 0, latest: null })
    return found
  }
  for (const facet of current.categories) {
    if (facet.period !== 'current' || !facet.earned_cents) continue
    const found = row(facet.category)
    found.cents += facet.earned_cents
    found.payments += facet.deposit_count
    found.largest = Math.max(found.largest, facet.largest_deposit_cents)
    if (facet.latest_deposit && (!found.latest || facet.latest_deposit > found.latest)) found.latest = facet.latest_deposit
  }
  for (const facet of comparison.categories) {
    if (facet.period === 'current' && facet.earned_cents) row(facet.category).prior += facet.earned_cents
  }
  return [...rows.values()].map(found => ({ ...found, delta: found.cents - found.prior }))
    .sort((a, b) => b.cents - a.cents || b.prior - a.prior || a.category.localeCompare(b.category))
}

type DayIncome = { bucket: string; earned_cents: number }
export type IncomeBucket = SpendingBucket & { total: number }

/**
 * Income by day up to 35 days, then by seven-day span from the range's first day,
 * as Spending buckets it. Each bucket carries the running total to its last day.
 */
export function incomePace(days: readonly DayIncome[], range: DateRange) {
  const buckets = spendingBuckets(days.map(day => ({ bucket: day.bucket, gross_cents: day.earned_cents })), range)
  let total = 0
  const running: IncomeBucket[] = buckets.map(bucket => ({ ...bucket, total: total += bucket.cents }))
  const peak = running.reduce<IncomeBucket | null>((best, bucket) => bucket.cents > (best?.cents ?? 0) ? bucket : best, null)
  return {
    buckets: running,
    weekly: buckets.length > 1 && buckets[0].from !== buckets[0].to,
    average: bucketAverage(buckets),
    peak,
    withIncome: buckets.filter(bucket => bucket.cents > 0).length,
  }
}
export type IncomePace = ReturnType<typeof incomePace>
