import type { Request } from '@playwright/test'

// Fictional accounts that only the Accounts suites add, so other suites keep their totals.
export const creditCard = { id: 'f2a7c9d4-1b3e-4c5a-8d6f-7e9a0b1c2d3e', name: 'Rewards card', type: 'Credit Card', balance: -240000,
  balance_source: 'manual', credit_limit: 800000 }
export const homeLoan = { id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', name: 'Home loan', type: 'Loan', balance: -32000000,
  balance_source: 'manual', credit_limit: null }
export const taxDebt = { id: 'd4e5f6a7-b8c9-4d0e-9f1a-2b3c4d5e6f70', name: 'Tax instalments', type: 'Debt', balance: -450000,
  balance_source: 'manual', credit_limit: null }
const everyday = '64ddbad1-3d5b-4840-a2c7-30192dc77993'
const identifiers = [
  { id: 'fixture-identifier-1', account_id: everyday, kind: 'mask', value: '4417', source: 'user', confidence: 1 },
  { id: 'fixture-identifier-2', account_id: creditCard.id, kind: 'mask', value: '9032', source: 'user', confidence: 1 },
  { id: 'fixture-identifier-3', account_id: creditCard.id, kind: 'institution', value: 'fictional bank', source: 'user', confidence: 1 },
]
const owed = new Map([[creditCard.id, creditCard.balance], [homeLoan.id, homeLoan.balance], [taxDebt.id, taxDebt.balance]])

/** Adds the card, loan and debt, their saved numbers and their monthly history to the review fixture. */
export function accountsReply(resource: string, request: Request, body: unknown) {
  if (resource === 'accounts') return { json: [...body as object[], creditCard, homeLoan, taxDebt] }
  if (resource === 'account_identifiers') return { json: identifiers }
  if (resource === 'movement_history') {
    const balance = owed.get(request.postDataJSON().p_account_ids?.[0])
    if (balance === undefined) return undefined
    return { json: { months: [0.5, 0.7, 0.9, 1.1, 0.8, 1].map((ratio, index) => ({
      month: `2026-${String(6 + index).padStart(2, '0')}-01`, account_balance_cents: Math.round(balance * ratio),
    })) } }
  }
  return undefined
}

/** A fictional holding for the review fixture's Investments account. */
export function investmentReply(resource: string) {
  if (resource === 'investment_account_overview') return { json: {
    holding_id: 'fixture-investment', instrument_name: 'Example index fund', identifier: 'EXF', calculated_units: '7684.2',
    confirmed_units: null, reconciliation_status: 'Confirmed', net_external_contributions_cents: 7820000,
    reinvested_distributions_cents: 14200, activity_count: 1, value_cents: 9644000, nav_price: '12.55', price_date: '2026-11-20',
    valuation_status: 'current', market_movement_cents: 84000, cash_distributions_cents: 1200,
  } }
  if (resource === 'investment_account_monthly') return { json: [
    { valuation_date: '2026-11-01', value_cents: 9644000, cumulative_contributions_cents: 7820000 },
    { valuation_date: '2026-10-01', value_cents: 8580000, cumulative_contributions_cents: 7480000 },
  ] }
  if (resource === 'investment_activities') return { json: [{ id: 'fixture-activity', trade_date: '2026-11-03',
    activity_type: 'purchase', quantity_delta: '79.6', unit_price: '12.5612', value_cents: 100000, brokerage_cents: 950 }] }
  return undefined
}
