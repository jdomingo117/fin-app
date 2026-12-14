import { useEffect, useState, type CSSProperties } from 'react'
import { useBudget } from '../../contexts/BudgetContext'
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges'
import { Screen } from '../../components/Screen'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { GlassSurface } from '../../components/console/GlassSurface'
import { ConsoleSelect } from '../../components/console/ConsoleControls'
import { ConsoleConfirmDialog } from '../../components/console/ConsoleConfirmDialog'
import { ConsoleEmpty } from '../../components/console/ConsoleParts'
import { IconChip, accountLook } from '../../components/console/IconChip'
import { WorkflowSkeleton, WorkflowStatus } from '../../components/console/WorkflowHub'
import CSVUploader from '../../components/CSVUploader'
import InvestmentCSVUploader from '../../components/InvestmentCSVUploader'
import ReportStatus from '../../components/ReportStatus'
import { useView } from '../../router'
import {
  accountIdentityLabel,
  accountImportStatus,
  accountOptionLabel,
} from '../../lib/ingestion/accountSelection'
import { INGESTION_STEPS, ingestionStepState } from '../../lib/ingestionView'
import { useIngestionWorkspace } from './useIngestionWorkspace'
import '../console-ingestion.css'

export default function ConsoleIngestion() {
  const {
    identifiers,
    accounts,
    accountId,
    account,
    selectAccount,
    importActive,
    setImportActive,
    progress,
    setProgress,
  } = useIngestionWorkspace()
  const { go } = useView()
  const { guardTaskNavigation } = useBudget()
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null)

  useUnsavedChanges(importActive, true)
  useEffect(() => {
    if (!importActive) {
      setPendingLeave(null)
      return
    }
    return guardTaskNavigation((proceed) => {
      setPendingLeave(() => proceed)
    })
  }, [importActive, guardTaskNavigation])

  const { activeStep, dockLabel, dockValue, uploadTitle } = ingestionStepState(account?.type, progress)

  return (
    <Screen>
      <WorkflowStatus label={dockLabel}>{dockValue}</WorkflowStatus>

      <ol className="console-ingestion-steps" aria-label="Statement import progress">
        {INGESTION_STEPS.map((label, index) => {
          const done = index < activeStep || progress.phase === 'done'
          const current = index === activeStep
          return (
            <li key={label} aria-current={current ? 'step' : undefined} data-done={done}>
              <span aria-hidden="true">{done ? '✓' : index + 1}</span>
              <span className="console-ingestion-step-label">{label}</span>
            </li>
          )
        })}
      </ol>

      {identifiers.pending && !identifiers.error && !accounts.length ? (
        <WorkflowSkeleton label="Loading eligible accounts" />
      ) : (
        <div className="console-ingestion-stack">
          <ConsoleModule title="Target account" order={0}>
            <ReportStatus report={identifiers} label="Account identifiers" />
            {accounts.length === 0 ? (
              <ConsoleEmpty as="p">
                Create an account to import its transactions.
              </ConsoleEmpty>
            ) : (
              <div className="console-ingestion-controls">
                <label className="console-ingestion-field">
                  <span className="console-ingestion-field-label">Import into</span>
                  <ConsoleSelect
                    value={accountId}
                    onChange={selectAccount}
                    disabled={importActive}
                    describedBy="target-account-help"
                    inputClassName="min-h-11"
                  >
                    <option value="" disabled>Choose an account…</option>
                    {accounts.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {accountOptionLabel(candidate)}
                      </option>
                    ))}
                  </ConsoleSelect>
                </label>

                {account ? (
                  <div className="console-ingestion-account-summary">
                    <IconChip look={accountLook(account.type)} />
                    <div className="console-ingestion-account-copy">
                      <span data-console-record-label>
                        <strong>{account.name}</strong> · {account.type}
                      </span>
                      <span data-console-record-label>
                        {accountIdentityLabel(account)} · {accountImportStatus(account)}
                      </span>
                    </div>
                  </div>
                ) : null}

                <p id="target-account-help" className="console-ingestion-help">
                  {importActive
                    ? 'Finish or cancel this import to choose a different account.'
                    : account
                      ? 'Halcyon checks for duplicates in this account and skips any it finds.'
                      : 'Choose the ledger this statement belongs to before selecting a file.'}
                </p>
              </div>
            )}
          </ConsoleModule>

          {!account && accounts.length > 0 && (
            <ConsoleModule title="Statement upload" order={1}>
              <ConsoleEmpty as="p">
                Choose a target account above to open its statement importer and upload history.
              </ConsoleEmpty>
            </ConsoleModule>
          )}

          {account && (
            <GlassSurface
              as="section"
              material="hub"
              className="console-module"
              aria-label={uploadTitle ?? 'Review statement rows'}
              style={{ '--console-module-order': 1 } as CSSProperties}
            >
              {uploadTitle && (
                <header>
                  <h2 data-module-title className="console-module-title">{uploadTitle}</h2>
                </header>
              )}
              {account.type === 'Invest' ? (
                <InvestmentCSVUploader
                  key={account.id}
                  accountId={account.id}
                  accountName={account.name}
                  onImportStateChange={setImportActive}
                  onProgress={setProgress}
                  onReviewTransfers={() => go('transfers')}
                />
              ) : (
                <CSVUploader
                  key={account.id}
                  accountId={account.id}
                  accountName={account.name}
                  accountType={account.type}
                  isConnected={Boolean(account.accountConnectionId || account.balanceSource === 'bank_provider')}
                  cutoverDate={account.cutoverDate}
                  onImportStateChange={setImportActive}
                  onProgress={setProgress}
                  onReviewTransfers={() => go('transfers')}
                />
              )}
            </GlassSurface>
          )}
        </div>
      )}
      <ConsoleConfirmDialog
        open={pendingLeave !== null}
        title="Leave this import?"
        description="You’ll need to stage this statement again."
        confirmLabel="Leave import"
        cancelLabel="Stay"
        onCancel={() => setPendingLeave(null)}
        onConfirm={() => {
          const proceed = pendingLeave
          setPendingLeave(null)
          proceed?.()
        }}
      />
    </Screen>
  )
}
