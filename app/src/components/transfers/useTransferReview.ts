import { useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useData } from '../../contexts/DataContext'
import { useQueuePage } from '../../lib/queuePage'
import { overflowSummary as readOverflow } from '../../lib/ledgerPage'
import { useReport } from '../../hooks/useReport'
import { normalizeMerchant } from '../../lib/csv/normalizeMerchant'
import { TRANSFER_DECISION_BATCH_LIMIT, toggleReviewExclusion } from '../../lib/transfers/reviewPresentation'
import type { OverflowRow, SuggestedGroup, TransferLinkRow, UnmatchedGroup, UnmatchedRow } from './types'

/** Groups by normalized merchant identity, same convention as merchant_rules
 *  and every other ingestion cache — e.g. every "Round Up" leg that slips
 *  through (a merchant whose text happens to collide, not the sweep itself,
 *  which is excluded from the candidate pool entirely at ingest) collapses
 *  into one reviewable batch instead of N identical rows. */
export function groupUnmatched(unmatched: UnmatchedRow[]): UnmatchedGroup[] {
  const groups = new Map<string, UnmatchedGroup>()
  for (const row of unmatched) {
    const { key, display } = normalizeMerchant(row.original_description)
    if (!groups.has(key)) groups.set(key, { key, label: display, rows: [] })
    groups.get(key)!.rows.push(row)
  }
  return [...groups.values()].sort((a, b) => b.rows.length - a.rows.length)
}

/** Groups by the unordered account pair — a sweep that occasionally reverses
 *  direction (A→B one fortnight, B→A the next) is still one relationship to
 *  the user, not two. Mirrors pairHistoryKey() in lib/transfers/match.ts.
 *  Links missing either leg (shouldn't happen — the matcher's hard gates
 *  require both) are dropped from grouping and rendered individually as a
 *  fallback so nothing silently disappears. */
export function groupSuggested(suggested: TransferLinkRow[]): { groups: SuggestedGroup[]; groupless: TransferLinkRow[] } {
  const groups = new Map<string, SuggestedGroup>()
  const groupless: TransferLinkRow[] = []
  for (const link of suggested) {
    if (!link.from_txn || !link.to_txn) {
      groupless.push(link)
      continue
    }
    const a = link.from_txn.account_id
    const b = link.to_txn.account_id
    const key = a < b ? `${a}:${b}` : `${b}:${a}`
    if (!groups.has(key)) groups.set(key, { key, fromAccountId: a, toAccountId: b, links: [] })
    groups.get(key)!.links.push(link)
  }
  return { groups: [...groups.values()].sort((x, y) => y.links.length - x.links.length), groupless }
}

export function useTransferReview() {
  const { accounts, refreshData } = useData()
  const suggestions = useQueuePage<TransferLinkRow>('transfer_links', 'score', { state: 'suggested' })
  const automatic = useQueuePage<TransferLinkRow>('transfer_links', 'score', { state: 'auto' })
  const legs = useQueuePage<UnmatchedRow>('transactions_analytic', 'date', { transfer_state: 'unmatched' })
  const buckets = useQueuePage<OverflowRow>('transfer_match_overflow', 'amount_cents', {})
  const totals = useReport('transfer overflow', readOverflow)

  const unmatchedTotal = legs.data?.count ?? 0
  const unmatched = legs.data?.rows ?? []
  const suggested = suggestions.data?.rows ?? []
  const auto = automatic.data?.rows ?? []
  const overflow = buckets.data?.rows ?? []

  const [rescanning, setRescanning] = useState(false)
  const [deciding, setDeciding] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [showAuto, setShowAuto] = useState(false)
  const [showOverflow, setShowOverflow] = useState(false)
  const [showUnmatched, setShowUnmatched] = useState(false)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  // A link is selected-by-default (opt-out, not opt-in) unless ambiguous —
  // ambiguous links are never auto-selected regardless of this set, so a
  // blind "select all" can't rubber-stamp a coin-flip pair. Stale ids left
  // behind after a decide are harmless — they just stop matching anything.
  const [deselected, setDeselected] = useState<Set<string>>(new Set())
  const [batchBusy, setBatchBusy] = useState<string | null>(null)
  // Separate from the suggested-pairs state above — different id space
  // (txn ids, not link ids) and a different queue entirely, kept apart so
  // toggling one never has spooky action on the other.
  const [unmatchedExpandedGroups, setUnmatchedExpandedGroups] = useState<Set<string>>(new Set())
  const [unmatchedDeselected, setUnmatchedDeselected] = useState<Set<string>>(new Set())
  const [unmatchedBatchBusy, setUnmatchedBatchBusy] = useState<string | null>(null)
  const [investmentRefreshKey, setInvestmentRefreshKey] = useState(0)

  const namesById = useMemo(() => new Map(accounts.map((account) => [account.id, account.name])), [accounts])
  const accountName = (id: string) => namesById.get(id) ?? 'Unknown account'

  const rescan = async () => {
    setRescanning(true)
    setError('')
    try {
      const { error: fnErr } = await supabase.functions.invoke('link-transfers', { body: { scope: 'all' } })
      if (fnErr) throw fnErr
      setInvestmentRefreshKey((value) => value + 1)
      await refreshData()
    } catch {
      setError('Rescan failed — please try again.')
    } finally {
      setRescanning(false)
    }
  }

  const decide = async (linkId: string, verdict: 'confirmed' | 'rejected' | 'external') => {
    setDeciding(linkId)
    setError('')
    try {
      const { error: fnErr } = await supabase.functions.invoke('decide-transfer', {
        body: { link_id: linkId, verdict },
      })
      if (fnErr) throw fnErr
      await refreshData()
    } catch {
      setError('Could not save that decision — please try again.')
    } finally {
      setDeciding(null)
    }
  }

  const decideLeg = async (txnId: string, verdict: 'rejected' | 'external') => {
    setDeciding(txnId)
    setError('')
    try {
      const { error: fnErr } = await supabase.functions.invoke('decide-transfer', {
        body: { txn_id: txnId, verdict },
      })
      if (fnErr) throw fnErr
      await refreshData()
    } catch {
      setError('Could not save that decision — please try again.')
    } finally {
      setDeciding(null)
    }
  }

  const decideBatch = async (groupKey: string, linkIds: string[], verdict: 'confirmed' | 'rejected' | 'external') => {
    if (linkIds.length === 0) return
    if (linkIds.length > TRANSFER_DECISION_BATCH_LIMIT) {
      setError(`Choose no more than ${TRANSFER_DECISION_BATCH_LIMIT} transfers in one batch.`)
      return
    }
    setBatchBusy(groupKey)
    setError('')
    try {
      const { error: fnErr } = await supabase.functions.invoke('decide-transfer', {
        body: { link_ids: linkIds, verdict },
      })
      if (fnErr) throw fnErr
      await refreshData()
    } catch {
      setError('Could not save that batch — please try again.')
    } finally {
      setBatchBusy(null)
    }
  }

  const decideLegBatch = async (groupKey: string, txnIds: string[], verdict: 'rejected' | 'external') => {
    if (txnIds.length === 0) return
    if (txnIds.length > TRANSFER_DECISION_BATCH_LIMIT) {
      setError(`Choose no more than ${TRANSFER_DECISION_BATCH_LIMIT} transactions in one batch.`)
      return
    }
    setUnmatchedBatchBusy(groupKey)
    setError('')
    try {
      const { error: fnErr } = await supabase.functions.invoke('decide-transfer', {
        body: { txn_ids: txnIds, verdict },
      })
      if (fnErr) throw fnErr
      await refreshData()
    } catch {
      setError('Could not save that batch — please try again.')
    } finally {
      setUnmatchedBatchBusy(null)
    }
  }

  const toggleGroupExpanded = (key: string) =>
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const toggleSelected = (id: string) =>
    setDeselected((prev) => toggleReviewExclusion(prev, id))

  const toggleUnmatchedGroupExpanded = (key: string) =>
    setUnmatchedExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const toggleUnmatchedSelected = (id: string) =>
    setUnmatchedDeselected((prev) => toggleReviewExclusion(prev, id))

  const reports = [suggestions, automatic, legs, buckets, totals]
  const outstanding = (suggestions.data?.count ?? 0) + unmatchedTotal
  const { groups: suggestedGroups, groupless } = groupSuggested(suggested)
  const unmatchedGroups = groupUnmatched(unmatched)
  const overflowSummary = totals.data ?? { bucketCount: 0, legCount: 0, suggestedPairCount: 0 }

  return {
    suggestions,
    automatic,
    legs,
    buckets,
    totals,
    reports,
    unmatchedTotal,
    unmatched,
    suggested,
    auto,
    overflow,
    outstanding,
    suggestedGroups,
    groupless,
    unmatchedGroups,
    overflowSummary,
    rescanning,
    deciding,
    error,
    showAuto,
    setShowAuto,
    showOverflow,
    setShowOverflow,
    showUnmatched,
    setShowUnmatched,
    expandedGroups,
    deselected,
    batchBusy,
    unmatchedExpandedGroups,
    unmatchedDeselected,
    unmatchedBatchBusy,
    investmentRefreshKey,
    accountName,
    rescan,
    decide,
    decideLeg,
    decideBatch,
    decideLegBatch,
    toggleGroupExpanded,
    toggleSelected,
    toggleUnmatchedGroupExpanded,
    toggleUnmatchedSelected,
  }
}
