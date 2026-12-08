import type { Request } from '@playwright/test'

/*
 * Fictional recurring charges for the Console Recurring tab. The fixture clock
 * reads 22 November 2026. Add them to a suite through `signInForConsole`'s
 * reply override, so other suites keep their own recurrence data.
 */
export const recurringAccounts = {
  everyday: '64ddbad1-3d5b-4840-a2c7-30192dc77993',
  savings: '2b36ecb2-2ade-4b81-b26a-cb73d95d829b',
}

type Line = [merchant: string, category: string, subcategory: string, account: keyof typeof recurringAccounts]
const months = (from: number, to: number, day: string) =>
  Array.from({ length: to - from + 1 }, (_, i) => `2026-${String(from + i).padStart(2, '0')}-${day}`)
const weeks = (from: string, count: number) =>
  Array.from({ length: count }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 7 * 86_400_000).toISOString().slice(0, 10))

function lines([merchant, category, subcategory, account]: Line, dates: string[], cents: (i: number) => number) {
  return dates.map((date, i) => ({
    parent_id: `fixture-recurring-${merchant.toLowerCase().replaceAll(' ', '-')}-${i}`, allocation_id: null, position: 0,
    account_id: recurringAccounts[account], date, merchant, merchant_key: merchant.toLowerCase(),
    category, subcategory, amount: -cents(i), kind: 'expense',
  }))
}

export const recurringLines = [
  ...lines(['Harbour Lettings', 'Home', 'Rent', 'everyday'], months(1, 11, '01'), () => 185_000),
  // Steps from $16.99 to $18.99 in September, so the price notice and badge appear.
  ...lines(['Streamly', 'Lifestyle', 'Streaming', 'everyday'], months(2, 11, '14'), i => i < 7 ? 1_699 : 1_899),
  ...lines(['Northwind Internet', 'Bills & utilities', 'Internet', 'everyday'], months(2, 11, '20'), () => 8_900),
  ...lines(['Cloud Notes', 'Lifestyle', 'Software & digital services', 'savings'], months(3, 11, '05'), () => 499),
  ...lines(['Peak Fitness', 'Health & wellbeing', 'Fitness', 'everyday'], weeks('2026-08-03', 16), () => 1_850),
  ...lines(['Metro Card', 'Transport', 'Public transport', 'everyday'], months(4, 11, '12'), i => [5_000, 5_200, 4_900, 5_100][i % 4]),
  // Stopped in June, so it shows as dormant.
  ...lines(['Old Phone Co', 'Bills & utilities', 'Mobile', 'everyday'], months(2, 6, '10'), () => 4_500),
  // Two yearly charges: a possible annual commitment, not yet counted.
  ...lines(['Domain Renewals', 'Financial & admin', 'Government charges', 'everyday'], ['2025-03-02', '2026-03-01'], () => 2_400),
]

/** The person stopped tracking Cloud Notes, so it moves out of the totals. */
export const recurringOverrides = [{
  id: 'fixture-override-cloud-notes', merchant_key: 'cloud notes', account_id: recurringAccounts.savings, state: 'stopped',
  cadence_override: null, expected_amount_override: null, next_expected_override: null, reminder_days_before: null,
}]

/** Adds the recurring lines to the recurrence read, and the stopped override. Returns undefined for every other read. */
export function recurringReply(resource: string, request: Request, fallback: unknown) {
  if (resource === 'recurring_series_overrides') return { json: recurringOverrides }
  if (resource === 'reporting_transaction_lines' && new URL(request.url()).searchParams.get('select')?.includes('allocation_id,position')) {
    return { json: [...(fallback as { date: string }[]), ...recurringLines].sort((a, b) => b.date.localeCompare(a.date)) }
  }
  return undefined
}
