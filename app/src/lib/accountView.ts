import type { Account } from '../data'
import { addDays, iso } from './period'

/** How the Accounts hub treats an account. Liquid and Savings hold cash; Debt and Loan are owed like a card, without a limit. */
export type AccountKind = 'cash' | 'savings' | 'credit' | 'debt' | 'invest'

const kinds: Record<Account['type'], AccountKind> = {
  Liquid: 'cash', Savings: 'savings', 'Credit Card': 'credit', Debt: 'debt', Loan: 'debt', Invest: 'invest',
}
const typeLabels: Record<Account['type'], string> = {
  Liquid: 'Transaction account', Savings: 'Savings account', 'Credit Card': 'Credit card',
  Debt: 'Debt', Loan: 'Loan', Invest: 'Investment account',
}

export const accountKind = (type: Account['type']) => kinds[type]

const kindOrder: readonly AccountKind[] = ['cash', 'savings', 'credit', 'debt', 'invest']

/** Everyday accounts first, then savings, cards, loans and debts, and investments, by name within each. */
export function orderAccounts<T extends Pick<Account, 'type' | 'name'>>(accounts: readonly T[]): T[] {
  return [...accounts].sort((a, b) => kindOrder.indexOf(accountKind(a.type)) - kindOrder.indexOf(accountKind(b.type))
    || a.name.localeCompare(b.name))
}
export const accountTypeLabel = (type: Account['type']) => typeLabels[type]

/** The 30 days ending today, the same window the Overview's 30-day movement uses. */
export function thirtyDayWindow(today: string) {
  return { from: iso(addDays(new Date(`${today}T00:00:00`), -29)), to: today }
}

type FlowPeriod = { earned_cents: number; gross_cents: number }
export type ThirtyDays = { incomeCents: number; spendingCents: number; netCents: number }

/**
 * Income and spending of one account from a cash-flow period. Spending is the gross outflow,
 * as Spending and the Overview count it. Transfers are outside the report, so these are not
 * every movement of the balance.
 */
export function thirtyDayFlow(period: FlowPeriod): ThirtyDays {
  return { incomeCents: period.earned_cents, spendingCents: period.gross_cents, netCents: period.earned_cents - period.gross_cents }
}

/** What an account owes as a positive figure. Stored balances stay signed; this is for display only. */
export const owedCents = (balance: number) => Math.max(0, -balance)

export type CreditMeter = { owedCents: number; limitCents: number; availableCents: number; percent: number }

/** Credit used against the limit, or null without a usable limit. A card in credit has more available than its limit. */
export function creditMeter(balance: number, limit: number | undefined): CreditMeter | null {
  if (!limit || limit <= 0) return null
  const owed = owedCents(balance)
  return { owedCents: owed, limitCents: limit, availableCents: limit + balance, percent: Math.round(owed / limit * 100) }
}

export type AccountFact = { label: string; cents: number; signed?: boolean } | { label: string; text: string }
export type AccountFacts = { title: string; facts: AccountFact[]; meter: CreditMeter | null }

/** The figures the facts module shows for each kind of account. Investments have their own module. */
export function accountFacts(account: Pick<Account, 'type' | 'balance' | 'credit_limit'>, flow: ThirtyDays | undefined): AccountFacts | null {
  const kind = accountKind(account.type)
  if (kind === 'invest') return null
  const recent: AccountFact[] = flow ? [
    { label: 'Income · last 30 days', cents: flow.incomeCents, signed: true },
    { label: 'Spending · last 30 days', cents: -flow.spendingCents, signed: true },
  ] : []
  if (kind === 'cash' || kind === 'savings') return { title: 'Last 30 days', facts: recent, meter: null }
  const owed: AccountFact = { label: 'Amount owed', cents: owedCents(account.balance) }
  if (kind === 'debt') return { title: 'Amount owed', facts: [owed, ...recent], meter: null }
  const meter = creditMeter(account.balance, account.credit_limit)
  return {
    title: 'Credit used',
    facts: meter ? [owed, { label: 'Available credit', cents: meter.availableCents }, { label: 'Credit limit', cents: meter.limitCents }]
      : [owed, { label: 'Credit limit', text: 'Not set' }],
    meter,
  }
}

export const balanceRanges = [
  { value: '3M', label: '3M', months: 3, description: 'Last 3 months' },
  { value: '6M', label: '6M', months: 6, description: 'Last 6 months' },
  { value: '12M', label: '12M', months: 12, description: 'Last 12 months' },
] as const
export type BalanceRange = (typeof balanceRanges)[number]['value']

/** The latest months for a range, from monthly closing balances in date order. */
export function sliceMonths<T>(months: readonly T[], range: BalanceRange): T[] {
  const count = balanceRanges.find(item => item.value === range)!.months
  return months.slice(-count)
}

export type DayGroup<T> = { date: string; netCents: number; rows: T[] }

/** Consecutive rows that share a date, with each day's net. Rows arrive sorted by date, newest first. */
export function dayGroups<T extends { date: string; amount: number }>(rows: readonly T[]): DayGroup<T>[] {
  const groups: DayGroup<T>[] = []
  for (const row of rows) {
    const last = groups.at(-1)
    if (last?.date === row.date) {
      last.rows.push(row)
      last.netCents += row.amount
    } else groups.push({ date: row.date, netCents: row.amount, rows: [row] })
  }
  return groups
}

export type FlowMonth = { month: string; inCents: number; outCents: number; netCents: number }
export type MoneyInOut = { title: string; inLabel: string; outLabel: string; months: FlowMonth[] }
type ObservedMonth = { month: string; observed_in_cents: number; observed_out_cents: number }

/**
 * Six months of every movement in and out of a cash or savings account, transfers included.
 * Out is positive here. The cash metric counts only Liquid and Savings accounts, so cards,
 * loans and debts would always read zero: they get null and the module is hidden.
 */
export function moneyInOut(type: Account['type'], months: readonly ObservedMonth[]): MoneyInOut | null {
  const kind = accountKind(type)
  if (kind !== 'cash' && kind !== 'savings') return null
  const rows = months.slice(-6).map(({ month, observed_in_cents: inCents, observed_out_cents }) =>
    ({ month, inCents, outCents: -observed_out_cents, netCents: inCents + observed_out_cents }))
  return kind === 'savings'
    ? { title: 'Deposits and withdrawals', inLabel: 'Deposits and interest', outLabel: 'Withdrawals', months: rows }
    : { title: 'Money in and out', inLabel: 'Money in', outLabel: 'Money out', months: rows }
}

/** One category's share of an account's spending. `category` is null for the rest, shown as Other. */
export type CategoryShare = { category: string | null; cents: number; percent: number; width: number }
type SpendFacet = { period: 'current' | 'prior'; category: string; gross_cents: number }

/** Spending by category from an account's flow facets, largest first: six named, then the rest as Other. Width is against the largest. */
export function whereItWent(facets: readonly SpendFacet[], named = 6): CategoryShare[] {
  const totals = new Map<string, number>()
  for (const facet of facets) {
    if (facet.period === 'current' && facet.gross_cents > 0) totals.set(facet.category, (totals.get(facet.category) ?? 0) + facet.gross_cents)
  }
  const sorted = [...totals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const rest = sorted.slice(named).reduce((sum, [, cents]) => sum + cents, 0)
  const rows: [string | null, number][] = [...sorted.slice(0, named), ...(rest > 0 ? [[null, rest] as [null, number]] : [])]
  const total = rows.reduce((sum, [, cents]) => sum + cents, 0)
  const largest = Math.max(0, ...rows.map(([, cents]) => cents))
  return rows.map(([category, cents]) => ({ category, cents, percent: Math.round(cents / total * 100), width: cents / largest * 100 }))
}

export type DayPage<T> = { days: DayGroup<T>[]; next: { date: string; id: string } | null; continues: boolean }

/**
 * A page of rows as whole days, so each day's net covers the whole day. When more rows follow,
 * the last day is held back to start the next page, unless it is the page's only day; then it
 * `continues` there and its net covers only these rows.
 */
export function pageDays<T extends { id: string; date: string; amount: number }>(rows: readonly T[], hasMore: boolean): DayPage<T> {
  const days = dayGroups(rows)
  if (!hasMore || !days.length) return { days, next: null, continues: false }
  const kept = days.length > 1 ? days.slice(0, -1) : days
  const last = kept.at(-1)!.rows.at(-1)!
  return { days: kept, next: { date: last.date, id: last.id }, continues: kept.length === days.length }
}
