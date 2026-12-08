import { useEffect, useMemo, useState, type ReactNode } from 'react'
import ReportStatus from '../../components/ReportStatus'
import ConsoleHub, { cumulativeValues, type ConsoleEntry } from '../../components/console/ConsoleHub'
import { ConsoleButton, ConsoleMenu } from '../../components/console/ConsoleControls'
import { ConsoleEmpty } from '../../components/console/ConsoleParts'
import { FocusRow } from '../../components/console/FocusRow'
import { useData } from '../../contexts/DataContext'
import { categoryDisplayName, type Account } from '../../data'
import { useReport } from '../../hooks/useReport'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { dateRangeLabel, iso, MIN_DATE } from '../../lib/period'
import { cashFlow, largestExpense, type ExpenseFilter } from '../../lib/reports'
import {
  comparisonWindow, customRangeError, presetRange, rangeFor, spendingPresets, spendingSummary,
  type SpendingRange,
} from '../../lib/spending'
import { SpendingAccountsMenu, SpendingDateMenu } from './SpendingFilters'
import { SpendingByCategory, SpendingByWeekday, SpendingOverTime } from './SpendingModules'
import { SpendingTransactions } from './SpendingTransactions'
import './console-spending.css'

const selectableTypes: readonly Account['type'][] = ['Liquid', 'Savings', 'Credit Card']

export type SpendingFocus = { source?: string; category?: string; from?: string; to?: string } | null

export default function ConsoleSpendingHub({ entry, onBack, tabs, recurring, focus: link, navigationKey }: {
  entry?: ConsoleEntry; onBack: () => void; tabs: ReactNode; recurring: ReactNode | null
  focus: SpendingFocus; navigationKey: string
}) {
  const today = iso(new Date())
  const redacted = useRedactBalances()
  const { accounts } = useData()
  const selectable = useMemo(() => accounts.filter(account => selectableTypes.includes(account.type)), [accounts])
  const [range, setRange] = useState<SpendingRange>(() => presetRange('month', today))
  const [excluded, setExcluded] = useState<string[] | null>(null)
  const [focus, setFocus] = useState<string | null>(null)

  // An Overview link opens one investigation. Apply it once per navigation entry.
  useEffect(() => {
    if (link?.source !== 'dashboard-insight') return
    if (link.from && link.to) setRange(rangeFor(link.from, link.to, today))
    setFocus(link.category ?? null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigationKey])

  const included = excluded === null ? [] : selectable.filter(account => !excluded.includes(account.id))
  const selected = included.length ? included.map(account => account.id) : null
  const comparison = comparisonWindow(range)
  const categories = focus ? [focus] : []
  const ready = accounts.length > 0
  const current = useReport(['spending', range.from, range.to, selected, categories], tenant => cashFlow(tenant, {
    p_from: range.from, p_to: range.to, p_account_ids: selected ?? undefined, p_bucket: 'day', p_categories: categories,
  }), ready)
  const compared = useReport(['spending comparison', comparison.from, comparison.to, selected, categories], tenant => cashFlow(tenant, {
    p_from: comparison.from, p_to: comparison.to, p_account_ids: selected ?? undefined, p_bucket: 'month', p_categories: categories,
  }), ready)
  const filter: ExpenseFilter = { accounts: selected, from: range.from, to: range.to, categories, subcats: [], query: '', lo: null, hi: null }
  const largest = useReport(['spending largest', filter], tenant => largestExpense(tenant, filter), ready)
  const summary = current.data && compared.data ? spendingSummary(current.data, compared.data, range, focus) : null
  const days = current.data?.buckets ?? []

  const changed = range.preset !== 'month' || selected !== null || focus !== null
  const reset = () => { setRange(presetRange('month', today)); setExcluded(null); setFocus(null) }
  const against = comparison.basis === 'same-days-last-month' ? 'the same days last month' : `the previous ${summary?.days ?? ''} days`
  const change = summary?.changePct
  const presetName = spendingPresets.find(preset => preset.id === range.preset)?.label ?? 'Custom range'

  const filters = recurring ? undefined : <div className="console-spending-filters" role="toolbar" aria-label="Spending filters">
    <ConsoleMenu label={presetName} value={dateRangeLabel(range.from, range.to)} panelLabel="Date range">
      {close => <SpendingDateMenu range={range} today={today} earliest={MIN_DATE} check={customRangeError}
        onChange={next => { setRange(next); close() }} />}
    </ConsoleMenu>
    {selectable.length > 0 && <ConsoleMenu label="Accounts" panelLabel="Accounts"
      value={selected === null ? 'All accounts' : included.length === selectable.length ? 'Cash and credit accounts'
        : included.map(account => account.name).join(', ')}>
      {() => <SpendingAccountsMenu accounts={selectable} excluded={selected === null ? null : excluded}
        range={range} redacted={redacted} onChange={setExcluded} />}
    </ConsoleMenu>}
    {focus && <ConsoleButton className="console-spending-chip" aria-label={`Clear category filter: ${categoryDisplayName(focus)}`}
      onClick={() => setFocus(null)}>
      Category: {categoryDisplayName(focus)} <span aria-hidden="true">×</span>
    </ConsoleButton>}
    {changed && <ConsoleButton variant="link" onClick={reset}>Reset filters</ConsoleButton>}
  </div>

  return <ConsoleHub id="expenses" title="Spending" onBack={onBack} tabs={tabs} filters={filters} redacted={redacted}
    entry={entry ? { ...entry, origin: { art: entry.origin?.art } } : undefined}
    period={`${dateRangeLabel(range.from, range.to, true)} · compared with ${dateRangeLabel(comparison.from, comparison.to, true)}`}
    figure={{ label: focus ? `${categoryDisplayName(focus)} spending` : 'Spent', cents: summary?.spent }}
    strip={summary ? [
      { label: `Against ${against}`, text: change === null ? 'Nothing to compare'
        : change === 0 ? 'Level' : `${change! > 0 ? '+' : '−'}${Math.abs(change!)}%` },
      { label: 'Daily average', cents: summary.dailyAverage },
      { label: 'Transactions', text: String(summary.count) },
      { label: 'Largest purchase', cents: largest.data ? -largest.data.amount : undefined,
        placeholder: largest.pending ? 'Loading' : largest.error ? 'Unavailable' : 'None in this range' },
    ] : []}
    art={days.length ? { label: 'Cumulative spending', values: cumulativeValues(days.map(day => day.gross_cents)) } : entry?.art}>
    {recurring ?? (!ready ? <ConsoleEmpty as="p">Add an account to see your spending.</ConsoleEmpty> : <>
      <ReportStatus report={current} label="Spending" />
      <ReportStatus report={compared} label="Comparison spending" />
      <div className="console-spending">
        <FocusRow label="Spending analysis" className="console-spending-primary">
          <SpendingOverTime days={days} range={range} redacted={redacted} />
          <SpendingByCategory summary={summary} against={against} focus={focus} redacted={redacted}
            onFocus={category => setFocus(value => value === category ? null : category)} />
        </FocusRow>
        <FocusRow label="Spending detail" className="console-spending-secondary">
          <SpendingByWeekday days={days} range={range} dailyAverage={summary?.dailyAverage} redacted={redacted} />
          <SpendingTransactions filter={filter} redacted={redacted} />
        </FocusRow>
      </div>
    </>)}
  </ConsoleHub>
}
