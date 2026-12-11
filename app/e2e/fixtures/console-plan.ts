import type { Request } from '@playwright/test'
import { workflowReplies } from './console-workflow-replies'

/*
 * Fictional goals and bills for the Console Goals and Bills hubs. The fixture clock
 * reads 22 November 2026. Pass `planReplies(...).reply` to `signInForConsole`.
 */
const ids = {
  everyday: '64ddbad1-3d5b-4840-a2c7-30192dc77993',
  savings: '2b36ecb2-2ade-4b81-b26a-cb73d95d829b',
  investments: 'c64afd81-a4c3-44ea-84a8-0bbc501042e3',
}
// Fictional goals. Everyday and savings hold $87,880.00 of cash; net worth is $184,320.00.
const goals = [
  { id: '5f1d6a0e-0b4e-4f7b-9a51-1c0d4f1f0a01', name: 'Emergency fund', metric: 'cash', target_cents: 12_000_000, target_date: '2027-06-30',
    status: 'active', updated_at: '2026-11-20T00:00:00Z', accounts: [ids.everyday, ids.savings] },
  { id: '5f1d6a0e-0b4e-4f7b-9a51-1c0d4f1f0a02', name: 'House deposit', metric: 'net_worth', target_cents: 30_000_000, target_date: null,
    status: 'active', updated_at: '2026-11-18T00:00:00Z', accounts: [ids.everyday, ids.savings, ids.investments] },
  { id: '5f1d6a0e-0b4e-4f7b-9a51-1c0d4f1f0a03', name: 'New car', metric: 'cash', target_cents: 4_000_000, target_date: null,
    status: 'active', updated_at: '2026-11-10T00:00:00Z', accounts: [ids.everyday, 'a-closed-account'] },
  { id: '5f1d6a0e-0b4e-4f7b-9a51-1c0d4f1f0a04', name: 'Weekend away', metric: 'cash', target_cents: 500_000, target_date: null,
    status: 'paused', updated_at: '2026-10-01T00:00:00Z', accounts: [ids.everyday] },
]
// Two fictional monthly bills: one due on 28 November, one on 10 December. The fixture clock reads 22 November 2026.
const charge = (merchant: string, day: string, amount: number) => (month: string, index: number) => ({
  parent_id: `fixture-${merchant.replaceAll(' ', '-')}-${index}`, allocation_id: null, position: 0, account_id: ids.everyday,
  date: `2026-${month}-${day}`, merchant, merchant_key: merchant.toLowerCase(), category: 'Bills', subcategory: null, amount, kind: 'expense',
})
const bills = [
  ...['05', '06', '07', '08', '09', '10'].map(charge('Streaming service', '28', -1_999)),
  ...['06', '07', '08', '09', '10', '11'].map(charge('Gym membership', '10', -4_500)),
]

export type PlanSetup = { goals?: boolean; bills?: boolean; failGoals?: boolean; failBills?: boolean }

export function planReplies(setup: PlanSetup = {}) {
  const workflow = workflowReplies()
  const reads: string[] = []
  const writes: { name: string; body: Record<string, unknown> }[] = []
  function reply(resource: string, request: Request, fallback: unknown) {
    reads.push(resource)
    if (resource === 'manage-planning' || resource === 'manage-recurring-series') {
      writes.push({ name: resource, body: request.postDataJSON() })
      return { json: { event_id: `fixture-${resource}-event` } }
    }
    if (resource === 'planning_goals') {
      if (setup.failGoals) return { status: 500, json: { message: 'Fixture planning failure' } }
      return { json: setup.goals ? goals.map(({ accounts: _accounts, ...goal }) => goal) : [] }
    }
    if (resource === 'planning_goal_accounts') {
      return { json: setup.goals ? goals.flatMap(goal => goal.accounts.map(account_id => ({ goal_id: goal.id, account_id, planning_goals: { tenant_id: 'fixture' } }))) : [] }
    }
    if (resource === 'recurrence_scope_summary' && setup.failBills) return { status: 500, json: { message: 'Fixture recurrence failure' } }
    if (resource === 'reporting_transaction_lines' && setup.bills
      && new URL(request.url()).searchParams.get('select')?.includes('allocation_id,position')) {
      return { json: [...(fallback as { date: string }[]), ...bills].sort((a, b) => b.date.localeCompare(a.date)) }
    }
    return workflow.reply(resource, request, fallback)
  }
  const count = (resource: string) => reads.filter(item => item === resource).length
  return { reply, reads, writes, count }
}
