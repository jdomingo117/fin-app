import TransactionCategoryDrawer from '../../components/TransactionCategoryDrawer'
import BulkCategoryDialog from '../../components/BulkCategoryDialog'
import BulkClassificationDialog from '../../components/BulkClassificationDialog'
import ClassificationRulesDialog from '../../components/ClassificationRulesDialog'
import CategorizationReviewDialog from '../../components/CategorizationReviewDialog'
import type { LedgerWorkspace } from './useLedgerWorkspace'

export default function LedgerDialogs({ workspace, protectDraft, restoreSelector, redacted }: {
  workspace: LedgerWorkspace
  protectDraft?: boolean
  restoreSelector?: string
  redacted?: boolean
}) {
  const {
    selected, setSelectedId, setSelectedIds, refreshData, bulk, selectedTransactions,
    bulkOpen, setBulkOpen, bulkClassificationOpen, setBulkClassificationOpen, rulesOpen, setRulesOpen,
    categorizationReviewOpen, setCategorizationReviewOpen, categorizationReviewScope, reviewSnapshot, reviewScopeInfo,
    reviewEditorId, setReviewEditorId, reviewInvalidated, setReviewInvalidated, reviewSession, setReviewSession,
    batchSkipped, openCategorizationReview,
  } = workspace
  return <>
      <TransactionCategoryDrawer transaction={selected}
        protectDraft={protectDraft}
        redacted={redacted}
        restoreSelector={restoreSelector}
        onClose={() => { setSelectedId(null); setReviewEditorId(null) }}
        onChanged={async () => {
          if (reviewEditorId !== null) setReviewInvalidated(true)
          await refreshData()
        }} />
      {bulkOpen && bulk.data && <BulkCategoryDialog transactions={selectedTransactions} redacted={redacted} onClose={(clearSelection) => {
        setBulkOpen(false)
        if (clearSelection) { setSelectedIds(new Set()) }
      }} onChanged={refreshData} />}
      {bulkClassificationOpen && bulk.data && <BulkClassificationDialog transactions={selectedTransactions} redacted={redacted} onClose={(clearSelection) => {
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
        redacted={redacted}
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
  </>
}
