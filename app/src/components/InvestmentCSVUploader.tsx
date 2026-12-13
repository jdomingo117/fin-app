import { useConsoleDayLabel } from '../hooks/useConsoleDayLabel'
import { useRedactBalances } from '../hooks/useRedactBalances'
import { useEffect, useState } from 'react'
import Papa from 'papaparse'
import { AnimatePresence, motion } from 'framer-motion'
import { supabase } from '../lib/supabaseClient'
import { useData } from '../contexts/DataContext'
import { fmtCents } from '../data'
import { canonicalDecimal, decimalEquals, subtractDecimals } from '../lib/investments/decimal'
import { isVanguardPersonalInvestorCsv, parseVanguardInvestmentRows } from '../lib/investments/vanguard'
import type { InvestmentImport } from '../lib/investments/types'
import { Button } from './Controls'
import { ConsoleDialogButton } from './console/ConsoleControls'
import { ConsoleStat, ConsoleWarning, SignedAmount } from './console/ConsoleParts'
import { OperationStatusPanel, OperationSteps } from './OperationStatus'
import DropZone from './ingest/DropZone'
import type { ImportProgress } from './ingest/ImportProgress'
import { useView } from '../router'

type Step = 'upload' | 'review' | 'reconcile' | 'processing' | 'success'

type Props = {
  accountId: string
  accountName: string
  onProgress?: (progress: ImportProgress) => void
  onImportStateChange?: (active: boolean) => void
  onReviewTransfers?: () => void
}

export default function InvestmentCSVUploader({ accountId, accountName, onImportStateChange, onReviewTransfers, onProgress }: Props) {
  const { refreshData } = useData()
  const formatDay = useConsoleDayLabel()
  const consoleStyle = useView().theme === 'console'
  const redacted = useRedactBalances() && consoleStyle
  const Action = consoleStyle ? ConsoleDialogButton : Button
  const [step, setStep] = useState<Step>('upload')
  const [staged, setStaged] = useState<InvestmentImport | null>(null)
  const [confirmedUnits, setConfirmedUnits] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState<{
    inserted: number
    skipped: number
    units: string
    valuation: { status: 'preserved' | 'revalued' | 'awaiting_price'; value_cents: number; price_date: string | null }
    cashLinks: { auto: number; suggested: number }
  } | null>(null)

  useEffect(() => {
    const active = step !== 'upload' && step !== 'success'
    onImportStateChange?.(active)
  }, [step, onImportStateChange])

  useEffect(() => () => onImportStateChange?.(false), [onImportStateChange])

  const reset = () => {
    setStep('upload'); setStaged(null); setConfirmedUnits(''); setError(''); setResult(null)
  }

  const handleFile = (file: File) => {
    setError('')
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (parsed) => {
        try {
          if (!isVanguardPersonalInvestorCsv(parsed.meta.fields ?? [])) {
            throw new Error('This investment format is not supported yet. Export investment transactions from Vanguard Personal Investor and try again.')
          }
          const next = parseVanguardInvestmentRows(parsed.data)
          setStaged(next)
          setConfirmedUnits(next.summary.calculatedUnits)
          setStep('review')
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : 'Could not read this investment export.')
        }
      },
      error: (parseError) => setError(`Could not parse the CSV: ${parseError.message}`),
    })
  }

  const commit = async () => {
    if (!staged) return
    const canonicalConfirmed = canonicalDecimal(confirmedUnits)
    if (canonicalConfirmed === null) {
      setError('Enter a valid unit balance with no more than 10 decimal places.')
      return
    }
    const importable = staged.activities.filter((activity) => activity.include && activity.tradeDate && activity.activityType && activity.quantity && activity.valueCents !== null && activity.brokerageCents !== null)
    setStep('processing'); setError('')
    const batchId = crypto.randomUUID()
    const rows = importable.map((activity) => ({
      trade_date: activity.tradeDate!,
      activity_type: activity.activityType!,
      quantity: activity.quantity!,
      unit_price: activity.unitPrice,
      value_cents: activity.valueCents!,
      brokerage_cents: activity.brokerageCents!,
      source_label: activity.sourceLabel,
    }))
    if (!decimalEquals(canonicalConfirmed, staged.summary.calculatedUnits)) {
      rows.push({
        trade_date: staged.summary.lastDate ?? new Date().toISOString().slice(0, 10),
        activity_type: 'unit_adjustment',
        quantity: subtractDecimals(canonicalConfirmed, staged.summary.calculatedUnits),
        unit_price: null,
        value_cents: 0,
        brokerage_cents: 0,
        source_label: 'Unit reconciliation adjustment',
      })
    }
    try {
      const { data, error: fnError } = await supabase.functions.invoke('import-investment-activities', {
        body: {
          account_id: accountId,
          platform: staged.platform,
          account_suffix: staged.accountSuffix,
          instrument_identifier_type: staged.instrument.identifierType,
          instrument_identifier: staged.instrument.identifier,
          source_adapter: staged.adapter,
          source_version: staged.adapterVersion,
          upload_batch_id: batchId,
          confirmed_units: canonicalConfirmed,
          rows,
        },
      })
      if (fnError) throw fnError
      setResult({
        inserted: data.inserted,
        skipped: data.skipped,
        units: data.summary.calculated_units,
        valuation: data.valuation,
        cashLinks: { auto: data.cash_links?.auto ?? 0, suggested: data.cash_links?.suggested ?? 0 },
      })
      await refreshData()
      setStep('success')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Investment import failed.')
      setStep('reconcile')
    }
  }

  const blocked = staged?.activities.filter((activity) => !activity.include).length ?? 0
  const importable = staged?.activities.filter((activity) => activity.include).length ?? 0
  useEffect(() => {
    const phase = step === 'reconcile' || step === 'processing' ? 'import' : step === 'success' ? 'done' : step
    onProgress?.({ phase, rows: importable })
  }, [step, importable, onProgress])

  return (
    <div className="grid gap-4">
      {error && (consoleStyle ? <ConsoleWarning role="alert">{error}</ConsoleWarning> : <div role="alert" className="rounded-[10px] border border-[var(--color-neg)] bg-[var(--color-neg)]/5 px-3 py-2 text-[13px] text-[var(--color-neg)]">{error}</div>)}
      <AnimatePresence mode="wait">
        {step === 'upload' && <motion.div key="upload" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-3">
          <DropZone onFile={handleFile} />
          <p className={consoleStyle ? 'console-ingestion-help' : 'text-[13px] text-ink2'}>Supported now: Vanguard Personal Investor managed-fund transaction exports. Your full account number stays in the browser and is not stored.</p>
        </motion.div>}

        {step === 'review' && staged && <motion.div key="review" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-4">
          {consoleStyle ? (
            <div className="console-ingestion-note-box">
              <p className="font-medium text-[var(--console-ink)]">Vanguard Personal Investor detected</p>
              <p className="mt-1" data-console-record-label>{staged.instrument.name} · {staged.instrument.identifier} · account ending {staged.accountSuffix}</p>
            </div>
          ) : (
            <div className="rounded-[12px] border border-[var(--hair)] bg-black/[0.02] p-4">
              <p className="text-[14px] font-semibold">Vanguard Personal Investor detected</p>
              <p className="mt-2 body-copy">{staged.instrument.name} · {staged.instrument.identifier} · account ending {staged.accountSuffix}</p>
            </div>
          )}
          {consoleStyle ? (
            <div className="console-ingestion-metrics">
              <ConsoleStat label="Activities" size="small">{String(staged.summary.activityCount)}</ConsoleStat>
              <ConsoleStat label="Purchases" size="small"><SignedAmount cents={staged.summary.externalContributionsCents} signed={false} colour="neutral" redacted={redacted} hiddenLabel="Hidden" /></ConsoleStat>
              <ConsoleStat label="DRP" size="small"><SignedAmount cents={staged.summary.reinvestedDistributionsCents} signed={false} colour="neutral" redacted={redacted} hiddenLabel="Hidden" /></ConsoleStat>
              <ConsoleStat label="Derived units" size="small">{redacted ? 'Hidden' : staged.summary.calculatedUnits}</ConsoleStat>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric label="Activities" value={String(staged.summary.activityCount)} />
              <Metric label="Purchases" value={fmtCents(staged.summary.externalContributionsCents)} />
              <Metric label="DRP" value={fmtCents(staged.summary.reinvestedDistributionsCents)} />
              <Metric label="Derived units" value={staged.summary.calculatedUnits} />
            </div>
          )}
          <div className={consoleStyle ? 'console-staging-table-wrap overflow-x-auto' : 'overflow-x-auto rounded-[10px] border border-[var(--hair)]'}>
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <caption className="sr-only">Managed-investment activities staged for import</caption>
              <thead className={consoleStyle ? undefined : 'bg-black/[0.025] text-muted'}><tr className={consoleStyle ? 'console-staging-head-row' : undefined}><th className="p-3">Date</th><th>Activity</th><th>Units</th><th>Unit price</th><th>Value</th><th>Status</th></tr></thead>
              <tbody>{staged.activities.map((activity) => <tr key={activity.id} className={consoleStyle ? 'console-staging-row' : 'border-t border-[var(--hair-soft)]'}>
                <td className="p-3">{activity.tradeDate ? consoleStyle ? formatDay(activity.tradeDate) : activity.tradeDate : 'Invalid'}</td>
                <td data-console-record-label={consoleStyle || undefined}>{activity.activityType?.replace(/_/g, ' ') ?? activity.sourceLabel}</td>
                <td className={consoleStyle ? 'tabular-nums' : 'font-mono'}>{redacted ? 'Hidden' : (activity.quantity ?? '—')}</td>
                <td className={consoleStyle ? 'tabular-nums' : 'font-mono'}>{redacted ? 'Hidden' : (activity.unitPrice ? `$${activity.unitPrice}` : '—')}</td>
                <td className={consoleStyle ? 'tabular-nums' : 'font-mono'}>
                  {consoleStyle
                    ? activity.valueCents === null
                      ? '—'
                      : <SignedAmount cents={activity.valueCents} signed={false} colour="neutral" redacted={redacted} hiddenLabel="Hidden" />
                    : activity.valueCents === null ? '—' : fmtCents(activity.valueCents)}
                </td>
                <td className={consoleStyle ? undefined : (activity.include ? 'text-pos' : 'text-neg')}>
                  {consoleStyle
                    ? <span className="console-staging-tag" data-tone={activity.include ? 'ready' : 'bad-date'}>{activity.include ? 'Ready' : activity.issues.join(', ')}</span>
                    : activity.include ? 'Ready' : activity.issues.join(', ')}
                </td>
              </tr>)}</tbody>
            </table>
          </div>
          {blocked > 0 && (consoleStyle ? (
            <ConsoleWarning role="alert">{blocked} blocked row{blocked === 1 ? '' : 's'} must be corrected in the source export before import.</ConsoleWarning>
          ) : (
            <p role="alert" className="text-[13px] font-medium text-neg">{blocked} blocked row{blocked === 1 ? '' : 's'} must be corrected in the source export before import.</p>
          ))}
          <div className={consoleStyle ? 'flex flex-wrap gap-2' : 'flex gap-2'}><Action onClick={() => setStep('reconcile')} disabled={importable === 0 || blocked > 0}>Continue with {importable} activities</Action><Action variant="ghost" onClick={reset}>Cancel</Action></div>
        </motion.div>}

        {step === 'reconcile' && staged && <motion.div key="reconcile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-4">
          <div>
            {consoleStyle ? <h3 className="console-module-title" data-module-title>Confirm the unit balance</h3> : <p className="text-[14px] font-semibold">Confirm the unit balance</p>}
            <p className={consoleStyle ? 'console-ingestion-help mt-1' : 'mt-1 text-[13px] text-ink2'}>Halcyon calculated {redacted ? 'Hidden' : staged.summary.calculatedUnits} units from the complete export. Compare this once with the units Vanguard currently shows.</p>
          </div>
          <label className={consoleStyle ? 'console-ingestion-field max-w-[340px]' : 'grid max-w-[340px] gap-1.5'}>
            <span className={consoleStyle ? 'console-ingestion-field-label' : 'micro text-muted'}>Current units in {consoleStyle ? <span data-console-record-label>{accountName}</span> : accountName}</span>
            <input
              type={redacted ? 'password' : 'text'}
              value={confirmedUnits}
              onChange={(event) => setConfirmedUnits(event.target.value)}
              inputMode="decimal"
              data-control-variant={consoleStyle ? 'console' : undefined}
              className={consoleStyle
                ? 'console-control console-ingestion-input'
                : 'min-h-[46px] rounded-[10px] border border-[var(--hair)] bg-[var(--input-bg)] px-3.5 font-mono text-[14px] outline-none focus:border-accent'}
            />
          </label>
          {canonicalDecimal(confirmedUnits) && !decimalEquals(canonicalDecimal(confirmedUnits)!, staged.summary.calculatedUnits) && (consoleStyle ? (
            <ConsoleWarning>
              The confirmed balance differs from the activity by <strong>{redacted ? 'Hidden' : `${subtractDecimals(canonicalDecimal(confirmedUnits)!, staged.summary.calculatedUnits)} units`}</strong>. Halcyon will record a visible unit reconciliation adjustment rather than rewriting a transaction.
            </ConsoleWarning>
          ) : (
            <div className="rounded-[10px] border border-[var(--color-warn)] bg-[var(--color-warn)]/5 px-3 py-2 text-[12.5px]">The confirmed balance differs from the activity by <strong>{subtractDecimals(canonicalDecimal(confirmedUnits)!, staged.summary.calculatedUnits)} units</strong>. Halcyon will record a visible unit reconciliation adjustment rather than rewriting a transaction.</div>
          ))}
          <div className={consoleStyle ? 'flex flex-wrap gap-2' : 'flex gap-2'}><Action onClick={commit}>Confirm and import</Action><Action variant="ghost" onClick={() => setStep('review')}>Back</Action></div>
        </motion.div>}

        {step === 'processing' && <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-2"><OperationStatusPanel className={consoleStyle ? 'console-operation-panel' : ''} state="working" title="Importing your investment activity" description="The import is writing activities, reconciling the confirmed unit balance and checking existing valuation/linking data. The service does not expose per-activity progress, so this remains a named activity state."><OperationSteps steps={[
          { id: 'validate', label: 'Validating the confirmed holding', state: 'complete' },
          { id: 'write', label: 'Writing investment activities', state: 'current' },
          { id: 'reconcile', label: 'Reconciling valuation and cash links', state: 'upcoming' },
        ]} label="Investment import stages" /></OperationStatusPanel></motion.div>}
        {step === 'success' && result && <motion.div key="success" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-3">
          {consoleStyle ? (
            <h3 className="console-module-title" data-module-title>{result.inserted === 0 ? 'No new investment activity' : 'Investment activity imported'}</h3>
          ) : (
            <p className="text-[15px] font-semibold">{result.inserted === 0 ? 'No new investment activity' : 'Investment activity imported'}</p>
          )}
          <ul className={consoleStyle ? 'console-ingestion-summary-list' : 'grid gap-2 body-copy'}>
            <li><strong className={consoleStyle ? undefined : 'text-ink'}>{result.inserted}</strong> activities imported</li>
            {result.skipped > 0 && <li><strong className={consoleStyle ? undefined : 'text-ink'}>{result.skipped}</strong> duplicates skipped</li>}
            <li><strong className={consoleStyle ? undefined : 'text-ink'}>{redacted ? 'Hidden' : result.units}</strong> units held</li>
          </ul>
          {result.valuation.status === 'preserved' && <p className={consoleStyle ? 'console-ingestion-help' : 'text-[12.5px] text-muted'}>No monetary data changed. Your existing valuation of {consoleStyle ? <SignedAmount cents={result.valuation.value_cents} signed={false} colour="neutral" redacted={redacted} hiddenLabel="Hidden" /> : <strong className="text-ink">{fmtCents(result.valuation.value_cents)}</strong>}{result.valuation.price_date ? ` as at ${formatDay(result.valuation.price_date.slice(0, 10))}` : ''} was preserved.</p>}
          {result.valuation.status === 'revalued' && <p className={consoleStyle ? 'console-ingestion-help' : 'text-[12.5px] text-muted'}>The account was revalued from the verified NAV already on file{result.valuation.price_date ? `, dated ${formatDay(result.valuation.price_date.slice(0, 10))}` : ''}. No live provider request was required.</p>}
          {result.valuation.status === 'awaiting_price' && <p className={consoleStyle ? 'console-ingestion-help' : 'text-[12.5px] text-muted'}>The activity is recorded, but a verified price is not yet available for all of it. Your last valid value is retained until the next NAV refresh.</p>}
          {(result.cashLinks.auto > 0 || result.cashLinks.suggested > 0) && <p className={consoleStyle ? 'console-ingestion-help' : 'text-[12.5px] text-muted'}>
            <strong className={consoleStyle ? undefined : 'text-ink'}>{result.cashLinks.auto}</strong> bank movement{result.cashLinks.auto === 1 ? '' : 's'} linked automatically
            {result.cashLinks.suggested > 0 ? <> · <strong className={consoleStyle ? undefined : 'text-ink'}>{result.cashLinks.suggested}</strong> need review in Transfer review</> : null}.
          </p>}
          <div className="flex flex-wrap gap-2">
            <Action onClick={reset}>Import another export</Action>
            {onReviewTransfers && <Action variant="ghost" onClick={onReviewTransfers}>Review transfers</Action>}
          </div>
        </motion.div>}
      </AnimatePresence>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-[10px] border border-[var(--hair)] p-3"><p className="micro text-muted">{label}</p><p className="mt-1 text-[15px] font-semibold tabular-nums">{value}</p></div>
}
