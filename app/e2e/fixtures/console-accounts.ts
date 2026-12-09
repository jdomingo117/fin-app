import type { Request } from '@playwright/test'

// Fictional accounts that only the Accounts suites add, so other suites keep their totals.
export const creditCard = { id: 'f2a7c9d4-1b3e-4c5a-8d6f-7e9a0b1c2d3e', name: 'Rewards card', type: 'Credit Card', balance: -240000,
  balance_source: 'manual', credit_limit: 800000 }
export const homeLoan = { id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', name: 'Home loan', type: 'Loan', balance: -32000000,
  balance_source: 'manual', credit_limit: null }
const everyday = '64ddbad1-3d5b-4840-a2c7-30192dc77993'
const identifiers = [
  { id: 'fixture-identifier-1', account_id: everyday, kind: 'mask', value: '4417', source: 'user', confidence: 1 },
  { id: 'fixture-identifier-2', account_id: creditCard.id, kind: 'mask', value: '9032', source: 'user', confidence: 1 },
  { id: 'fixture-identifier-3', account_id: creditCard.id, kind: 'institution', value: 'fictional bank', source: 'user', confidence: 1 },
]
const owed = new Map([[creditCard.id, creditCard.balance], [homeLoan.id, homeLoan.balance]])

/** Adds the card and loan, their saved numbers and their monthly history to the review fixture. */
export function accountsReply(resource: string, request: Request, body: unknown) {
  if (resource === 'accounts') return { json: [...body as object[], creditCard, homeLoan] }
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
