import { UNCATEGORIZED, type Account } from '../data'

/* Console Overview derivations. Money is integer cents, and a positive amount
 * is an inflow. Each function reads data a Dashboard report or the account
 * directory already holds, and returns undefined or null instead of a zero
 * when that data can't answer the question. */

export type DateRange = { from: string; to: string }
export type MonthValue = { month: string; value: number }
export type PortfolioTotals = {
  net_worth_cents: number; cash_asset_cents: number; investment_asset_cents: number; net_movement_30d_cents: number
}

const pad = (value: number) => String(value).padStart(2, '0')

/**
 * Month so far against the same days last month. A day past the end of last
 * month is clamped, so 31 March compares with 1 to 28 February.
 */
export function monthToDateWindows(today: string): { days: number; current: DateRange; prior: DateRange } {
  const [year, month, day] = today.split('-').map(Number)
  const priorYear = month === 1 ? year - 1 : year
  const priorMonth = month === 1 ? 12 : month - 1
  const priorLength = new Date(Date.UTC(priorYear, priorMonth, 0)).getUTCDate()
  return {
    days: day,
    current: { from: `${year}-${pad(month)}-01`, to: today },
    prior: { from: `${priorYear}-${pad(priorMonth)}-01`, to: `${priorYear}-${pad(priorMonth)}-${pad(Math.min(day, priorLength))}` },
  }
}

/**
 * The change since the end of last month: this month's history row minus last
 * month's. `net_worth_monthly` values its latest row at today's balances, so
 * this is the movement so far this month. Null when the history doesn't end
 * with this month and the month before it.
 */
export function monthChange(history: readonly MonthValue[], today: string): number | null {
  const [previous, latest] = history.slice(-2)
  if (!previous || !latest) return null
  const { current, prior } = monthToDateWindows(today)
  return latest.month === current.from && previous.month === prior.from ? latest.value - previous.value : null
}

export type OverviewChange = { basis: 'month' | '30 days'; cents: number | undefined }

/**
 * The Overview stat tiles. Liabilities are net worth less positive cash and
 * investment balances, exactly as `portfolio_summary` splits them, so they are
 * zero or negative. A history without this month falls back to the 30-day net
 * movement, named as such.
 */
export function overviewStats(summary: PortfolioTotals | null, history: readonly MonthValue[] | null, today: string) {
  const month = history ? monthChange(history, today) : undefined
  const change: OverviewChange = month === null
    ? { basis: '30 days', cents: summary?.net_movement_30d_cents }
    : { basis: 'month', cents: month }
  return {
    netWorth: summary?.net_worth_cents,
    change,
    cash: summary?.cash_asset_cents,
    liabilities: summary ? summary.net_worth_cents - summary.cash_asset_cents - summary.investment_asset_cents : undefined,
  }
}

const assetGroups = [
  { key: 'everyday', label: 'Everyday', type: 'Liquid' },
  { key: 'savings', label: 'Savings', type: 'Savings' },
  { key: 'investments', label: 'Investments', type: 'Invest' },
] as const satisfies readonly { key: string; label: string; type: Account['type'] }[]

export type AllocationKey = (typeof assetGroups)[number]['key']
export type AllocationGroup = { key: AllocationKey; label: string; cents: number; accountCount: number }

/**
 * Gross assets by account type, largest first. Only positive balances count,
 * as in `portfolio_summary`, and a group with nothing in it is left out.
 */
export function allocationGroups(accounts: readonly Pick<Account, 'type' | 'balance'>[]): AllocationGroup[] {
  return assetGroups.map(({ key, label, type }) => {
    const held = accounts.filter(account => account.type === type && account.balance > 0)
    return { key, label, cents: held.reduce((sum, account) => sum + account.balance, 0), accountCount: held.length }
  }).filter(group => group.cents > 0).sort((a, b) => b.cents - a.cents)
}

/** An account's share of gross assets, or null when it isn't a positive asset balance. */
export function assetShare(account: Pick<Account, 'type' | 'balance'>, grossCents: number): number | null {
  const asset = assetGroups.some(group => group.type === account.type)
  return asset && account.balance > 0 && grossCents > 0 ? account.balance / grossCents : null
}

type FlowFacts = {
  periods: { current: { gross_cents: number; expense_attention_count: number } }
  categories: readonly { period: string; category: string; gross_cents: number }[]
}
export type CategoryComparison = { category: string; current: number; prior: number; delta: number }

function categoryTotals(flow: FlowFacts) {
  const totals = new Map<string, number>()
  for (const facet of flow.categories) {
    if (facet.period === 'current' && facet.gross_cents) totals.set(facet.category, (totals.get(facet.category) ?? 0) + facet.gross_cents)
  }
  return totals
}

/**
 * Settled outflow this month so far against the same days last month, from the
 * `current` facets of two `cash_flow_report` reads. Categories run largest
 * first by this month. With no spending last month there is nothing to compare,
 * so the change and the biggest drop and rise are null. Uncategorised spending
 * moves as rows are classified, not as spending changes, so it is never the
 * biggest drop or rise.
 */
export function spendingComparison(current: FlowFacts, prior: FlowFacts, days: number) {
  const now = categoryTotals(current)
  const before = categoryTotals(prior)
  const categories: CategoryComparison[] = [...new Set([...now.keys(), ...before.keys()])].map(category => {
    const amount = now.get(category) ?? 0
    const previous = before.get(category) ?? 0
    return { category, current: amount, prior: previous, delta: amount - previous }
  }).sort((a, b) => b.current - a.current || b.prior - a.prior || a.category.localeCompare(b.category))
  const spent = current.periods.current.gross_cents
  const priorSpent = prior.periods.current.gross_cents
  const compared = priorSpent > 0
  let biggestDrop: CategoryComparison | null = null
  let biggestRise: CategoryComparison | null = null
  if (compared) for (const change of categories) {
    if (change.category === UNCATEGORIZED) continue
    if (change.delta < 0 && (!biggestDrop || change.delta < biggestDrop.delta)) biggestDrop = change
    if (change.delta > 0 && (!biggestRise || change.delta > biggestRise.delta)) biggestRise = change
  }
  return {
    spent, priorSpent, days,
    dailyAverage: Math.round(spent / days),
    changePct: compared ? Math.round((spent - priorSpent) * 100 / priorSpent) : null,
    categories, biggestDrop, biggestRise,
    reviewCount: current.periods.current.expense_attention_count,
  }
}
export type SpendingComparison = ReturnType<typeof spendingComparison>
