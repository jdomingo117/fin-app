import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useReport } from '../../hooks/useReport'
import { useKeysetPage } from '../../hooks/useKeysetPage'
import { hydrateParents, ledgerPage, missingParentIds, reviewIds, selectionIds, type LedgerCursor } from '../../lib/ledgerPage'
import type { Txn } from '../../data'
import { useData } from '../../contexts/DataContext'
import {
  MAX_BULK_SELECTION,
  summarizeLedgerSelection, toggleLedgerPageSelection,
  type LedgerReviewFilter,
} from '../../lib/ledger'
import { resolveReviewBatch, reviewBatchIds, type CategorizationReviewScope } from '../../lib/categorizationReview'

const PAGE_SIZE = 50
export const NEVER_CATEGORISED_LABEL = 'Never categorised'
export const ALL_UNCATEGORISED_LABEL = 'All uncategorised'
export const REVIEW_FILTERS: { id: LedgerReviewFilter; label: string }[] = [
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

export function sourceName(source: Txn['categorySource']) {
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

export type LedgerWorkspace = ReturnType<typeof useLedgerWorkspace>

/** `keepEditorDuringRefresh` keeps the open transaction on screen while a write refreshes reports. */
export function useLedgerWorkspace(tenant: string, { keepEditorDuringRefresh = false } = {}) {
  const { refreshData, reportRevision } = useData()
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
  const counts = useReport(['review counts'], async owner => {
    const [all, unresolved, eligible, uncategorised] = await Promise.all([
      ledgerPage(owner, { p_review: 'all', p_limit: 1 }),
      ledgerPage(owner, { p_review: 'unresolved', p_limit: 1 }),
      ledgerPage(owner, { p_review: 'eligible', p_limit: 1 }),
      ledgerPage(owner, { p_review: 'uncategorized', p_limit: 1 }),
    ])
    return { attention: all.attention_count, unresolved: unresolved.matching_count,
      eligible: eligible.matching_count, uncategorised: uncategorised.matching_count }
  })
  const attention = counts.data?.attention ?? 0
  const editor = useReport(['ledger editor',selectedId], owner => hydrateParents(owner,[selectedId!]), !!selectedId, keepEditorDuringRefresh)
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

  return {
    query, setQuery, accountId, setAccountId, category, setCategory, kind, setKind, review, setReview,
    ledgerScope, setLedgerScope, savedFilters, setSavedFilters, actionError,
    activity, page, matching, pages, visible, attentionInView, counts, attention,
    selectedId, setSelectedId, editor, selected,
    selectedIds, setSelectedIds, selection, visibleSelected, pageIsFullySelected, clearPartialPageAtLimit,
    allSelectableMatchesSelected, toggleSelected, toggleVisible, selectAllMatching, showAttention,
    bulk, selectedTransactions, bulkOpen, setBulkOpen, bulkClassificationOpen, setBulkClassificationOpen,
    rulesOpen, setRulesOpen, moreViewsOpen, setMoreViewsOpen,
    categorizationReviewOpen, setCategorizationReviewOpen, categorizationReviewScope, reviewSnapshot, reviewScopeInfo,
    reviewEditorId, setReviewEditorId, reviewInvalidated, setReviewInvalidated, reviewSession, setReviewSession,
    batchSkipped, openCategorizationReview, refreshData,
  }
}
