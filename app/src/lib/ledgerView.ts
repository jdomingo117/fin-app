import { categoryDisplayName, UNCATEGORIZED, type Txn } from '../data'
import { MAX_BULK_SELECTION, type LedgerReviewFilter, type LedgerSelectionSummary } from './ledger'
import { dayLabel } from './period'

export const LEDGER_PAGE_SIZE = 50
export const NEVER_CATEGORISED_LABEL = 'Never categorised'
export const ALL_UNCATEGORISED_LABEL = 'All uncategorised'

/** The whole-ledger review counts, read once per refresh. */
export type LedgerCounts = { attention: number; unresolved: number; uncategorised: number; eligible: number }
type CountKey = Exclude<keyof LedgerCounts, 'eligible'>
type LedgerView = { id: LedgerReviewFilter; label: string; pill?: true; count?: CountKey }

/**
 * Every Ledger view in display order. Pills show first and the rest sit under More views.
 * The counts are whole-ledger, so All shows none: it would disagree with a filtered list.
 */
export const REVIEW_FILTERS: readonly LedgerView[] = [
  { id: 'all', label: 'All', pill: true },
  { id: 'needs-attention', label: 'Needs attention', pill: true, count: 'attention' },
  { id: 'unresolved', label: NEVER_CATEGORISED_LABEL, pill: true, count: 'unresolved' },
  { id: 'needs-review', label: 'Needs review' },
  { id: 'uncategorized', label: ALL_UNCATEGORISED_LABEL, pill: true, count: 'uncategorised' },
  { id: 'missing-subcategory', label: 'Missing subcategory' },
  { id: 'ai', label: 'AI' },
  { id: 'bank', label: 'Bank' },
  { id: 'user', label: 'Manual' },
  { id: 'recurring', label: 'Recurring' },
  { id: 'subscription', label: 'Subscriptions' },
  { id: 'reimbursable', label: 'Reimbursable' },
  { id: 'tax-related', label: 'Tax-related' },
]

export const MORE_VIEWS = REVIEW_FILTERS.filter(view => !view.pill)

/** The pill views with their counts. A count is left out until the counts arrive. */
export function viewPills(counts: LedgerCounts | null | undefined) {
  return REVIEW_FILTERS.flatMap(({ id, label, pill, count }) => pill ? [{ value: id, label, count: count && counts?.[count] }] : [])
}

/** What the More views trigger names: the current view when it is one of the extra views. */
export function moreViewsValue(review: LedgerReviewFilter) {
  return MORE_VIEWS.find(view => view.id === review)?.label ?? 'None selected'
}

export function sourceName(source: Txn['categorySource']) {
  return source === 'user' ? 'Manual' : source === 'bank' ? 'Bank' : source === 'ai' ? 'AI' : source === 'seed' ? 'System' : 'Unknown'
}

/** One Ledger row as a person reads it. The amount stays in cents for `SignedAmount`. */
export function ledgerRow(transaction: Txn) {
  const date = dayLabel(transaction.date)
  const account = transaction.account ?? ''
  const category = categoryDisplayName(transaction.cat) + (transaction.subcat ? ` · ${transaction.subcat}` : '')
  const review = !!transaction.needsReview || transaction.cat === UNCATEGORIZED
  const split = transaction.allocations?.length ?? 0
  const pending = !!transaction.pending
  const source = transaction.categorySource ? sourceName(transaction.categorySource) : null
  const notes = [review && 'Review', split > 0 && `Split ${split} ways`, pending && 'Pending',
    source && `Category source: ${source}`].filter(Boolean).join(' · ')
  return {
    id: transaction.id, name: transaction.merchant, date, account, category,
    meta: [account, date, category].filter(Boolean).join(' · '),
    notes, review, split, pending, source, cents: transaction.amount,
    selectLabel: `Select ${transaction.merchant} on ${date}`,
  }
}

export const ledgerPageCount = (matching: number) => Math.max(1, Math.ceil(matching / LEDGER_PAGE_SIZE))

export const pageLabel = (page: number, matching: number) => `Page ${page} of ${ledgerPageCount(matching)}`

export function matchingLabel(matching: number, incomeSource: boolean) {
  return `${matching} ${incomeSource ? 'matching parent transaction' : 'transaction'}${matching === 1 ? '' : 's'}`
}

export const BULK_LIMIT_TEXT = `Bulk limit: ${MAX_BULK_SELECTION} rows per correction.`

export const selectionSummary = ({ total, currentPage, elsewhere }: LedgerSelectionSummary) =>
  `${total} selected · ${currentPage} on this page · ${elsewhere} elsewhere`

/** The page selection button: select the page, clear it, or at the limit clear what it holds. */
export function selectPageLabel(visible: number, selection: LedgerSelectionSummary) {
  if (visible > 0 && selection.currentPage === visible) return `Clear page (${visible})`
  if (selection.total >= MAX_BULK_SELECTION && selection.currentPage > 0) return `Clear selected on page (${selection.currentPage})`
  return `Select page (${visible})`
}

export function selectAllLabel(matching: number, allSelected: boolean) {
  const capped = matching > MAX_BULK_SELECTION
  if (allSelected) return capped ? `First ${MAX_BULK_SELECTION} of ${matching} matching selected` : `All matching selected (${matching})`
  return capped ? `Select first ${MAX_BULK_SELECTION} of ${matching} matching` : `Select all matching (${matching})`
}

type HandedScope = { source: 'income-source' | 'spending'; category: string | null; accountIds: string[]; from: string; to: string }

/** What another page handed the Ledger: where from, the category, the dates and how many accounts. */
export function scopeSummary(scope: HandedScope, accountCount: number) {
  const accounts = scope.accountIds.length || accountCount
  return [scope.source === 'spending' ? 'Spending' : 'Income explorer', scope.category && categoryDisplayName(scope.category),
    `${dayLabel(scope.from)} – ${dayLabel(scope.to)}`, `${accounts} account${accounts === 1 ? '' : 's'}`].filter(Boolean).join(' · ')
}
