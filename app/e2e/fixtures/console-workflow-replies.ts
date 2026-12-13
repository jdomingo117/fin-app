import type { Request } from '@playwright/test'

const everyday = '64ddbad1-3d5b-4840-a2c7-30192dc77993'
const savings = '2b36ecb2-2ade-4b81-b26a-cb73d95d829b'
const lineId = '599d2c7e-cf6a-4a88-aaaa-f5bd77482ed3'
const parentId = 'local-fixture-8'
const transferId = '409d8cf4-8592-4454-a05b-9059cb3e776f'

type LedgerRow = { id: string; date: string; merchant: string; category: string; account_id: string; [key: string]: unknown }

/** Fictional older rows that take the Ledger past one 50-row page. */
function extraLedgerRows(count: number): LedgerRow[] {
  return Array.from({ length: count }, (_, n) => {
    const date = new Date(Date.UTC(2026, 9, 20 - Math.floor(n / 4))).toISOString().slice(0, 10)
    const merchant = `Corner bakery ${String(n + 1).padStart(2, '0')}`
    return { id: `fixture-extra-${n}`, parent_id: `fixture-extra-${n}`, date, merchant, merchant_key: merchant.toLowerCase(),
      category: 'Groceries', amount: -(450 + n * 5), kind: 'expense', kind_source: 'manual', pending: false,
      is_transfer: false, needs_review: false, account_id: everyday, account_name: 'Everyday', allocations: [] }
  })
}

/** `ledgerRows` adds that many fictional rows and pages the Ledger by its keyset cursor. */
export function workflowReplies({ loseBudgetReceipt = false, ledgerRows = 0, pastBudget = false, budgetConflict = false } = {}) {
  let allocation = 95_000
  let planVersion = '1'
  let category = 'Groceries'
  let categoryEdited = false
  let transferState = 'suggested'
  const budgetReceipts = new Map<string, { request_id: string; status: string; operation_id: string; result: object }>()
  const budgetChecks: string[] = []
  const writes: { resource: string; body: Record<string, unknown> }[] = []
  let matchingIds: string[] = []

  function reply(resource: string, request: Request, fallback: unknown) {
    const body = request.method() === 'POST' ? request.postDataJSON() ?? {} : {}
    if (resource === 'query-budget') {
      if (body.action === 'draft') return { json: { draft: null, draft_version: '0', source_revision: 'fixture-revision', method: 'budget-foundation-v1' } }
      if (body.action === 'account_activity') return { json: { as_of: '2026-11-22', accounts: [] } }
      if (body.action === 'sources') return { json: { items: [], rows: [], next: null } }
      if (body.action === 'operation') {
        budgetChecks.push(body.request_id)
        return { json: { outcome: budgetReceipts.get(body.request_id) ?? null } }
      }
      const period = { id: 'fixture-period', start_date: '2026-11-01', end_date: '2026-12-01',
        timezone: 'Australia/Sydney', frequency: 'monthly' }
      const actuals = { gross_expense_cents: 37_220, expense_credits_cents: 0, net_expense_cents: 37_220,
        earned_income_cents: 447_727, pending_signed_cents: 0 }
      const remaining = allocation - actuals.net_expense_cents
      if (body.action === 'months') return { json: {
        plan_id: 'fixture-plan', period_id: period.id, source_revision: 'fixture-revision', plan_version: planVersion,
        periods: [{ period_id: period.id, start_date: period.start_date, end_date: period.end_date,
          lines: [{ line_id: lineId, name: 'Everyday spending', kind: 'everyday', archived: false, goal: false,
            planned_cents: allocation, used_cents: actuals.net_expense_cents, remaining_cents: remaining,
            reserve_cents: null, target_cents: null }] }],
      } }
      const planFacts = { income_cents: 450_000, drawdown_cents: 0, unallocated_cents: 450_000 - allocation, allocations: [{ line_id: lineId, amount_cents: allocation }] }
      const facts = {
        period_id: period.id, start_date: period.start_date, end_date: period.end_date,
        original_plan: planFacts,
        latest_plan: { ...planFacts, allocations: [{ id: lineId, name: 'Everyday spending', allocation_cents: allocation }] },
        actuals, scope_valid: true, coverage_complete: true, opening_carry_cents: 0,
        closing_everyday_cents: remaining, excluded_cents: 0, unassigned_credit_cents: 0,
      }
      const snapshot = {
        tenant_id: 'cbd089c6-6885-4ff4-aa08-fd29478eaa76', source_revision: 'fixture-revision',
        method: 'budget-foundation-v1', write_enabled: true,
        accounts: [{ id: everyday, name: 'Everyday', currency: 'AUD' }],
        account_scope: [{ original_account_id: everyday, account_id: everyday, role: 'activity',
          start_date: period.start_date, end_date: null }],
        plan: { id: 'fixture-plan', version: planVersion, currency: 'AUD', timezone: 'Australia/Sydney', frequency: 'monthly', anchor: null },
        period,
        revision: { income_cents: 450_000, drawdown_cents: 0 }, future_template: planFacts,
        lines: [{ id: lineId, kind: 'everyday', name: 'Everyday spending', allocation_cents: allocation, opening_cents: 0 }],
        actuals, scope_valid: true, coverage_complete: true,
        unallocated_cents: 450_000 - allocation,
        details: { source_revision: 'fixture-revision', plan_version: planVersion, undo_operation_id: null,
          taxonomy: [], taxonomy_scopes: [], planning_goals: [], recurring: [], claims: [], limits: [],
          sheet: { allocated_cents: allocation, groups: [{ key: 'everyday', count: 1, planned_cents: allocation,
            used_cents: actuals.net_expense_cents, remaining_cents: remaining, reserve_cents: null,
            purchases_cents: null, bank_confirmed_cents: null }] },
          items: [{ line_id: lineId, name: 'Everyday spending', kind: 'everyday', config: null,
            item_revision: null, opening_cents: 0, opening_date: period.start_date,
            planned_cents: allocation, used_cents: actuals.net_expense_cents, remaining_cents: remaining,
            opening_carry_cents: 0, reallocated_cents: 0, reserve_cents: null, occurrences: [] }],
          other_flexible_cents: allocation, other_flexible_used_cents: actuals.net_expense_cents,
          other_opening_carry_cents: 0, other_flexible_remaining_cents: remaining,
          lifecycle: { state: pastBudget ? 'past' : 'current', as_of: pastBudget ? '2026-12-01' : '2026-11-22', carry_mode: 'fresh', provisional_carry: false,
            chain_valid: true, previous_id: null, next_id: null, is_latest: true,
            review: pastBudget ? { id: 'fictional-review', version: planVersion, state: 'reviewed', carry_mode: 'fresh',
              source_revision: 'fixture-revision', payload: facts, accepted_incomplete: false } : null,
            changed_since_review: false, periods: [period], facts } },
      }
      return { json: snapshot }
    }
    if (resource === 'manage-budget') {
      writes.push({ resource, body })
      if (body.action === 'revise') {
        if (budgetConflict && planVersion === '1') {
          planVersion = '2'
          return { status: 409, json: { code: 'budget_stale_plan', message: 'The saved budget changed. Refresh and review the latest version.' } }
        }
        allocation = body.lines[0].amount_cents
        planVersion = '2'
      }
      const receipt = { request_id: body.request_id, status: 'committed', operation_id: 'fixture-edit', result: {} }
      budgetReceipts.set(body.request_id, receipt)
      return loseBudgetReceipt && writes.length === 1
        ? { status: 503, json: { message: 'Review fixture interrupted the reply' } }
        : { json: receipt }
    }
    if (resource === 'update-transaction-category') {
      writes.push({ resource, body })
      category = body.category
      categoryEdited = true
      return { json: { category, subcategory: null, edit_id: 'fixture-edit' } }
    }
    if (resource === 'ledger_page' && fallback && typeof fallback === 'object' && 'rows' in fallback && Array.isArray(fallback.rows)) {
      const extra = extraLedgerRows(ledgerRows).filter(row =>
        (!body.p_ids || body.p_ids.includes(row.id)) && (!body.p_account_ids || body.p_account_ids.includes(row.account_id))
        && (!body.p_category || row.category === body.p_category) && (!body.p_kind || row.kind === body.p_kind)
        && (!body.p_from || row.date >= body.p_from) && (!body.p_to || row.date <= body.p_to)
        && (!body.p_query || row.merchant.toLowerCase().includes(body.p_query.toLowerCase())))
      const allRows = [...fallback.rows, ...extra].map(row => {
        if (row.id === 'local-fixture-0') return { ...row, category: 'Uncategorized', category_source: null }
        if (row.id === 'local-fixture-1') return { ...row, needs_review: true, category_source: 'ai' }
        if (row.id === 'local-fixture-2') return { ...row, category: 'Uncategorized', category_source: 'seed' }
        if (row.id === parentId) return { ...row, category, category_source: categoryEdited ? 'user' : 'bank' }
        return { ...row, category_source: 'bank' }
      })
      const needsAttention = (row: typeof allRows[number]) => row.needs_review || row.category === 'Uncategorized'
      const rows = allRows.filter(row => {
        if (body.p_review === 'unresolved') return row.category === 'Uncategorized' && row.category_source === null
        if (body.p_review === 'needs-attention') return needsAttention(row)
        if (body.p_review === 'needs-review') return row.needs_review === true
        if (body.p_review === 'uncategorized') return row.category === 'Uncategorized'
        if (body.p_review === 'eligible') return row.category_source !== 'bank' && row.category_source !== 'user'
        return true
      })
      if (!body.p_ids && body.p_limit > 1) matchingIds = rows.map(row => row.id)
      const start = body.p_before_id ? rows.findIndex(row => row.id === body.p_before_id) + 1 : 0
      const page = rows.slice(start, start + body.p_limit)
      const more = start + page.length < rows.length
      const last = page.at(-1)
      return { json: { ...fallback, rows: page, matching_count: rows.length, attention_count: rows.filter(needsAttention).length,
        has_more: more, before: more && last ? { date: last.date, id: last.id } : null } }
    }
    // A fictional preview: the engine suggests Transfer for Market grocer and leaves any other row unchanged.
    if (resource === 'review-categorization' && body.action === 'preview') {
      const ids: string[] = body.transaction_ids
      const current = { category: 'Groceries', subcategory: null, source: 'ai', confidence: 0.6, needs_review: false }
      return { json: { rows: ids.map(id => id === parentId
        ? { transaction_id: id, date: '2026-11-21', merchant: 'Market grocer', status: 'suggested', protection_reason: null,
          current, proposed: { ...current, category: 'Transfer', confidence: 0.82 } }
        : { transaction_id: id, date: '2026-11-20', merchant: 'Fixture row', status: 'unchanged', protection_reason: null, current, proposed: null }),
        stats: { requested: ids.length, fromCache: 0, fromBank: 0, fromAi: ids.length, geminiCalls: 0, selected: ids.length, eligible: ids.length } } }
    }
    if (resource === 'merchant_rules') return { json: [{ id: 'fixture-rule', merchant_display: 'Market grocer', merchant_key: 'market grocer',
      category: 'Groceries', subcategory: null, hit_count: 4, updated_at: '2026-11-20T00:00:00Z' }] }
    if (resource === 'ledger_selection_ids') return { json: matchingIds.slice(0, 500) }
    if (resource === 'static_profiles') return { json: {
      name: 'Review statement layout',
      mappings: { dateCol: 'Date', descCol: 'Description', amountCol: 'Amount', categoryCol: 'Category', dateFormat: 'YYYY-MM-DD', signFlip: false }
    } }
    if (resource === 'transfer_links') {
      const state = new URL(request.url()).searchParams.get('state')
      const items = state === 'eq.' + transferState ? [{
        id: transferId, state: transferState, score: 97, reasons: [], ambiguous: false,
        from_txn: { id: 'fixture-from', account_id: everyday, date: '2026-11-19', amount: -22500, original_description: 'Savings transfer' },
        to_txn: { id: 'fixture-to', account_id: savings, date: '2026-11-19', amount: 22500, original_description: 'Savings transfer' },
      }] : []
      return { json: items, headers: { 'content-range': items.length ? '0-0/1' : '*/0' } }
    }
    if (resource === 'transfer_group_batch') return { json: {
      selectedIds: [transferId], ambiguousCount: 0, deferredCount: 0, amount: 22500, total: 1
    } }
    if (resource === 'transfer_overflow_summary') return { json: { bucketCount: 0, legCount: 0, suggestedPairCount: 0, amount: 0 } }
    if (resource === 'decide-transfer') {
      writes.push({ resource, body })
      transferState = body.verdict
      return { json: { confirmed: 1 } }
    }
  }
  return { reply, writes, budgetChecks, expected: { everyday, lineId, parentId, transferId } }
}

export type BudgetLimitFixture = { id: string; name: string; amount: number; used?: number }
type Reply = (resource: string, request: Request, fallback: unknown) => { json?: unknown } | undefined | null | unknown

/** Adds category limits, with their names, to every saved Budget read a reply returns. */
export function withBudgetLimits<R extends Reply>(reply: R, limits: BudgetLimitFixture[]) {
  return ((resource: string, request: Request, fallback: unknown) => {
    const base = reply(resource, request, fallback) as { json?: { details?: Record<string, unknown> } } | undefined
    const body = request.method() === 'POST' ? request.postDataJSON() ?? {} : {}
    if (resource === 'query-budget' && !body.action?.match(/^(draft|account_activity|sources|operation)$/) && base?.json?.details) {
      base.json.details.taxonomy = limits.map(({ id, name }) => ({ id, name }))
      base.json.details.limits = limits.map(({ id, amount, used }) => ({ id: 'limit-' + id, category_id: id, subcategory_id: null,
        custom_subcategory_id: null, amount_cents: amount, used_cents: used, remaining_cents: used === undefined ? null : amount - used, opening_carry_cents: 0 }))
    }
    return base
  }) as R
}

/** Five fictional limits: one under, one over, one low, one with a long name and one past Home's four cards. */
export const budgetLimitFixtures: BudgetLimitFixture[] = [
  { id: 'groceries', name: 'Groceries', amount: 80_000, used: 55_550 },
  { id: 'dining', name: 'Dining out', amount: 30_000, used: 31_240 },
  { id: 'transport', name: 'Transport', amount: 25_000, used: 6_200 },
  { id: 'household', name: 'Household supplies and repairs for the whole apartment', amount: 15_000, used: 12_000 },
  { id: 'gifts', name: 'Gifts', amount: 10_000, used: 1_000 },
]

export type AttentionFixture = { key: string; kind: string; label: string; gap_cents: number | null; due_date?: string | null; line_id?: string }

/**
 * Adds budget checks to every saved Budget read. A `set_attention` write moves
 * a check to its new state, as the server does, so the next read shows it.
 */
export function withBudgetAttention<R extends Reply>(reply: R, issues: AttentionFixture[]) {
  let version = 1
  const states = new Map(issues.map(issue => [issue.key, { state: 'active', until: null as string | null }]))
  return ((resource: string, request: Request, fallback: unknown) => {
    const body = request.method() === 'POST' ? request.postDataJSON() ?? {} : {}
    if (resource === 'manage-budget' && body.action === 'set_attention') {
      states.set(body.issue_key, { state: body.state, until: body.until })
      version++
    }
    const base = reply(resource, request, fallback) as { json?: { details?: Record<string, unknown> } } | undefined
    if (resource === 'query-budget' && !body.action?.match(/^(draft|account_activity|sources|operation)$/) && base?.json?.details) {
      const items = issues.map((issue, priority) => ({ due_date: null, available_cents: null, threshold_cents: 2_500, priority,
        issue_hash: 'hash-' + issue.key, reopened: false, reopen_reason: null, ...issue, ...states.get(issue.key) }))
      base.json.details.attention = { items, total: items.length, active_count: items.filter(item => item.state === 'active').length,
        version: String(version), as_of: '2026-11-22', editable: true, undo_operation_id: null, forecast_available: true }
    }
    return base
  }) as R
}

type ForecastFlexible = Record<string, unknown>
/**
 * Adds a complete everyday spending estimate to every saved Budget read: three
 * full months of history and $656.07 by the end of November, $293.93 under the plan.
 */
export function withBudgetForecast<R extends Reply>(reply: R, flexible: ForecastFlexible = {}, phase = 'current') {
  return ((resource: string, request: Request, fallback: unknown) => {
    const body = request.method() === 'POST' ? request.postDataJSON() ?? {} : {}
    const base = reply(resource, request, fallback) as { json?: { plan?: { version: string }; details?: Record<string, unknown> } } | undefined
    if (resource === 'query-budget' && !body.action?.match(/^(draft|account_activity|sources|operation)$/) && base?.json?.details) {
      const history = [
        { start_date: '2026-08-01', end_date: '2026-09-01', days: 31, gross_cents: 120_000 },
        { start_date: '2026-09-01', end_date: '2026-10-01', days: 30, gross_cents: 105_000 },
        { start_date: '2026-10-01', end_date: '2026-11-01', days: 31, gross_cents: 110_000 },
      ]
      base.json.details.forecast = { method: 'budget-forecast-v1', source_revision: 'fixture-revision', plan_version: base.json.plan?.version,
        period_id: 'fixture-period', as_of: '2026-11-22', checked_at: '2026-11-22T07:00:00Z', through_date: '2026-11-22', phase,
        flexible: { line_id: lineId, available: true, reason: null, status: 'within_plan', allocation_cents: 95_000, settled_net_cents: 37_220,
          remaining_allocation_cents: 57_780, pending_expense_cents: 0, pending_overage: false, projected_cents: 65_607, remaining_days: 8,
          threshold_cents: 4_750, history, median: history[2], policy_names: [], scope_valid: true, coverage_complete: true, integrity_ok: true, ...flexible },
        fixed: [] }
    }
    return base
  }) as R
}

const itemBase = { item_revision: 'r1', opening_cents: 0, opening_date: '2026-11-01', reallocated_cents: 0, opening_carry_cents: 0,
  remaining_cents: null, used_cents: 0, net_purchases_cents: 0, bank_confirmed_cents: 0, user_confirmed_cents: 0, changed_claims: 0 }
const itemConfig = { target_cents: null, estimated: false, due_date: null, anchor: '2026-11-03', state: 'saving', recurring_id: null, planning_goal_id: null }

/**
 * A fictional bill, set-aside fund and savings goal. The rent bill is due twice, paid once.
 * The trip goal has $450.00 of $1,200.00 set aside, which is 37%.
 */
export const budgetItemFixtures = [
  { ...itemBase, line_id: 'item-rent', name: 'Rent', kind: 'fixed', planned_cents: 120_000, reserve_cents: null,
    config: { ...itemConfig, type: 'bill', name: 'Rent', cadence: 'fortnightly', amount_cents: 60_000 },
    occurrences: [{ date: '2026-11-03', expected_cents: 60_000, matched_cents: 60_000 }, { date: '2026-11-17', expected_cents: 60_000, matched_cents: 0 }] },
  { ...itemBase, line_id: 'item-car', name: 'Car service', kind: 'reserve', planned_cents: 15_000, reserve_cents: 30_000,
    config: { ...itemConfig, type: 'reserve', name: 'Car service', cadence: 'once', amount_cents: 15_000, target_cents: 60_000, due_date: '2027-03-01' }, occurrences: [] },
  { ...itemBase, line_id: 'item-trip', name: 'Trip to Japan', kind: 'reserve', planned_cents: 15_000, reserve_cents: 45_000,
    config: { ...itemConfig, type: 'goal', name: 'Trip to Japan', cadence: 'monthly', amount_cents: 15_000, target_cents: 120_000, due_date: '2027-06-01' }, occurrences: [] },
]

/** The workflow replies with the fictional items added to the saved budget. */
export function withBudgetItems<R extends Reply>(reply: R, items: unknown[] = budgetItemFixtures) {
  return ((resource: string, request: Request, fallback: unknown) => {
    const base = reply(resource, request, fallback) as { json?: { details?: { items?: unknown[] }; unallocated_cents?: number; future_template?: unknown; revision?: { income_cents: number } } } | undefined
    const body = request.method() === 'POST' ? request.postDataJSON() ?? {} : {}
    if (resource === 'query-budget' && !body.action?.match(/^(draft|account_activity|sources|operation)$/) && base?.json?.details?.items) {
      base.json.details.items = [...base.json.details.items, ...items]
      // The item forms check the continuing plan, so the next period repeats this one.
      base.json.future_template ??= { income_cents: base.json.revision?.income_cents ?? 0, unallocated_cents: base.json.unallocated_cents ?? 0, allocations: [] }
    }
    return base
  }) as R
}
