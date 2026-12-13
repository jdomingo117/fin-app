import ReportStatus from './ReportStatus'
import { useTaxonomy } from '../hooks/useTaxonomy'
import { useConsoleDayLabel } from '../hooks/useConsoleDayLabel'
import { useRedactBalances } from '../hooks/useRedactBalances'
import { formatReconciliationDate } from '../lib/ingestionView'
import { useCallback, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Papa from 'papaparse'
import { supabase } from '../lib/supabaseClient'
import { useData } from '../contexts/DataContext'
import { Button } from './Controls'
import { ConsoleDialogButton } from './console/ConsoleControls'
import { ConsoleWarning, SignedAmount } from './console/ConsoleParts'
import { OperationProgress, OperationStatusPanel } from './OperationStatus'
import UploadHistory from './UploadHistory'
import DropZone from './ingest/DropZone'
import MappingEditor from './ingest/MappingEditor'
import StagingTable from './ingest/StagingTable'
import type { ImportProgress } from './ingest/ImportProgress'
import {
  stageRows, applyAssignments, markFailedCategorizationRows, toTransactionPayload,
  type ColumnMapping, type StagedRow,
} from '../lib/csv/pipeline'
import { runDetectRecurrenceHints } from '../lib/detectRecurrenceHints'
import { profileDisplayName, profileFingerprint } from '../lib/csv/profileFingerprint'
import { sourceRowLimitError } from '../lib/csv/limits'
import { runCategorizationChunks } from '../lib/csv/categorizeChunks'
import { useView } from '../router'

/**
 * The single ingestion engine.
 *
 * Five steps: drop → map → stage → reconcile → commit. The staging step is
 * the centre of gravity: everything that will be written is visible and
 * editable there, because after commit there is no bulk re-categorisation UI
 * to fall back on.
 */

type Props = {
  accountId: string
  accountName: string
  accountType: string
  isConnected?: boolean
  cutoverDate?: string
  onProgress?: (progress: ImportProgress) => void
  onImportStateChange?: (active: boolean) => void
  onReviewTransfers?: () => void
}
type Step = 'upload' | 'mapping' | 'staging' | 'balance' | 'processing' | 'success'

interface Summary {
  inserted: number
  skipped: number
  needsReview: number
  blocked: number
  transfersLinked?: number
  transfersSuggested?: number
  reconciliationAmount?: number | null
  reconciliationDate?: string | null
}

const money = (c: number) =>
  `${c < 0 ? '-' : ''}$${(Math.abs(c) / 100).toLocaleString('en-AU', { minimumFractionDigits: 2 })}`

export default function CSVUploader({
  accountId,
  accountName,
  accountType,
  isConnected,
  cutoverDate,
  onImportStateChange,
  onProgress,
  onReviewTransfers,
}: Props) {
  const { refreshData } = useData()
  const { theme } = useView()
  const consoleStyle = theme === 'console'
  const redacted = useRedactBalances() && consoleStyle
  const Action = consoleStyle ? ConsoleDialogButton : Button
  const formatDay = useConsoleDayLabel()
  const [step, setStep] = useState<Step>('upload')
  const taxonomy = useTaxonomy(step === 'staging')
  const { customSubcategories } = taxonomy
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')

  const [headers, setHeaders] = useState<string[]>([])
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([])
  const [mapping, setMapping] = useState<ColumnMapping | null>(null)
  const [profileExisted, setProfileExisted] = useState(false)
  const [profileLabel, setProfileLabel] = useState('')
  const [sourceFileName, setSourceFileName] = useState('')
  const [profileSaveWarning, setProfileSaveWarning] = useState('')
  const [remember, setRemember] = useState(true)

  const [staged, setStaged] = useState<StagedRow[]>([])
  const [stageStats, setStageStats] = useState<Awaited<ReturnType<typeof stageRows>> | null>(null)
  const focusStagedHeading = useCallback((heading: HTMLHeadingElement | null) => {
    heading?.focus()
  }, [])
  const [categorizing, setCategorizing] = useState(false)
  const [categorizationProgress, setCategorizationProgress] = useState<{ completed: number; total: number; failed: number } | null>(null)
  const [catStats, setCatStats] = useState<{ fromCache: number; fromBank: number; fromAi: number; geminiCalls: number } | null>(null)
  const [categorizationWarning, setCategorizationWarning] = useState('')

  const [currentBalance, setCurrentBalance] = useState('')
  const [summary, setSummary] = useState<Summary | null>(null)
  const [historyVersion, setHistoryVersion] = useState(0)

  useEffect(() => {
    const active = step !== 'upload' && step !== 'success'
    onImportStateChange?.(active)
  }, [step, onImportStateChange])

  useEffect(() => () => onImportStateChange?.(false), [onImportStateChange])

  const reset = () => {
    setStep('upload'); setError(''); setHeaders([]); setRawRows([])
    setMapping(null); setStaged([]); setStageStats(null); setCatStats(null); setCategorizationWarning(''); setCategorizationProgress(null)
    setCurrentBalance(''); setSummary(null)
    setProfileExisted(false); setProfileLabel(''); setSourceFileName('')
    setProfileSaveWarning(''); setRemember(true)
  }

  // ── Step 1: parse locally ──────────────────────────────────────────────
  const handleFile = useCallback((file: File) => {
    setError('')
    setProfileSaveWarning('')
    setSourceFileName(file.name)
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const cols = results.meta.fields ?? []
        if (cols.length === 0) { setError('Could not detect any columns in that CSV.'); return }
        const rows = results.data.filter((r) => Object.keys(r).length > 0)
        if (rows.length === 0) { setError('That CSV has headers but no rows.'); return }
        const rowLimitError = sourceRowLimitError(rows.length)
        if (rowLimitError) { setError(rowLimitError); return }

        setHeaders(cols)
        setRawRows(rows)
        setStep('mapping')
        setBusy(true)
        setStatus('Checking for a saved layout…')

        try {
          // Zero-AI path: a saved profile for this exact header layout.
          const fingerprint = await profileFingerprint(cols)
          const { data: profile, error: profileError } = await supabase
            .from('static_profiles')
            .select('name, mappings')
            .eq('header_fingerprint', fingerprint)
            .maybeSingle()
          if (profileError) throw profileError

          if (profile?.mappings) {
            setMapping(profile.mappings as ColumnMapping)
            setProfileExisted(true)
            setProfileLabel(profile.name)
            // Checked means edits to a recognised mapping are persisted too.
            setRemember(true)
          } else {
            setProfileExisted(false)
            setProfileLabel('')
            setStatus('Detecting columns with AI…')
            const { data, error: fnErr } = await supabase.functions.invoke('analyze-csv', {
              body: { header: cols, sampleRows: rows.slice(0, 5) },
            })
            if (fnErr) throw fnErr
            setMapping(data as ColumnMapping)
          }
        } catch {
          // A failed detection is recoverable: fall back to a blank mapping the
          // user can fill in, rather than dead-ending the import.
          setMapping({ dateCol: cols[0], descCol: cols[1] ?? cols[0] })
          setError('Could not detect the layout automatically — please map the columns below.')
        } finally {
          setBusy(false); setStatus('')
        }
      },
      error: (err) => setError(`Could not parse that CSV: ${err.message}`),
    })
  }, [])

  // ── Step 2 → 3: stage and categorise ───────────────────────────────────
  const goToStaging = async () => {
    if (!mapping) return
    setBusy(true)
    setError('')
    try {
      setCatStats(null)
      setCategorizationWarning('')
      setCategorizationProgress(null)
      const result = await stageRows(rawRows, mapping, accountId)
      setStaged(result.rows)
      setStageStats(result)
      setStep('staging')

      if (remember) {
        // Profile persistence is intentionally non-blocking: categorisation and
        // import continue, but a failure is visible instead of being swallowed.
        void supabase.functions.invoke('upsert-profile', {
          body: {
            headers,
            displayName: profileDisplayName(sourceFileName),
            mappings: mapping,
          },
        }).then(({ error: profileError }) => {
          if (profileError) {
            setProfileSaveWarning(
              'This import can continue, but Halcyon could not save the column layout for next time.',
            )
          } else {
            setProfileSaveWarning('')
          }
        }).catch(() => {
          setProfileSaveWarning(
            'This import can continue, but Halcyon could not save the column layout for next time.',
          )
        })
      }

      if (result.pendingMerchants.length > 0) {
        setCategorizing(true)
        setCategorizationWarning('')
        setStatus(`Categorising ${result.pendingMerchants.length} merchants…`)
        try {
          const categorized = await runCategorizationChunks(result.pendingMerchants, async (merchants) => {
            const { data, error: fnErr } = await supabase.functions.invoke('categorize-merchants', {
              body: { merchants },
            })
            if (fnErr) throw fnErr
            return {
              assignments: data.assignments,
              stats: {
                fromCache: data.stats.fromCache,
                fromBank: data.stats.fromBank ?? 0,
                fromAi: data.stats.fromAi,
                geminiCalls: data.stats.geminiCalls,
              },
            }
          }, ({ completedChunks, totalChunks, failedChunks }) => {
            const failed = failedChunks > 0 ? ` · ${failedChunks} unavailable` : ''
            setStatus(`Categorising ${result.pendingMerchants.length} merchants — batch ${completedChunks} of ${totalChunks}${failed}…`)
            setCategorizationProgress({ completed: completedChunks, total: totalChunks, failed: failedChunks })
          })
          const failedMerchantKeys = new Set(categorized.failedMerchantKeys)
          const resolvedRows = markFailedCategorizationRows(
            applyAssignments(result.rows, categorized.assignments),
            failedMerchantKeys,
          )
          setStaged(resolvedRows)
          setCatStats(categorized.stats)
          const unresolvedRows = resolvedRows.filter((row) => (
            failedMerchantKeys.has(row.merchantKey) && row.needsReview
          )).length
          if (failedMerchantKeys.size > 0) {
            const reviewMessage = unresolvedRows > 0
              ? ` Review ${unresolvedRows} ${unresolvedRows === 1 ? 'row' : 'rows'} before importing.`
              : ''
            setCategorizationWarning(
              `Halcyon couldn’t suggest categories for ${failedMerchantKeys.size} merchant${failedMerchantKeys.size === 1 ? '' : 's'}. Available suggestions were kept.${reviewMessage}`,
            )
          }
        } catch (error) {
          // The runner treats endpoint failures as recoverable per-chunk. This
          // guard remains for unexpected client/runtime failures only.
          setError(error instanceof Error ? error.message : 'Could not prepare categorisation for this statement.')
        } finally {
          setCategorizing(false); setStatus(''); setCategorizationProgress(null)
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not stage this file.')
    } finally {
      setBusy(false)
    }
  }

  // ── Step 4: reconcile ──────────────────────────────────────────────────
  // Skipped entirely for a connected account: Up owns the balance from its
  // cutover date forward, so there is nothing to reconcile — this import is
  // pre-cutover history only, and an anchor row here would fight the one
  // map-provider-accounts already wrote.
  const goToBalance = () => {
    if (isConnected) {
      if (connectedOverlapCount > 0) {
        setError(
          `${connectedOverlapCount} row${connectedOverlapCount === 1 ? '' : 's'} fall on or after ${formatDay(cutoverDate)}. ` +
          'Your bank connection already owns that period; upload an earlier statement instead.',
        )
        return
      }
      void commit()
      return
    }
    setStep('balance')
  }

  // ── Step 5: commit ─────────────────────────────────────────────────────
  const commit = async () => {
    setStep('processing')
    setBusy(true)
    setError('')
    try {
      const batchId = crypto.randomUUID()
      const payload = toTransactionPayload(staged, accountId, batchId)
      const parsedBalance = isConnected
        ? null
        : parseFloat(currentBalance.replace(/[^0-9.-]/g, ''))
      if (parsedBalance !== null && Number.isNaN(parsedBalance)) {
        throw new Error('Enter a valid current balance before importing.')
      }
      const isLiability = accountType === 'Credit Card' || accountType === 'Loan' || accountType === 'Debt'
      const targetBalance = parsedBalance === null
        ? null
        : Math.round((isLiability ? -Math.abs(parsedBalance) : parsedBalance) * 100)
      const blockedCount = staged.filter((r) => r.issues.length > 0).length

      const { data, error: fnErr } = await supabase.functions.invoke('upsert-transactions', {
        body: {
          transactions: payload,
          target_balance: targetBalance,
          file_name: sourceFileName,
          source_row_count: rawRows.length,
          blocked_count: blockedCount,
        },
      })
      if (fnErr) throw fnErr

      // Rescan for internal transfers over exactly the dates this batch
      // touched — link-transfers pads the window itself, so a counterpart
      // leg imported in an earlier, unrelated batch is still found.
      let transfersLinked: number | undefined
      let transfersSuggested: number | undefined
      if (data.inserted > 0 && payload.length > 0) {
        const dates = payload.map((r) => r.date).sort()
        try {
          const { data: linkData } = await supabase.functions.invoke('link-transfers', {
            body: { scope: 'window', from: dates[0], to: dates[dates.length - 1] },
          })
          transfersLinked = linkData?.auto
          transfersSuggested = linkData?.suggested
        } catch {
          // A failed rescan does not block the import — transfers are
          // eligible for the next rescan (manual or the next import).
        }
      }

      // Fire-and-forget, same posture as the connect/extend-history call
      // sites: rows are committed now (unlike categorize-merchants above,
      // which ran during staging, before an id existed), so this is the
      // right point to look for merchants too thin for the deterministic
      // detector yet.
      if (data.inserted > 0) {
        runDetectRecurrenceHints().catch((err) => console.warn('recurrence hint detection failed', err))
      }

      setSummary({
        inserted: data.inserted,
        skipped: data.skipped,
        needsReview: data.needsReview,
        blocked: blockedCount,
        transfersLinked,
        transfersSuggested,
        reconciliationAmount: data.reconciliationAmount,
        reconciliationDate: data.reconciliationDate,
      })
      await refreshData()
      setHistoryVersion((version) => version + 1)
      setStep('success')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import failed.')
      setStep(isConnected ? 'staging' : 'balance')
    } finally {
      setBusy(false)
    }
  }

  const importable = staged.filter((r) => r.include).length
  useEffect(() => {
    const phase = step === 'staging' ? 'review' : step === 'balance' || step === 'processing' ? 'import' : step === 'success' ? 'done' : 'upload'
    onProgress?.({ phase, rows: importable })
  }, [step, importable, onProgress])
  const connectedOverlapCount = isConnected && cutoverDate
    ? staged.filter((r) => r.include && r.date !== null && r.date >= cutoverDate).length
    : 0

  return (
    <div className="grid gap-4">
      {step === 'staging' && <ReportStatus report={taxonomy} label="Custom categories" />}
      {error && (consoleStyle ? (
        <ConsoleWarning role="alert">{error}</ConsoleWarning>
      ) : (
        <div role="alert" className="rounded-[10px] border border-[var(--color-neg)] bg-[var(--color-neg)]/5 px-3 py-2 text-[13px] text-[var(--color-neg)]">
          {error}
        </div>
      ))}
      {profileSaveWarning && (consoleStyle ? (
        <ConsoleWarning role="status">{profileSaveWarning}</ConsoleWarning>
      ) : (
        <div role="status" className="rounded-[10px] border border-[var(--color-warn)] bg-[var(--color-warn)]/5 px-3 py-2 text-[13px] text-ink2">
          {profileSaveWarning}
        </div>
      ))}

      <AnimatePresence mode="wait">
        {step === 'upload' && (
          <motion.div key="upload" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-4">
            <DropZone onFile={handleFile} />
            <UploadHistory accountId={accountId} refreshKey={historyVersion} />
          </motion.div>
        )}

        {step === 'mapping' && (
          <motion.div key="mapping" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-4">
            {busy && <OperationStatusPanel className={consoleStyle ? 'console-operation-panel' : ''} state="working" title="Preparing your statement" description={status || 'Checking the saved layout and preparing a safe mapping. No transaction data has been written.'} />}
            {mapping && (
              <>
                <MappingEditor
                  headers={headers} mapping={mapping} onChange={setMapping}
                  dateFormatConfident={stageStats?.dateFormatConfident ?? true}
                  rememberProfile={remember} onRememberChange={setRemember}
                  profileExisted={profileExisted}
                  profileName={profileLabel}
                />
                <div className={consoleStyle ? 'flex flex-wrap gap-2' : 'flex gap-2'}>
                  <Action onClick={goToStaging} disabled={busy || !mapping.dateCol || !mapping.descCol}>
                    Stage {rawRows.length} rows
                  </Action>
                  <Action variant="ghost" onClick={reset}>Cancel</Action>
                </div>
              </>
            )}
          </motion.div>
        )}

        {step === 'staging' && stageStats && (
          <motion.div key="staging" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-4">
            {consoleStyle && <h3 ref={focusStagedHeading} tabIndex={-1} className="console-module-title" data-module-title>Review statement rows</h3>}
            <div className={consoleStyle ? 'console-staging-summary' : 'flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted'}>
              <span><strong className={consoleStyle ? undefined : 'text-ink'}>{importable}</strong> ready</span>
              {stageStats.stats.badDate > 0 && <span>{stageStats.stats.badDate} bad dates</span>}
              {stageStats.stats.noAmount > 0 && <span>{stageStats.stats.noAmount} without amounts</span>}
              {stageStats.stats.fromBankCategory > 0 && (
                <span>{stageStats.stats.fromBankCategory} categorised by your bank</span>
              )}
              {catStats && (
                <span>
                  {catStats.fromCache} from saved categories, {catStats.fromBank} from the bank
                  {catStats.fromAi > 0 && `, ${catStats.fromAi} from new suggestions`}
                </span>
              )}
            </div>

            {categorizing && <OperationStatusPanel className={consoleStyle ? 'console-operation-panel' : ''} state="working" title="Categorising staged merchants" description="This works on the staged statement only. No transaction data has been written yet.">
              {categorizationProgress && <div className="mt-4"><OperationProgress label="Merchant batches completed" progress={{ kind: 'determinate', current: categorizationProgress.completed, total: categorizationProgress.total }} detail={`${categorizationProgress.completed} of ${categorizationProgress.total} batches completed${categorizationProgress.failed > 0 ? ` · ${categorizationProgress.failed} unavailable` : ''}.`} /></div>}
            </OperationStatusPanel>}

            {categorizationWarning && (consoleStyle ? (
              <ConsoleWarning role="status">{categorizationWarning}</ConsoleWarning>
            ) : (
              <p role="status" className="rounded-[10px] border border-[var(--color-warn)] bg-[var(--color-warn)]/5 px-3 py-2 text-[13px] text-ink2">
                {categorizationWarning}
              </p>
            ))}

            {stageStats.unmappedBankCategories.length > 0 && (
              <p className={consoleStyle ? 'console-ingestion-help' : 'text-[13px] text-ink2'}>
                Halcyon tried to suggest categories for rows with these bank categories:
                {' '}{stageStats.unmappedBankCategories.join(', ')}.
              </p>
            )}

            {isConnected && (consoleStyle ? (
              connectedOverlapCount > 0 ? (
                <ConsoleWarning role="alert">
                  <strong>{connectedOverlapCount}</strong> row{connectedOverlapCount === 1 ? '' : 's'} fall on or after{' '}
                  <strong>{formatDay(cutoverDate)}</strong>, when the bank connection takes over. This file cannot be imported
                  into <span data-console-record-label>{accountName}</span>; choose an earlier statement so transactions are not duplicated.
                </ConsoleWarning>
              ) : (
                <div className="console-ingestion-note-box">
                  <span data-console-record-label>{accountName}</span>'s balance comes from your bank connection. This CSV adds history
                  {cutoverDate ? <> before <strong>{formatDay(cutoverDate)}</strong></> : ''} only, with no balance step.
                </div>
              )
            ) : (
              <div className={`rounded-[10px] border px-3 py-2 text-[12.5px] ${
                connectedOverlapCount > 0
                  ? 'border-[var(--color-neg)] bg-[var(--color-neg)]/5 text-[var(--color-neg)]'
                  : 'border-[var(--hair)] bg-black/[0.02] text-muted'
              }`}>
                {connectedOverlapCount > 0 ? (
                  <>
                    <strong>{connectedOverlapCount}</strong> row{connectedOverlapCount === 1 ? '' : 's'} fall on or after{' '}
                    <strong>{formatDay(cutoverDate)}</strong>, when the bank connection takes over. This file cannot be imported
                    into {accountName}; choose an earlier statement so transactions are not duplicated.
                  </>
                ) : (
                  <>
                    {accountName}'s balance comes from your bank connection. This CSV adds history
                    {cutoverDate ? <> before <strong>{formatDay(cutoverDate)}</strong></> : ''} only, with no balance step.
                  </>
                )}
              </div>
            ))}

            <StagingTable
              rows={staged}
              onChange={setStaged}
              categorizing={categorizing}
              customSubcategories={customSubcategories}
            />

            <div className={consoleStyle ? 'flex flex-wrap gap-2' : 'flex gap-2'}>
              <Action onClick={goToBalance} disabled={busy || categorizing || importable === 0 || connectedOverlapCount > 0}>
                {isConnected ? `Import ${importable} rows` : `Continue (${importable} rows)`}
              </Action>
              <Action variant="ghost" onClick={() => setStep('mapping')}>Back to mapping</Action>
              <Action variant="ghost" onClick={reset}>Cancel</Action>
            </div>
          </motion.div>
        )}

        {step === 'balance' && (
          <motion.div key="balance" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-4">
            <div className="grid gap-2">
              <label className={consoleStyle ? 'console-ingestion-field' : 'grid gap-1.5'}>
                <span className={consoleStyle ? 'console-ingestion-field-label' : 'micro text-muted'}>
                  Current balance of {consoleStyle ? <span data-console-record-label>{accountName}</span> : accountName}
                </span>
                <input
                  type={redacted ? 'password' : 'text'}
                  inputMode="decimal"
                  value={currentBalance}
                  onChange={(e) => setCurrentBalance(e.target.value)}
                  placeholder={redacted ? 'Hidden' : 'e.g. 2450.31'}
                  data-control-variant={consoleStyle ? 'console' : undefined}
                  className={consoleStyle
                    ? 'console-control console-ingestion-input'
                    : 'min-h-[46px] rounded-[10px] border border-[var(--hair)] bg-[var(--input-bg)] px-3.5 text-[14px] outline-none focus:border-accent'}
                />
              </label>
              <p className={consoleStyle ? 'console-ingestion-help' : 'text-[13px] text-ink2'}>
                Your statement shows changes, not the starting point. Telling us today's
                balance lets the ledger be reconciled against it.
              </p>
            </div>

            <div className={consoleStyle ? 'console-ingestion-note-box' : 'rounded-[10px] border border-[var(--hair)] bg-black/[0.02] px-3 py-2 text-[13px] text-ink2'}>
              Halcyon will reconcile the complete account ledger—not just this file—inside the
              same transaction as the import. The final adjustment will be shown after completion
              and remains excluded from spending.
            </div>

            <div className={consoleStyle ? 'flex flex-wrap gap-2' : 'flex gap-2'}>
              <Action onClick={commit} disabled={busy || currentBalance.trim() === ''}>
                Import {importable} rows
              </Action>
              <Action variant="ghost" onClick={() => setStep('staging')}>Back</Action>
            </div>
          </motion.div>
        )}

        {step === 'processing' && (
          <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-2">
            <OperationStatusPanel className={consoleStyle ? 'console-operation-panel' : ''} state="working" title="Committing your statement" description="Writing the reviewed rows and reconciliation together. The server does not expose a row checkpoint for this atomic commit." />
          </motion.div>
        )}

        {step === 'success' && summary && (
          <motion.div key="success" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-3">
            {consoleStyle ? (
              <h3 className="console-module-title" data-module-title>Import complete</h3>
            ) : (
              <p className="text-[14px] font-medium">Import complete</p>
            )}
            {/* Reporting skipped/blocked counts is what makes a silent
                double-import impossible to miss. */}
            <ul className={consoleStyle ? 'console-ingestion-summary-list' : 'grid gap-1 text-[13px] text-muted'}>
              <li><strong className={consoleStyle ? undefined : 'text-ink'}>{summary.inserted}</strong> imported</li>
              {summary.skipped > 0 && (
                <li><strong className={consoleStyle ? undefined : 'text-ink'}>{summary.skipped}</strong> already in your ledger — skipped as duplicates</li>
              )}
              {summary.needsReview > 0 && (
                <li><strong className={consoleStyle ? undefined : 'text-ink'}>{summary.needsReview}</strong> need a category</li>
              )}
              {summary.blocked > 0 && (
                <li><strong className={consoleStyle ? undefined : 'text-ink'}>{summary.blocked}</strong> skipped — unusable date or amount</li>
              )}
              {summary.reconciliationAmount != null && summary.reconciliationDate && (
                <li>
                  Reconciliation entry{' '}
                  {consoleStyle ? (
                    <SignedAmount cents={summary.reconciliationAmount} redacted={redacted} hiddenLabel="Hidden" />
                  ) : (
                    <strong className="text-ink">{money(summary.reconciliationAmount)}</strong>
                  )}
                  {' '}on{' '}
                  <strong className={consoleStyle ? undefined : 'text-ink'}>
                    {consoleStyle
                      ? formatReconciliationDate(summary.reconciliationDate, formatDay)
                      : summary.reconciliationDate}
                  </strong>
                </li>
              )}
              {(summary.transfersLinked ?? 0) > 0 && (
                <li><strong className={consoleStyle ? undefined : 'text-ink'}>{summary.transfersLinked}</strong> internal transfer{summary.transfersLinked === 1 ? '' : 's'} linked automatically</li>
              )}
              {(summary.transfersSuggested ?? 0) > 0 && (
                <li><strong className={consoleStyle ? undefined : 'text-ink'}>{summary.transfersSuggested}</strong> possible transfer{summary.transfersSuggested === 1 ? '' : 's'} need your review in Transfer review</li>
              )}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Action onClick={reset}>Import another file</Action>
              {onReviewTransfers && <Action variant="ghost" onClick={onReviewTransfers}>Review transfers</Action>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
