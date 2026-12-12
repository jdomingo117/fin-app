import { addDays, remainingDays } from './budget'
import type { BudgetPresentation } from './budgetPresentation'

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
