import { addDays, remainingDays } from './budget'
import { categoryDisplayName } from '../data'
import type { BudgetPresentation, BudgetValue } from './budgetPresentation'
import { categoryProgress } from './consoleHome'
import { forecastReason, type SpendingForecast } from './budgetForecast'

/* Console Budget derivations. Every figure comes from `budgetPresentation`
 * and keeps its qualification. Nothing here reads, writes or keeps time. */

type Period = NonNullable<BudgetPresentation['period']>

/** A Budget date in the en-AU style the Budget pages use: "1 Nov 2026", or "November 2026" for a month. */
export function budgetDate(date: string, monthOnly = false) {
  try {
    return new Intl.DateTimeFormat('en-AU', { ...(monthOnly ? {} : { day: 'numeric' as const }), month: monthOnly ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(`${date}T00:00:00Z`))
  } catch { return date }
}

/**
 * Days after the server's local date that are still in the period, the count
 * the hero, the sheet and the forecast use. Null outside a current period.
 */
export function daysAfterToday(p: Pick<BudgetPresentation, 'phase' | 'period'>): number | null {
  const period = p.period
  if (p.phase !== 'current' || !period?.asOf || (period.frequency !== 'monthly' && period.frequency !== 'fortnightly')) return null
  try {
    return remainingDays({ start: period.start, end: period.endExclusive, timezone: period.timezone, frequency: period.frequency, transition: period.transition }, period.asOf)
  } catch { return null }
}

/** "November 2026" for a calendar month, otherwise "1 Nov 2026 – 14 Nov 2026". */
export function periodDates(period: Period) {
  return period.start.endsWith('-01') && period.endExclusive.endsWith('-01')
    ? budgetDate(period.start, true) : `${budgetDate(period.start)} – ${budgetDate(addDays(period.endExclusive, -1))}`
}

/** The hub's period line: the dates and where today sits in them. */
export function periodLine(p: Pick<BudgetPresentation, 'phase' | 'period'>) {
  if (!p.period) return 'Spending plan'
  const days = daysAfterToday(p)
  const when = days === 0 ? 'Last day of the period' : days !== null ? `${days} ${days === 1 ? 'day' : 'days'} left after today`
    : p.phase === 'past' ? 'Completed period' : p.phase === 'future' ? 'Future plan' : 'Saved budget'
  return `${periodDates(p.period)} · ${when}`
}

/**
 * D11: what is left for everyday spending, spread over the days after today.
 * Rounded down to a whole cent so it never overstates the room left.
 */
export type DailyAllowance =
  | { kind: 'per-day'; cents: number; days: number }
  | { kind: 'last-day' }
  | { kind: 'over' }
  | { kind: 'none'; text: 'Unavailable' | 'Period ended' | 'Not started' }

export function dailyAllowance(p: Pick<BudgetPresentation, 'phase' | 'period' | 'everyday'>): DailyAllowance {
  if (p.phase === 'past') return { kind: 'none', text: 'Period ended' }
  if (p.phase === 'future') return { kind: 'none', text: 'Not started' }
  const remaining = p.everyday.remaining
  const days = daysAfterToday(p)
  if (remaining.availability !== 'known' || days === null) return { kind: 'none', text: 'Unavailable' }
  if (remaining.cents < 0) return { kind: 'over' }
  if (days === 0) return { kind: 'last-day' }
  return { kind: 'per-day', cents: Math.floor(remaining.cents / days), days }
}

/** What the everyday figure is called: what is left while a budget runs, and what went unspent once it has ended. */
export function everydayLabel(phase: BudgetPresentation['phase'], remaining: number | undefined) {
  const over = remaining !== undefined && remaining < 0
  if (phase === 'past') return over ? 'Went over the everyday plan' : 'Left unspent'
  return over ? 'Over the everyday plan' : 'Left for everyday spending'
}

/** The hero's figures: what is left, what is spent and the daily allowance, each as a value or text. */
export function heroFigures(p: BudgetPresentation, behindAccounts = 0) {
  const { remaining, spent } = p.everyday
  const cents = remaining.availability === 'known' ? remaining.cents : undefined
  const shortLabel = everydayLabel(p.phase, cents)
  return {
    label: shortLabel === 'Left for everyday spending' && behindAccounts ? 'Left for everyday spending, before missing activity' : shortLabel,
    shortLabel,
    remaining: remaining.availability === 'known' ? remaining.cents : undefined,
    spent: spent.availability === 'known' ? spent.cents : undefined,
    daily: dailyAllowance(p),
  }
}

/** How far to rely on the everyday balance, in the words the Budget hero has always used. */
export function heroQualification(p: BudgetPresentation, behindAccounts = 0) {
  const remaining = p.everyday.remaining
  return behindAccounts ? 'Based on recorded activity so far.'
    : remaining.freshness === 'stale' ? 'Previously loaded figures · finish the data check or check the saved result.'
    : remaining.availability === 'unavailable' ? 'The information needed for this balance is unavailable. Review the figures or refresh saved data.'
    : p.phase === 'future' ? 'Future plan · this allowance is provisional, with no completed activity yet.'
    : p.coverage === 'none' ? 'Planning room only · no account activity is included. Recorded spending is unavailable.'
    : p.coverage === 'partial' ? 'Known activity only · some account history is missing, so this may change.'
    : remaining.provisional ? 'Provisional budget balance · earlier activity and carry can still change.' : 'Based on your selected-account history.'
}

/** Whether the qualification is a caution rather than the plain basis. */
export function heroQualified(p: BudgetPresentation) {
  const remaining = p.everyday.remaining
  return remaining.freshness === 'stale' || remaining.availability === 'unavailable' || p.coverage === 'partial' || p.coverage === 'unknown'
}

export type BudgetCategoryRow = {
  id: string; name: string; planned: BudgetValue; spent: BudgetValue; remaining: BudgetValue; carry: BudgetValue
  progress?: number; over: boolean
}

/**
 * The everyday allowance as category rows: each category limit, then the rest of
 * everyday spending, or one row when the plan has no limits. None when the
 * category details are unavailable.
 */
export function budgetCategoryRows(p: Pick<BudgetPresentation, 'categoryMode' | 'categories' | 'other' | 'everyday'>): BudgetCategoryRow[] {
  const row = (id: string, name: string, { planned, spent, remaining, carry }: Pick<BudgetCategoryRow, 'planned' | 'spent' | 'remaining' | 'carry'>) =>
    ({ id, name, planned, spent, remaining, carry, ...categoryProgress(planned, spent) })
  if (p.categoryMode === 'unavailable') return []
  if (p.categoryMode === 'pool') return [row(p.everyday.id ?? 'everyday', 'Everyday spending', p.everyday)]
  return [...p.categories.map(category => row(category.id, categoryDisplayName(category.name), category)), row('other', 'Other everyday spending', p.other)]
}

export type ForecastLine =
  | { kind: 'estimate'; text: string; tone: 'plain' | 'warn' }
  | { kind: 'unavailable'; text: string; refresh: boolean }

/**
 * The everyday spending estimate as one sentence. `problem` is `forecastReadProblem`'s
 * answer for this read. Without `money`, as when balances are hidden, the sentence
 * names the direction and leaves the amounts out.
 */
export function forecastSentence(f: SpendingForecast | undefined, problem: string | null,
  { endExclusive, ready, money }: { endExclusive: string; ready: boolean; money?: (cents: number) => string }): ForecastLine {
  if (problem) return { kind: 'unavailable', refresh: true,
    text: !f && ready ? 'The saved budget didn’t include an estimate. Refresh to check again.' : problem }
  const flex = f!.flexible, projected = flex.projected_cents, plan = flex.allocation_cents
  if (!flex.available || projected === null || plan === null) return { kind: 'unavailable', refresh: false, text: forecastReason(flex.reason) }
  const by = budgetDate(addDays(endExclusive, -1)).replace(/ \d{4}$/, '')
  const difference = Math.abs(projected - plan)
  const direction = projected === plan ? 'right on' : projected > plan ? 'over' : 'under'
  const tone = flex.status === 'exceeded' || flex.status === 'likely_to_exceed' ? 'warn' : 'plain'
  if (!money) {
    const finish = `${f!.phase === 'future' ? 'This provisional plan expects everyday spending to finish' : 'At this pace, everyday spending finishes'} ${direction} your plan by ${by}.`
    return { kind: 'estimate', tone, text: flex.status === 'exceeded' ? `You’ve already spent more than your everyday plan. ${finish}` : finish }
  }
  const against = direction === 'right on' ? `right on your ${money(plan)} plan` : `${money(difference)} ${direction} your ${money(plan)} plan`
  if (f!.phase === 'future') return { kind: 'estimate', tone, text: `This provisional plan expects about ${money(projected)} of everyday spending by ${by}, ${against}.` }
  if (flex.status === 'exceeded') return { kind: 'estimate', tone, text: `You’ve already spent more than your ${money(plan)} plan. At this pace, everyday spending reaches about ${money(projected)} by ${by}.` }
  return { kind: 'estimate', tone, text: `At this pace, everyday spending reaches about ${money(projected)} by ${by}, ${against}.` }
}
