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

/**
 * A monotone cubic (Fritsch-Carlson) through the points. Between two points the
 * curve stays within their values, so it never draws a balance that wasn't held.
 */
export function monotonePath(points: readonly (readonly [number, number])[]): string {
  const n = points.length
  if (!n) return ''
  const at = ([x, y]: readonly [number, number]) => `${+x.toFixed(2)} ${+y.toFixed(2)}`
  if (n === 1) return `M${at(points[0])}`
  const dx: number[] = []
  const slope: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1][0] - points[i][0]
    slope[i] = (points[i + 1][1] - points[i][1]) / dx[i]
  }
  const tangent = points.map((_, i) => i === 0 ? slope[0] : i === n - 1 ? slope[n - 2]
    : slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2)
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      tangent[i] = tangent[i + 1] = 0
      continue
    }
    const a = tangent[i] / slope[i]
    const b = tangent[i + 1] / slope[i]
    const h = a * a + b * b
    if (h > 9) {
      const k = 3 / Math.sqrt(h)
      tangent[i] = k * a * slope[i]
      tangent[i + 1] = k * b * slope[i]
    }
  }
  let d = `M${at(points[0])}`
  for (let i = 0; i < n - 1; i++) {
    const third = dx[i] / 3
    const [x0, y0] = points[i]
    const [x1, y1] = points[i + 1]
    d += ` C${at([x0 + third, y0 + tangent[i] * third])} ${at([x1 - third, y1 - tangent[i + 1] * third])} ${at([x1, y1])}`
  }
  return d
}

export type NetWorthMode = 'line' | 'bar'
export type NetWorthAxis = { min: number; max: number; ticks: number[] }

const mantissas = [1, 2, 2.5, 5, 10]
function niceStep(raw: number) {
  const decade = 10 ** Math.floor(Math.log10(Math.max(1, raw)))
  return Math.max(1, mantissas.find(mantissa => mantissa * decade >= raw)! * decade)
}

/**
 * The net-worth value axis, on evenly spaced round ticks. Bars start at zero so
 * their lengths compare. The line pads its own range so a small change stays
 * legible, and never crosses zero unless the values do.
 */
export function netWorthAxis(values: readonly number[], mode: NetWorthMode): NetWorthAxis {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = high - low || Math.max(Math.abs(high) / 10, 10_000)
  const bar = mode === 'bar'
  const step = bar ? niceStep((Math.max(0, high) - Math.min(0, low) || 10_000) / 4) : niceStep(span * 1.3 / 4)
  let min = Math.floor((bar ? Math.min(0, low) : low - span * .15) / step) * step
  const max = Math.ceil((bar ? Math.max(0, high) : high + span * .15) / step) * step
  if (low >= 0 && min < 0) min = 0
  const ticks: number[] = []
  for (let tick = min; tick <= max; tick += step) ticks.push(tick)
  return { min, max, ticks }
}
