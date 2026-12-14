import { AnimatePresence, motion } from 'framer-motion'
import { useAuth } from '../../contexts/AuthContext'
import { useConsoleDayLabel } from '../../hooks/useConsoleDayLabel'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { QueueNavigation } from '../../components/QueueNavigation'
import ReportStatus from '../../components/ReportStatus'
import InvestmentCashLinker from '../../components/InvestmentCashLinker'
import { OperationStatusPanel } from '../../components/OperationStatus'
import { WorkflowSkeleton, WorkflowStatus } from '../../components/console/WorkflowHub'
import { ConsoleHeroArt } from '../../components/console/ConsoleHub'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleRow, ConsoleWarning, SignedAmount } from '../../components/console/ConsoleParts'
import { transferLook } from '../../components/console/IconChip'
import { useConsoleReducedMotion } from '../../components/console/motion'
import { SuggestedGroupPanel } from '../../components/transfers/SuggestedGroupPanel'
import { UnmatchedGroupPanel } from '../../components/transfers/UnmatchedGroupPanel'
import { LinkCard } from '../../components/transfers/LinkCard'
import { useTransferReview } from '../../components/transfers/useTransferReview'

export default function ConsoleOskoLinker() {
  const { user, tenantId } = useAuth()
  return <ConsoleTransferQueues key={JSON.stringify([user?.id, tenantId])} />
}

function ConsoleTransferQueues() {
  const formatDay = useConsoleDayLabel()
  const redacted = useRedactBalances()
  const reduced = useConsoleReducedMotion()
  const {
    suggestions,
    automatic,
    legs,
    buckets,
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
  } = useTransferReview()

  if (reports.some((report) => report.error)) {
    return (
      <>
        <WorkflowStatus label="To review">Unavailable</WorkflowStatus>
        {reports.filter((report) => report.error).map((report, index) => (
          <ReportStatus key={index} report={report} label="Transfer review" />
        ))}
      </>
    )
  }

  if (reports.some((report) => report.pending && !report.data)) {
    return <WorkflowSkeleton label="Loading transfer suggestions" />
  }

  const status = <WorkflowStatus label="To review">{outstanding}</WorkflowStatus>

  const scanButton = (
    <ConsoleButton onClick={rescan} disabled={rescanning}>
      {rescanning ? 'Scanning…' : 'Scan your ledger for internal transfers'}
    </ConsoleButton>
  )

  const emptyMessage = (
    <p className="console-transfers-note">
      No internal transfers pending review. Import statements from more than one account
      to start finding them, or scan what's already in your ledger.
    </p>
  )

  const cleared = outstanding === 0 && !overflow.length ? (
    <div className="console-transfer-cleared">
      <div aria-hidden="true">
        <ConsoleHeroArt id="dashboard" art={{ label: 'All reconciled', percent: 100 }} reduced={reduced} />
      </div>
      <h3 className="console-module-title" data-module-title>All reconciled</h3>
      {emptyMessage}
      <div>{scanButton}</div>
    </div>
  ) : undefined

  if (!suggestions.data?.count && !automatic.data?.count && unmatchedTotal === 0 && overflow.length === 0) {
    return (
      <div className="grid gap-4">
        <InvestmentCashLinker refreshKey={investmentRefreshKey} />
        {rescanning && (
          <OperationStatusPanel
            className="console-operation-panel"
            state="working"
            title="Scanning your ledger for transfers"
            description="Replacing the bounded review queue with the latest matches. No transfer decision is being changed."
          />
        )}
        {status}
        {error && <ConsoleWarning role="alert">{error}</ConsoleWarning>}
        {cleared}
      </div>
    )
  }

  return (
    <div className="grid gap-5 console-transfer-queue">
      {status}
      <InvestmentCashLinker refreshKey={investmentRefreshKey} />
      {error && <ConsoleWarning role="alert">{error}</ConsoleWarning>}

      {rescanning && (
        <OperationStatusPanel
          className="console-operation-panel"
          state="working"
          title="Scanning your ledger for transfers"
          description="Replacing the bounded review queue with the latest matches. No transfer decision is being changed."
        />
      )}

      {cleared ?? (
        <div className="console-transfers-header">
          <p className="console-transfers-summary">
            {suggested.length > 0 ? (
              <>
                <strong>{suggestions.data?.count}</strong> {suggestions.data?.count === 1 ? 'transfer needs' : 'transfers need'} your review
                {overflowSummary.suggestedPairCount > 1 && <> across {overflowSummary.suggestedPairCount} account pairs</>}
              </>
            ) : unmatchedTotal ? (
              'No suggested pairs. Review possible transfers below.'
            ) : (
              'Everything is reviewed.'
            )}
          </p>
          <ConsoleButton onClick={rescan} disabled={rescanning}>
            {rescanning ? 'Scanning…' : 'Rescan ledger'}
          </ConsoleButton>
        </div>
      )}

      {overflow.length > 0 && (
        <div className="console-transfer-notice">
          <ConsoleWarning>
            <strong>{overflowSummary.bucketCount}</strong> repetitive amount
            {overflowSummary.bucketCount === 1 ? ' group was' : ' groups were'} skipped rather than paired unsafely
            {' '}(<strong>{overflowSummary.legCount}</strong> transactions).{' '}
            <ConsoleButton
              variant="link"
              onClick={() => setShowOverflow((shown) => !shown)}
              aria-expanded={showOverflow}
            >
              {showOverflow ? 'Hide amounts' : `Review ${overflowSummary.bucketCount} amount ${overflowSummary.bucketCount === 1 ? 'group' : 'groups'}`}
            </ConsoleButton>
          </ConsoleWarning>
          <AnimatePresence>
            {showOverflow && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="console-transfer-sublist overflow-hidden"
              >
                <QueueNavigation label="Overflow amount pages" queue={buckets} />
                {overflow.map((bucket) => (
                  <div key={bucket.amount_cents} className="console-transfer-bucket">
                    <strong>
                      <SignedAmount cents={bucket.amount_cents} signed={false} colour="neutral" redacted={redacted} hiddenLabel="Hidden" />
                    </strong>
                    {' · '}{bucket.leg_count} possible legs; the matcher left them unpaired and they may appear in Possible transfers below.
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {unmatchedTotal > 0 && (
        <div className="console-transfer-notice">
          <ConsoleWarning>
            <strong>{unmatchedTotal}</strong> transaction{unmatchedTotal === 1 ? '' : 's'} look{unmatchedTotal === 1 ? 's' : ''} like a transfer but no matching pair was found.
            They're counted as regular income or spending until you say otherwise.
            {unmatchedTotal > 500 && <> Showing the most recent 500.</>}{' '}
            <ConsoleButton
              variant="link"
              onClick={() => setShowUnmatched((shown) => !shown)}
              aria-expanded={showUnmatched}
            >
              {showUnmatched ? 'Hide' : 'Review them'}
            </ConsoleButton>
          </ConsoleWarning>
        </div>
      )}

      {suggestedGroups.length > 0 && (
        <div className="grid gap-3">
          {suggestedGroups.map((group) => (
            <SuggestedGroupPanel
              key={group.key}
              group={group}
              accountName={accountName}
              expanded={expandedGroups.has(group.key)}
              onToggleExpand={() => toggleGroupExpanded(group.key)}
              deselected={deselected}
              onToggleSelect={toggleSelected}
              busy={batchBusy === group.key}
              onBulkDecide={(linkIds, verdict) => decideBatch(group.key, linkIds, verdict)}
            />
          ))}
        </div>
      )}

      <QueueNavigation label="Suggested transfer pages" queue={suggestions} />

      {groupless.length > 0 && (
        <div className="grid gap-3">
          {groupless.map((link) => (
            <LinkCard
              key={link.id}
              link={link}
              accountName={accountName}
              busy={deciding === link.id}
              onDecide={(verdict) => decide(link.id, verdict)}
            />
          ))}
        </div>
      )}

      {auto.length > 0 && (
        <div className="grid min-w-0 gap-2">
          <button
            type="button"
            onClick={() => setShowAuto((shown) => !shown)}
            aria-expanded={showAuto}
            className="console-transfers-disclosure"
          >
            <span aria-hidden="true" className={`transition-transform ${showAuto ? 'rotate-90' : ''}`}>›</span>
            <span>Linked automatically ({automatic.data?.count})</span>
          </button>
          <AnimatePresence>
            {showAuto && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="grid min-w-0 gap-2 overflow-hidden"
              >
                <QueueNavigation label="Automatic transfer pages" queue={automatic} />
                <ul className="console-rows" aria-label="Automatically linked transfers">
                  {auto.map((link) => (
                    <ConsoleRow
                      key={link.id}
                      lead={{ look: transferLook }}
                      recordLabel
                      name={`${accountName(link.from_txn?.account_id ?? '')} → ${accountName(link.to_txn?.account_id ?? '')}`}
                      meta={formatDay(link.from_txn?.date) ?? undefined}
                      amount={link.from_txn ? {
                        cents: Math.abs(link.from_txn.amount),
                        signed: false,
                        colour: 'neutral',
                        redacted,
                        hiddenLabel: 'Hidden',
                      } : undefined}
                      action={
                        <ConsoleButton
                          onClick={() => decide(link.id, 'rejected')}
                          disabled={deciding === link.id}
                        >
                          Undo
                        </ConsoleButton>
                      }
                    />
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {unmatched.length > 0 && (
        <AnimatePresence>
          {showUnmatched && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="grid min-w-0 gap-3 overflow-hidden"
            >
              <QueueNavigation label="Unmatched transfer pages" queue={legs} />
              {unmatchedGroups.map((group) => (
                <UnmatchedGroupPanel
                  key={group.key}
                  group={group}
                  accountName={accountName}
                  expanded={unmatchedExpandedGroups.has(group.key)}
                  onToggleExpand={() => toggleUnmatchedGroupExpanded(group.key)}
                  deselected={unmatchedDeselected}
                  onToggleSelect={toggleUnmatchedSelected}
                  busy={unmatchedBatchBusy === group.key}
                  onBulkDecide={(txnIds, verdict) => decideLegBatch(group.key, txnIds, verdict)}
                  onSingleDecide={(txnId, verdict) => decideLeg(txnId, verdict)}
                  singleBusy={deciding}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  )
}
