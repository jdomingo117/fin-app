import './console-ledger.css'
import { useAuth } from '../contexts/AuthContext'
import { useReport } from '../hooks/useReport'
import { useKeysetPage } from '../hooks/useKeysetPage'
import { hydrateParents, ledgerPage, missingParentIds, reviewIds, selectionIds, type LedgerCursor } from '../lib/ledgerPage'
import ReportStatus from '../components/ReportStatus'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { navNumber, useView } from '../router'
import { Screen, ViewHeader } from '../components/Screen'
import Tile from '../components/Tile'
import { Button, Chip, SearchInput, Select } from '../components/Controls'
import TransactionCategoryDrawer from '../components/TransactionCategoryDrawer'
import BulkCategoryDialog from '../components/BulkCategoryDialog'
import BulkClassificationDialog from '../components/BulkClassificationDialog'
import { ALL_CATEGORIES, categoryDisplayName, fmtCents, type Txn } from '../data'
import { useData } from '../contexts/DataContext'
import {
  MAX_BULK_SELECTION,
  summarizeLedgerSelection, toggleLedgerPageSelection,
  type LedgerReviewFilter,
} from '../lib/ledger'
import { resolveReviewBatch, reviewBatchIds, type CategorizationReviewScope } from '../lib/categorizationReview'
import { KIND_LABELS, TRANSACTION_KINDS, type TransactionKind } from '../lib/classification'
import ClassificationRulesDialog from '../components/ClassificationRulesDialog'
import CategorizationReviewDialog from '../components/CategorizationReviewDialog'
import CategorizationReviewActions from '../components/CategorizationReviewActions'
import { dayLabel } from '../lib/period'
import { ConsoleModule, consoleMoney } from '../components/console/ConsoleHub'
import { WorkflowSkeleton, WorkflowStatus } from '../components/console/WorkflowHub'

const PAGE_SIZE = 50
const CLASSIC_REVIEW_IDS: LedgerReviewFilter[] = ['all', 'needs-attention', 'uncategorized']
const CONSOLE_REVIEW_IDS: LedgerReviewFilter[] = ['all', 'unresolved', 'needs-attention', 'uncategorized']
const NEVER_CATEGORISED_LABEL = 'Never categorised'
const ALL_UNCATEGORISED_LABEL = 'All uncategorised'
const REVIEW_FILTERS: { id: LedgerReviewFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'needs-attention', label: 'Needs attention' },
  { id: 'unresolved', label: NEVER_CATEGORISED_LABEL },
  { id: 'needs-review', label: 'Needs review' },
  { id: 'uncategorized', label: ALL_UNCATEGORISED_LABEL },
  { id: 'missing-subcategory', label: 'Missing subcategory' },
  { id: 'ai', label: 'AI' },
  { id: 'bank', label: 'Bank' },
  { id: 'user', label: 'Manual' },
  { id: 'recurring', label: 'Recurring' },
  { id: 'subscription', label: 'Subscriptions' },
  { id: 'reimbursable', label: 'Reimbursable' },
  { id: 'tax-related', label: 'Tax-related' },
]

function sourceName(source: Txn['categorySource']) {
  return source === 'user' ? 'Manual' : source === 'bank' ? 'Bank' : source === 'ai' ? 'AI' : source === 'seed' ? 'System' : 'Unknown'
}

/** A date range and set of accounts another page hands the Ledger. Income adds its source grouping. */
type LedgerScope = {
  source: 'income-source' | 'spending'
  category: string | null
  accountIds: string[]
  from: string
  to: string
}

type ReviewSession = { scope: 'unresolved' | 'eligible'; batches: string[][]; currentIndex: number; previewed: number[] }
type SavedLedgerFilters = { query: string; accountId: string; category: string; kind: string; review: LedgerReviewFilter; ledgerScope: LedgerScope | null }

export default function LedgerView() {
  const { user, tenantId } = useAuth()
  return <LedgerWorkspace key={JSON.stringify([user?.id,tenantId])} tenant={tenantId ?? ''} />
}

function LedgerWorkspace({ tenant }: { tenant: string }) {
  const { theme } = useView()
  const consoleStyle = theme === 'console'
  const primaryReviewIds = consoleStyle ? CONSOLE_REVIEW_IDS : CLASSIC_REVIEW_IDS
  const transactionDate = (date: string) => theme === 'console' ? dayLabel(date) : date
  const { accounts, refreshData, reportRevision } = useData()
  const location = useLocation()
  const [query, setQuery] = useState('')
  const [accountId, setAccountId] = useState('')
  const [category, setCategory] = useState('')
  const [kind, setKind] = useState('')
  const [review, setReview] = useState<LedgerReviewFilter>('all')
  const [actionError, setActionError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkClassificationOpen, setBulkClassificationOpen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [moreViewsOpen, setMoreViewsOpen] = useState(false)
  const [categorizationReviewOpen, setCategorizationReviewOpen] = useState(false)
  const [reviewSnapshot, setReviewSnapshot] = useState<Txn[]>([])
  const [reviewScopeInfo, setReviewScopeInfo] = useState({ count: 0, truncated: false })
  const [reviewEditorId, setReviewEditorId] = useState<string | null>(null)
  const [reviewInvalidated, setReviewInvalidated] = useState(false)
  const [reviewSession, setReviewSession] = useState<ReviewSession | null>(null)
  const [batchSkipped, setBatchSkipped] = useState(0)
  const [savedFilters, setSavedFilters] = useState<SavedLedgerFilters | null>(null)
  const [categorizationReviewScope, setCategorizationReviewScope] = useState<CategorizationReviewScope>('selected')
  const [ledgerScope, setLedgerScope] = useState<LedgerScope | null>(null)

  useEffect(() => {
    const navigationState = location.state as ({ source?: string; review?: LedgerReviewFilter; query?: string } & Partial<Omit<LedgerScope, 'source'>>) | null
    if (navigationState?.source === 'dashboard-insight' && navigationState.review) {
      setReview(navigationState.review)
      setLedgerScope(null)
    }
    const source = navigationState?.source === 'income-source' && navigationState.category ? 'income-source'
      : navigationState?.source === 'spending' ? 'spending' : null
    if (source && navigationState?.from && navigationState.to) {
      const spending = source === 'spending'
      setQuery(spending ? navigationState.query ?? '' : '')
      setAccountId('')
      setCategory(spending ? navigationState.category ?? '' : '')
      setKind(spending ? 'expense' : '')
      setReview('all')
      setSelectedIds(new Set())
      setLedgerScope({
        source,
        category: navigationState.category ?? null,
        accountIds: navigationState.accountIds ?? [],
        from: navigationState.from,
        to: navigationState.to,
      })
    }
  }, [location.key, location.state])

  const incomeAccounts = ledgerScope?.accountIds
  const accountIds = incomeAccounts?.length
    ? incomeAccounts.filter(id => !accountId || accountId === id)
    : accountId ? [accountId] : null
  const params = {
    p_account_ids: accountIds, p_category: category || null, p_kind: kind || null, p_query: query || null,
    p_review: review, p_from: ledgerScope?.from ?? null, p_to: ledgerScope?.to ?? null,
    p_income_source: ledgerScope?.source === 'income-source' ? ledgerScope.category : null, p_limit: PAGE_SIZE,
  }
  const activity = useKeysetPage(params, (owner, cursor: LedgerCursor | null) => ledgerPage(owner, params, cursor))
  const { page } = activity
  const matching = activity.data?.matching_count ?? 0
  const pages = Math.max(1, Math.ceil(matching / PAGE_SIZE))
  const visible = activity.data?.rows ?? []
  const attentionInView = activity.data?.attention_count ?? 0
  const counts = useReport(['review counts', consoleStyle], async owner => {
    const [all, unresolved, eligible, uncategorised] = await Promise.all([
      ledgerPage(owner, { p_review: 'all', p_limit: 1 }),
      ledgerPage(owner, { p_review: 'unresolved', p_limit: 1 }),
      ledgerPage(owner, { p_review: 'eligible', p_limit: 1 }),
      consoleStyle ? ledgerPage(owner, { p_review: 'uncategorized', p_limit: 1 }) : undefined,
    ])
    return { attention: all.attention_count, unresolved: unresolved.matching_count,
      eligible: eligible.matching_count, uncategorised: uncategorised?.matching_count }
  })
  const attention = counts.data?.attention ?? 0
  const editor = useReport(['ledger editor',selectedId], owner => hydrateParents(owner,[selectedId!]), !!selectedId, theme === 'console')
  const selected = editor.data?.[0] ?? null
  const bulk = useReport(['bulk', [...selectedIds]], owner => hydrateParents(owner,[...selectedIds]), bulkOpen || bulkClassificationOpen, true)
  const selectedTransactions = bulk.data ?? []
  const selection = summarizeLedgerSelection(selectedIds,visible)
  const visibleSelected = selection.currentPage
  const pageIsFullySelected = visible.length > 0 && visibleSelected === visible.length
  const clearPartialPageAtLimit = selection.total >= MAX_BULK_SELECTION && visibleSelected > 0
  const selectionScope = JSON.stringify([params,reportRevision])
  const { p_account_ids, p_limit: _limit, ...selectionFilters } = params
  const selectionParams = { ...selectionFilters, p_accounts: p_account_ids }
  const target = useReport(['selection target',selectionScope], owner => selectionIds(owner,selectionParams),
    selectedIds.size > 0 && selectedIds.size === Math.min(matching,MAX_BULK_SELECTION))
  const allSelectableMatchesSelected = !!target.data?.length && target.data.length === selectedIds.size
    && target.data.every(id => selectedIds.has(id))
  const request = useRef(0)
  useLayoutEffect(() => () => { request.current++ }, [selectionScope,selectedIds])

  const openCategorizationReview = async (scope: CategorizationReviewScope, batchIndex = 0, existingSession = reviewSession) => {
    const ticket = ++request.current
    setActionError('')
    try {
      let ids = [...selectedIds]
      let session: ReviewSession | null = null
      if (scope !== 'selected') {
        const batches = existingSession?.scope === scope ? existingSession.batches
          : reviewBatchIds((await reviewIds(tenant, scope)).map(id => ({ id })))
        if (!batches.length || request.current !== ticket) return
        const index = Math.min(Math.max(0, batchIndex), batches.length - 1)
        session = { scope, batches, currentIndex: index, previewed: existingSession?.scope === scope ? existingSession.previewed : [] }
        ids = batches[index]
      }
      const rows = await hydrateParents(tenant, ids)
      if (request.current !== ticket) return
      const batch = scope === 'selected' ? { transactions: rows, skipped: ids.length - rows.length } : resolveReviewBatch(ids, rows, scope)
      if (session) setReviewSession(session)
      setCategorizationReviewScope(scope)
      setReviewSnapshot(batch.transactions)
      setBatchSkipped(batch.skipped)
      setReviewScopeInfo({ count: ids.length, truncated: false })
      setReviewInvalidated(false)
      setCategorizationReviewOpen(true)
    } catch {
      if (request.current === ticket) setActionError('Could not load the review batch. Try again.')
    }
  }
  const selectAllMatching = async () => {
    const ticket = ++request.current
    try {
      const ids = await selectionIds(tenant,selectionParams)
      if (request.current !== ticket) return
      setSelectedIds(new Set(ids))
      setActionError('')
    } catch {
      if (request.current === ticket) setActionError('Could not select matching transactions. Try again.')
    }
  }
  // A page contains only a slice of the scope. Check existence after writes
  // using the IDs selected at invalidation, retaining later selections.
  useLayoutEffect(() => {
    let current = true
    if (selectedIds.size) {
      missingParentIds(tenant,[...selectedIds]).then(missing => {
        if (current && missing.size) setSelectedIds(prior => new Set([...prior].filter(id => !missing.has(id))))
      }).catch(() => {
        if (current) setActionError('Could not verify the selection after refresh. Your selection has been kept.')
      })
    }
    return () => { current = false }
  }, [tenant,reportRevision])

  const toggleSelected = (id: string) => { request.current++; setSelectedIds((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else if (next.size < MAX_BULK_SELECTION) next.add(id)
    return next
  }) }
  const toggleVisible = () => { request.current++; setSelectedIds((current) => toggleLedgerPageSelection(current, visible)) }

  const showAttention = () => {
    if (query.trim() || accountId || category || kind || ledgerScope || !['all', 'needs-attention'].includes(review)) {
      setSavedFilters({ query, accountId, category, kind, review, ledgerScope })
    } else if (review !== 'needs-attention') setSavedFilters(null)
    setQuery(''); setAccountId(''); setCategory(''); setKind(''); setLedgerScope(null)
    setReview('needs-attention')
  }

  const rulesAction = <button type="button" onClick={() => setRulesOpen(true)}
    className="min-h-11 rounded-lg px-3 py-2 text-[14px] font-semibold text-ink2 hover:bg-[var(--hair-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
    {consoleStyle ? 'Manage category rules' : 'Rules & review policy'} <span aria-hidden="true">↗</span>
  </button>
  const pageLoading = consoleStyle && activity.pending && !activity.data && !activity.error
  return (
    <Screen>
      {consoleStyle&&<WorkflowStatus label={NEVER_CATEGORISED_LABEL}>{counts.data?.unresolved ?? (counts.error ? 'Unavailable' : 'Loading')}</WorkflowStatus>}
      {!consoleStyle&&<div className="flex flex-wrap items-end justify-between gap-4">
        <ViewHeader index={`${navNumber('ledger')} — Ledger`} title="Ledger" sub="Inspect, review and correct every transaction" />
        {rulesAction}
      </div>}

      {pageLoading ? <WorkflowSkeleton label="Loading Ledger"/> : <div className={consoleStyle ? 'console-workflow-grid console-ledger-grid' : undefined}>
      <Tile span={consoleStyle ? undefined : 3} className={consoleStyle ? 'console-ledger-table workflow-surface' : 'mt-5'}>
        <ReportStatus report={activity} label="Ledger" />
        <ReportStatus report={counts} label="Review counts" />
        {selectedId && <ReportStatus report={editor} label="Transaction" />}
        {(bulkOpen || bulkClassificationOpen) && <ReportStatus report={bulk} label="Selected transactions" />}
        {actionError && <p role="alert">{actionError}</p>}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h2 data-module-title className={theme === 'console' ? 'console-module-title' : 'font-display text-[18px] font-bold text-ink'}>Transactions</h2>
          <CategorizationReviewActions
            unresolvedCount={counts.data?.unresolved ?? 0}
            eligibleCount={counts.data?.eligible ?? 0}
            hasActiveFilters={Boolean(query.trim() || accountId || category || kind || review !== 'all' || ledgerScope)}
            hasSelection={selection.total > 0}
            onReview={openCategorizationReview}
            session={reviewSession && { scope: reviewSession.scope, batchSizes: reviewSession.batches.map((batch) => batch.length), previewed: reviewSession.previewed, currentIndex: reviewSession.currentIndex }}
            onEndSession={() => setReviewSession(null)}
          />
        </div>
        {savedFilters && <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-wash)] px-4 py-3 text-[13px] text-ink2">
          <span>To show all transactions needing attention, previous filters were cleared. Your selection is unchanged.</span>
          <button type="button" onClick={() => { setQuery(savedFilters.query); setAccountId(savedFilters.accountId); setCategory(savedFilters.category); setKind(savedFilters.kind); setReview(savedFilters.review); setLedgerScope(savedFilters.ledgerScope); setSavedFilters(null) }} className="min-h-11 font-semibold text-accent-ink underline">Restore previous filters</button>
        </div>}
        {ledgerScope && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-wash)] px-4 py-3 text-[13px]">
            <p className="text-ink2">
              <span className="font-semibold text-ink">{ledgerScope.source === 'spending' ? 'Spending' : 'Income explorer'}</span>
              <span className="text-muted">{ledgerScope.category ? ` · ${ledgerScope.category}` : ''} · {dayLabel(ledgerScope.from)} – {dayLabel(ledgerScope.to)} · {ledgerScope.accountIds.length || accounts.length} account{(ledgerScope.accountIds.length || accounts.length) === 1 ? '' : 's'}</span>
            </p>
            <button
              type="button"
              onClick={() => { if (ledgerScope.source === 'spending') setKind(''); setLedgerScope(null); setCategory('') }}
              className="font-semibold text-accent-ink transition hover:opacity-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              Clear {ledgerScope.source === 'spending' ? 'spending' : 'income'} scope
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-5 border-b border-[var(--hair)]">
          <div role="group" aria-label="Transaction views" className={consoleStyle ? 'console-ledger-views' : 'flex min-w-0 gap-5 overflow-x-auto'}>
            {REVIEW_FILTERS.filter((filter) => primaryReviewIds.includes(filter.id)).map((filter) => <button key={filter.id} type="button" data-control-kind={consoleStyle ? 'chip' : undefined} data-control-variant={consoleStyle ? 'console' : undefined} aria-pressed={review === filter.id} onClick={() => filter.id === 'needs-attention' ? showAttention() : setReview(filter.id)} className={`flex min-h-12 shrink-0 items-center gap-2 border-b-2 text-[14px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${review === filter.id ? 'border-[var(--color-ink)] text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
              {filter.label}
              {consoleStyle && filter.id === 'unresolved' && counts.data && <span className="console-workflow-badge">{counts.data.unresolved}</span>}
              {filter.id === 'needs-attention' && <span className={`rounded-full bg-[var(--track)] px-2 py-0.5 text-[12px] tabular-nums ${!consoleStyle && attention ? 'text-warn' : 'text-muted'}`}>{consoleStyle ? counts.data?.attention ?? '—' : review === 'needs-attention' ? attentionInView : attention}</span>}
            </button>)}
          </div>
          <button type="button" aria-expanded={moreViewsOpen} aria-controls="additional-ledger-views" onClick={() => setMoreViewsOpen(!moreViewsOpen)} className="min-h-12 py-3 text-[14px] font-semibold text-ink2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">More views{!primaryReviewIds.includes(review) ? ` · ${REVIEW_FILTERS.find((filter) => filter.id === review)?.label}` : ''} <span aria-hidden="true">{moreViewsOpen ? '−' : '+'}</span></button>
        </div>
        {moreViewsOpen && <div id="additional-ledger-views" className="flex flex-wrap gap-2 border-b border-[var(--hair)] py-4" role="group" aria-label="Additional transaction views">{REVIEW_FILTERS.filter((filter) => !primaryReviewIds.includes(filter.id) && (consoleStyle || filter.id !== 'unresolved')).map((filter) => <Chip key={filter.id} active={review === filter.id} onClick={() => setReview(filter.id)} className="min-h-11 px-4 py-2.5 text-[13px]">{filter.label}</Chip>)}</div>}
        {review === 'needs-attention' && <p role="status" className="mt-4 text-[14px] leading-6 text-ink2">{attention === 0 ? 'All caught up. No transactions need attention.' : 'Flagged for review or missing a category.'}</p>}
        <div className={consoleStyle ? 'console-ledger-filters' : 'mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_190px_190px_190px]'}>
          <SearchInput value={query} onChange={setQuery} placeholder="Search transactions" ariaLabel="Search ledger" className={consoleStyle ? 'console-ledger-search' : undefined} inputClassName="py-3 text-[14px]" />
          <Select value={accountId} onChange={setAccountId} ariaLabel="Filter ledger by account" className={consoleStyle ? 'console-ledger-account' : undefined} inputClassName="py-3 text-[14px]">
            <option value="">All accounts</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </Select>
          <Select value={category} onChange={setCategory} ariaLabel="Filter ledger by category"
            inputClassName={`py-3 text-[14px]${consoleStyle ? ' console-ledger-category' : ''}`}>
            <option value="" aria-label={consoleStyle ? 'All categories' : undefined}>
              {consoleStyle ? 'Categories' : 'All categories'}
            </option>
            {ALL_CATEGORIES.map((candidate) => <option key={candidate} value={candidate}>{categoryDisplayName(candidate)}</option>)}
          </Select>
          <Select value={kind} onChange={setKind} ariaLabel="Filter ledger by transaction kind" inputClassName="py-3 text-[14px]">
            <option value="">All kinds</option>
            {TRANSACTION_KINDS.map((candidate) => <option key={candidate} value={candidate}>{KIND_LABELS[candidate]}</option>)}
          </Select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hair)] pb-3 text-[12px] uppercase tracking-[0.1em] text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{matching} {ledgerScope?.source === 'income-source' ? 'matching parent transaction' : 'transaction'}{matching === 1 ? '' : 's'}</span>
            {selection.total > 0 && <span role="status" aria-live="polite" className="normal-case tracking-normal text-accent-ink">
              {selection.total} selected · {selection.currentPage} on this page · {selection.elsewhere} elsewhere
            </span>}
            <span id="ledger-bulk-selection-limit" className="normal-case tracking-normal">Bulk limit: {MAX_BULK_SELECTION} rows per correction.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 normal-case tracking-normal">
            <button type="button" data-dialog-focus-fallback onClick={toggleVisible} disabled={visible.length === 0 || (selection.total >= MAX_BULK_SELECTION && visibleSelected === 0)} aria-describedby="ledger-bulk-selection-limit" className="min-h-11 rounded-lg border border-[var(--hair)] px-3 text-[12px] font-semibold text-ink2 disabled:cursor-not-allowed disabled:opacity-40">
              {pageIsFullySelected ? `Clear page (${visible.length})` : clearPartialPageAtLimit ? `Clear selected on page (${visibleSelected})` : `Select page (${visible.length})`}
            </button>
            <button type="button" onClick={selectAllMatching} disabled={matching === 0 || allSelectableMatchesSelected} aria-describedby="ledger-bulk-selection-limit" className="min-h-11 rounded-lg border border-[var(--hair)] px-3 text-[12px] font-semibold text-ink2 disabled:cursor-not-allowed disabled:opacity-40">
              {allSelectableMatchesSelected
                ? matching > MAX_BULK_SELECTION
                  ? `First ${MAX_BULK_SELECTION} of ${matching} matching selected`
                  : `All matching selected (${matching})`
                : matching > MAX_BULK_SELECTION
                  ? `Select first ${MAX_BULK_SELECTION} of ${matching} matching`
                  : `Select all matching (${matching})`}
            </button>
            {selection.total > 0 && <Button onClick={() => setBulkOpen(true)}>Correct categories ({selection.total})</Button>}
            {selection.total > 0 && <Button variant="ghost" onClick={() => openCategorizationReview('selected')}>Review selected ({selection.total})</Button>}
            {selection.total > 0 && <Button variant="ghost" onClick={() => setBulkClassificationOpen(true)}>Edit attributes ({selection.total})</Button>}
            {selection.total > 0 && <button type="button" onClick={() => { setSelectedIds(new Set()) }} className="min-h-11 px-2 text-[12px] font-semibold text-muted">Clear all ({selection.total})</button>}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="grid place-items-center py-16 text-center">
            <p className="body-copy">No transactions match this ledger view.</p>
          </div>
        ) : (
          <>{consoleStyle&&<div className="console-ledger-columns" aria-hidden="true">
            <span>Date</span><span>Transaction</span><span>Account</span><span>Category</span><span>Amount</span>
          </div>}
          <div className="divide-y divide-[var(--hair-soft)]" role={theme === 'console' ? 'list' : undefined}
            aria-label={theme === 'console' ? 'Ledger transactions' : undefined}
            onKeyDown={theme === 'console' ? event => {
              if (!(event.target instanceof HTMLElement) || !event.target.matches('[data-ledger-edit]')) return
              const rows = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-ledger-edit]')]
              const index = rows.indexOf(event.target as HTMLButtonElement)
              const target = event.key === 'ArrowDown' ? rows[index + 1] : event.key === 'ArrowUp' ? rows[index - 1]
                : event.key === 'Home' ? rows[0] : event.key === 'End' ? rows.at(-1) : undefined
              if (target) {
                event.preventDefault()
                target.focus()
              }
            } : undefined}>
            {visible.map((transaction) => (
              <div key={transaction.id} role={theme === 'console' ? 'listitem' : undefined} className="flex items-center gap-2">
                <label data-console-record-label className="grid min-h-11 min-w-11 cursor-pointer place-items-center" aria-label={`Select ${transaction.merchant} on ${transactionDate(transaction.date)}`}>
                  <input type="checkbox" checked={selectedIds.has(transaction.id)} disabled={!selectedIds.has(transaction.id) && selection.total >= MAX_BULK_SELECTION} aria-describedby="ledger-bulk-selection-limit" onChange={() => toggleSelected(transaction.id)} className="h-4 w-4 accent-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-40" />
                </label>
                <button
                  type="button"
                  data-ledger-edit={transaction.id}
                  data-console-ledger-row={consoleStyle ? '' : undefined}
                  data-console-record-label
                  onClick={() => setSelectedId(transaction.id)}
                  className="grid min-h-[72px] min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3.5 text-left transition hover:bg-[var(--hair-soft)] focus-visible:bg-[var(--accent-wash)] xl:grid-cols-[96px_minmax(0,1.4fr)_minmax(120px,0.7fr)_minmax(132px,0.85fr)_108px_106px]"
                >
                <span className="hidden text-[14px] tabular-nums text-muted xl:block">{transactionDate(transaction.date)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-ink">{transaction.merchant}</span>
                  {!!transaction.allocations?.length && <span className="mr-1 inline-flex rounded-full border border-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase text-accent-ink">Split {transaction.allocations.length}</span>}
                  <span className="mt-1 block truncate text-[13px] text-muted xl:hidden">{transaction.account} · {transactionDate(transaction.date)}</span>
                  <span className="mt-1 block truncate text-[13px] text-ink2 xl:hidden">{categoryDisplayName(transaction.cat)}{transaction.subcat ? ` · ${transaction.subcat}` : ''}</span>
                  <span className="hidden truncate text-[12.5px] text-muted xl:block">{transaction.originalDescription || transaction.merchant}</span>
                  {consoleStyle && transaction.categorySource && <span className="block text-[12.5px] text-muted">Category source: {sourceName(transaction.categorySource)}</span>}
                  {consoleStyle && (transaction.needsReview || transaction.cat === 'Uncategorized') && <span className="console-workflow-badge mt-1">Review</span>}
                </span>
                <span className="hidden min-w-0 xl:block">
                  <span className="block truncate text-[14px] font-medium text-ink2">{transaction.account}</span>
                  <span className="block truncate text-[12.5px] text-muted">{KIND_LABELS[transaction.kind as TransactionKind]}</span>
                </span>
                <span className="hidden min-w-0 xl:block">
                  <span className="block truncate text-[14px] font-medium text-ink2">{categoryDisplayName(transaction.cat)}</span>
                  <span className="block truncate text-[12.5px] text-muted">{transaction.subcat || 'No subcategory'}</span>
                </span>
                {consoleStyle ? null : <span className="hidden xl:block">
                  <span className="inline-flex rounded-full border border-[var(--hair)] px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{sourceName(transaction.categorySource)}</span>
                  {(transaction.needsReview || transaction.cat === 'Uncategorized') && <span className="mt-1 block text-[11px] font-semibold uppercase text-warn">Review</span>}
                </span>}
                <span data-sign={consoleStyle && transaction.amount < 0 ? 'negative' : undefined} className={`text-right text-[15px] font-bold tabular-nums ${transaction.amount > 0 ? 'text-pos' : 'text-ink'}`}>{consoleStyle ? consoleMoney(transaction.amount, true) : fmtCents(transaction.amount)}</span>
                </button>
              </div>
            ))}
          </div></>
        )}

        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-[var(--hair)] pt-4">
            <button type="button" disabled={page === 1} onClick={() => activity.previous()} className="min-h-11 rounded-lg border border-[var(--hair)] px-4 text-[13px] font-semibold disabled:opacity-40">Previous</button>
            <span className="text-[13px] tabular-nums text-muted">Page {page} of {pages}</span>
            <button type="button" disabled={!activity.data?.has_more} onClick={() => activity.data?.before && activity.next(activity.data.before)} className="min-h-11 rounded-lg border border-[var(--hair)] px-4 text-[13px] font-semibold disabled:opacity-40">Next</button>
          </div>
        )}
      </Tile>
      {consoleStyle&&<aside className="console-workflow-companions" aria-label="Ledger context">
        <ConsoleModule title="Review counts">
          <dl className="console-workflow-facts console-review-counts">
            <div><dt>{NEVER_CATEGORISED_LABEL}</dt><dd>{counts.data?.unresolved ?? 'Unavailable'}</dd><dd>Uncategorised transactions with no recorded category source.</dd></div>
            <div><dt>{ALL_UNCATEGORISED_LABEL}</dt><dd>{counts.data?.uncategorised ?? 'Unavailable'}</dd><dd>Every transaction in the Uncategorised category, including those with a recorded category source.</dd></div>
            <div><dt>Needs attention</dt><dd>{counts.data?.attention ?? 'Unavailable'}</dd><dd>Transactions flagged for review or in the Uncategorised category.</dd></div>
            <div><dt>Can be recategorised</dt><dd>{counts.data?.eligible ?? 'Unavailable'}</dd><dd>Transactions Halcyon can suggest categories for. Bank categories, manual choices and system balance adjustments are protected.</dd></div>
          </dl>
        </ConsoleModule>
        <ConsoleModule title="What’s shown">
          <dl className="console-workflow-facts">
            <div><dt>Accounts</dt><dd>{accountId ? accounts.find(account => account.id === accountId)?.name ?? 'Selected account' : ledgerScope?.accountIds.length ? `${ledgerScope.accountIds.length} selected` : 'All accounts'}</dd></div>
            <div><dt>Matching transactions</dt><dd>{activity.data ? matching : 'Unavailable'}</dd></div>
          </dl>
        </ConsoleModule>
        <ConsoleModule title="Category rules">
          <p className="text-muted">Choose when to flag categories for review and manage saved rules.</p>
          {rulesAction}
        </ConsoleModule>
      </aside>}
      </div>}

      <TransactionCategoryDrawer transaction={selected}
        protectDraft={theme === 'console'}
        restoreSelector={theme === 'console' && selectedId ? `[data-ledger-edit="${CSS.escape(selectedId)}"]` : undefined}
        onClose={() => { setSelectedId(null); setReviewEditorId(null) }}
        onChanged={async () => {
          if (reviewEditorId !== null) setReviewInvalidated(true)
          await refreshData()
        }} />
      {bulkOpen && bulk.data && <BulkCategoryDialog transactions={selectedTransactions} onClose={(clearSelection) => {
        setBulkOpen(false)
        if (clearSelection) { setSelectedIds(new Set()) }
      }} onChanged={refreshData} />}
      {bulkClassificationOpen && bulk.data && <BulkClassificationDialog transactions={selectedTransactions} onClose={(clearSelection) => {
        setBulkClassificationOpen(false)
        if (clearSelection) { setSelectedIds(new Set()) }
      }} onChanged={refreshData} />}
      {categorizationReviewOpen && <CategorizationReviewDialog
        key={`${categorizationReviewScope}-${reviewSession?.currentIndex ?? 0}`}
        batchIds={categorizationReviewScope !== 'selected' && reviewSession ? reviewSession.batches[reviewSession.currentIndex] : reviewSnapshot.map(t => t.id)}
        transactions={reviewSnapshot}
        scope={categorizationReviewScope}
        scopeCandidateCount={reviewScopeInfo.count}
        scopeTruncated={reviewScopeInfo.truncated}
        suspended={reviewEditorId !== null}
        invalidated={reviewInvalidated}
        batch={categorizationReviewScope !== 'selected' && reviewSession?.scope === categorizationReviewScope ? { index: reviewSession.currentIndex, total: reviewSession.batches.length, skipped: batchSkipped, nextSize: reviewSession.batches[reviewSession.currentIndex + 1]?.length } : undefined}
        onPreviewComplete={() => setReviewSession((current) => current && current.scope === categorizationReviewScope && !current.previewed.includes(current.currentIndex) ? { ...current, previewed: [...current.previewed, current.currentIndex] } : current)}
        onNextBatch={() => { if (reviewSession) openCategorizationReview(reviewSession.scope, reviewSession.currentIndex + 1, reviewSession) }}
        onOpenTransaction={(id) => {
          if (!reviewSnapshot.some((transaction) => transaction.id === id)) { setReviewInvalidated(true); return }
          setReviewEditorId(id); setSelectedId(id)
        }}
        onClose={(clearSelection) => {
        setCategorizationReviewOpen(false)
        if (clearSelection && categorizationReviewScope === 'selected') setSelectedIds(new Set())
      }} onChanged={refreshData} />}
      {rulesOpen && <ClassificationRulesDialog onClose={() => setRulesOpen(false)} onChanged={refreshData} />}
    </Screen>
  )
}
