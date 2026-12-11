import { describe, expect, it } from 'vitest'
import type { Txn } from '../data'
import {
  BULK_LIMIT_TEXT, MORE_VIEWS, ledgerRow, matchingLabel, moreViewsValue, pageLabel, scopeSummary, selectAllLabel, selectPageLabel,
  selectionSummary, viewPills,
} from './ledgerView'

const counts = { attention: 14, unresolved: 3, uncategorised: 9, eligible: 40 }

describe('Ledger views', () => {
  it('shows four pills, with whole-ledger counts on the review views and none on All', () => {
    expect(viewPills(counts)).toEqual([
      { value: 'all', label: 'All', count: undefined },
      { value: 'needs-attention', label: 'Needs attention', count: 14 },
      { value: 'unresolved', label: 'Never categorised', count: 3 },
      { value: 'uncategorized', label: 'All uncategorised', count: 9 },
    ])
  })

  it('leaves the counts out until they arrive', () => {
    expect(viewPills(undefined).map(pill => pill.count)).toEqual([undefined, undefined, undefined, undefined])
  })

  it('puts every other view under More views, which names the current one', () => {
    expect(MORE_VIEWS.map(view => view.label)).toEqual(['Needs review', 'Missing subcategory', 'AI', 'Bank', 'Manual',
      'Recurring', 'Subscriptions', 'Reimbursable', 'Tax-related'])
    expect(moreViewsValue('recurring')).toBe('Recurring')
    expect(moreViewsValue('needs-attention')).toBe('None selected')
  })
})

describe('ledgerRow', () => {
  const base: Txn = { id: 't1', date: '2026-11-21', merchant: 'Market grocer', cat: 'Groceries', kind: 'expense',
    amount: -31_500, account: 'Everyday', account_id: 'a1', categorySource: 'bank' }

  it('reads as merchant, then account, date and category, with the amount kept in cents', () => {
    const row = ledgerRow({ ...base, subcat: 'Supermarket' })
    expect(row).toMatchObject({ name: 'Market grocer', date: '21 Nov', account: 'Everyday', category: 'Groceries · Supermarket',
      meta: 'Everyday · 21 Nov · Groceries · Supermarket', cents: -31_500, selectLabel: 'Select Market grocer on 21 Nov' })
    expect(row.notes).toBe('Category source: Bank')
  })

  it('flags review, splits and pending holds, and names the category source', () => {
    const row = ledgerRow({ ...base, cat: 'Uncategorized', categorySource: 'ai', pending: true,
      allocations: [{ id: 'x' }, { id: 'y' }] as Txn['allocations'] })
    expect(row).toMatchObject({ category: 'Uncategorised', review: true, split: 2, pending: true, source: 'AI' })
    expect(row.notes).toBe('Review · Split 2 ways · Pending · Category source: AI')
  })

  it('shows no source when none is recorded, and flags a row marked for review', () => {
    const row = ledgerRow({ ...base, categorySource: null, needsReview: true })
    expect(row.source).toBeNull()
    expect(row.notes).toBe('Review')
  })
})

describe('Ledger pages and selection', () => {
  it('counts pages of 50 from the matching count', () => {
    expect(pageLabel(1, 0)).toBe('Page 1 of 1')
    expect(pageLabel(1, 50)).toBe('Page 1 of 1')
    expect(pageLabel(2, 51)).toBe('Page 2 of 2')
  })

  it('names what matches, by parent transaction for an income source', () => {
    expect(matchingLabel(1, false)).toBe('1 transaction')
    expect(matchingLabel(3, true)).toBe('3 matching parent transactions')
  })

  it('summarises the selection against the page', () => {
    expect(selectionSummary({ total: 52, currentPage: 50, elsewhere: 2 })).toBe('52 selected · 50 on this page · 2 elsewhere')
    expect(BULK_LIMIT_TEXT).toBe('Bulk limit: 500 rows per correction.')
  })

  it('offers to select the page, clear it, or clear what it holds at the limit', () => {
    expect(selectPageLabel(50, { total: 2, currentPage: 1, elsewhere: 1 })).toBe('Select page (50)')
    expect(selectPageLabel(50, { total: 50, currentPage: 50, elsewhere: 0 })).toBe('Clear page (50)')
    expect(selectPageLabel(50, { total: 500, currentPage: 20, elsewhere: 480 })).toBe('Clear selected on page (20)')
  })

  it('caps select all matching at 500', () => {
    expect(selectAllLabel(2, false)).toBe('Select all matching (2)')
    expect(selectAllLabel(2, true)).toBe('All matching selected (2)')
    expect(selectAllLabel(812, false)).toBe('Select first 500 of 812 matching')
    expect(selectAllLabel(812, true)).toBe('First 500 of 812 matching selected')
  })
})

describe('scopeSummary', () => {
  it('names the hand-off, its category, dates and accounts, counting every account when none was chosen', () => {
    expect(scopeSummary({ source: 'spending', category: null, accountIds: [], from: '2026-11-01', to: '2026-11-22' }, 3))
      .toBe('Spending · 1 Nov – 22 Nov · 3 accounts')
    expect(scopeSummary({ source: 'income-source', category: 'Salary', accountIds: ['a'], from: '2026-10-24', to: '2026-11-22' }, 3))
      .toBe('Income explorer · Salary · 24 Oct – 22 Nov · 1 account')
    expect(scopeSummary({ source: 'spending', category: 'Uncategorized', accountIds: [], from: '2026-11-01', to: '2026-11-22' }, 1))
      .toBe('Spending · Uncategorised · 1 Nov – 22 Nov · 1 account')
  })
})
