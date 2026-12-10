import { useMemo, useState, type ReactNode } from 'react'
import AllocationDonut from '../../components/AllocationDonut'
import Area from '../../components/charts/Area'
import Ledger from '../../components/Ledger'
import ReportStatus from '../../components/ReportStatus'
import StrategicProjections from '../../components/StrategicProjections'
import TransactionCategoryDrawer from '../../components/TransactionCategoryDrawer'
import { ConsoleButton, ConsoleMenu } from '../../components/console/ConsoleControls'
import { AccountScopeMenu, DateRangeMenu, type AccountScope } from '../../components/console/ConsoleFilters'
import ConsoleHub, { ConsoleChartValues, ConsoleModule, type ConsoleEntry } from '../../components/console/ConsoleHub'
import { ConsoleEmpty } from '../../components/console/ConsoleParts'
import { FocusRow } from '../../components/console/FocusRow'
import { useData } from '../../contexts/DataContext'
import type { Account } from '../../data'
import { useReport } from '../../hooks/useReport'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { incomeCategories, incomePace, incomeSummary } from '../../lib/incomeView'
import { dateRangeLabel, dayLabel, inclusiveDayCount, iso, MIN_DATE } from '../../lib/period'
import { cashFlow, latestLines } from '../../lib/reports'
import { reportParent } from '../../lib/reportParent'
import { comparisonWindow, customRangeError, presetRange, spendingPresets, type SpendingRange } from '../../lib/spending'
import { useView } from '../../router'
import { IncomeSourceActivity } from '../Income'

const selectableTypes: readonly Account['type'][] = ['Liquid', 'Savings']
const accountScope: AccountScope = { label: 'Cash and savings accounts', legend: 'Include income paid into', measure: 'earned_cents' }
/** Home's Income tile shows the last 30 days across every account, so the hub opens on the same figure. */
const opening = '30'

export default function ConsoleIncomeHub({ entry, onBack, tabs, projections }: {
  entry?: ConsoleEntry; onBack: () => void; tabs: ReactNode; projections: boolean
}) {
  const today = iso(new Date())
  const redacted = useRedactBalances()
  const { accounts, refreshData } = useData()
  const { go, toast } = useView()
  const selectable = useMemo(() => accounts.filter(account => selectableTypes.includes(account.type)), [accounts])
  const [range, setRange] = useState<SpendingRange>(() => presetRange(opening, today))
  const [excluded, setExcluded] = useState<string[] | null>(null)
  const [selectedSource, setSelectedSource] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  const included = excluded === null ? [] : selectable.filter(account => !excluded.includes(account.id))
  const selected = included.length ? included.map(account => account.id) : null
  const comparison = comparisonWindow(range)
  const ready = accounts.length > 0
  const current = useReport(['income', range.from, range.to, selected], tenant => cashFlow(tenant, {
    p_from: range.from, p_to: range.to, p_account_ids: selected ?? undefined, p_bucket: 'day',
  }), ready)
  const compared = useReport(['income comparison', comparison.from, comparison.to, selected], tenant => cashFlow(tenant, {
    p_from: comparison.from, p_to: comparison.to, p_account_ids: selected ?? undefined, p_bucket: 'month',
  }), ready)
  const summary = current.data && compared.data ? incomeSummary(current.data, compared.data, null) : null
  const categories = current.data && compared.data ? incomeCategories(current.data, compared.data) : []
  const pace = current.data ? incomePace(current.data.buckets, range) : null

  const scope = { from: range.from, to: range.to, accounts: selected ?? accounts.map(account => account.id) }
  const deposits = useReport(['income deposits', scope], tenant => latestLines(tenant, 6, scope), ready)
  const activeSource = selectedSource && categories.some(row => row.category === selectedSource && row.cents > 0)
    ? selectedSource : categories.find(row => row.cents > 0)?.category
  const examples = useReport(['income examples', scope, activeSource], tenant => latestLines(tenant, 3, { ...scope, source: activeSource }), !!activeSource)
  const parent = useReport(['income editor', editing], tenant => reportParent(tenant, editing!, accounts), !!editing)

  const changed = range.preset !== opening || selected !== null
  const reset = () => { setRange(presetRange(opening, today)); setExcluded(null) }
  const against = comparison.basis === 'same-days-last-month' ? 'the same days last month'
    : `the previous ${inclusiveDayCount(range.from, range.to)} days`
  const change = summary?.changePct
  const presetName = spendingPresets.find(preset => preset.id === range.preset)?.label ?? 'Custom range'
  const balance = summary?.balance

  const filters = <div className="console-filters" role="toolbar" aria-label="Income filters">
    <ConsoleMenu label={presetName} value={dateRangeLabel(range.from, range.to)} panelLabel="Date range">
      {close => <DateRangeMenu range={range} today={today} earliest={MIN_DATE} check={customRangeError}
        onChange={next => { setRange(next); close() }} />}
    </ConsoleMenu>
    {selectable.length > 0 && <ConsoleMenu label="Accounts" panelLabel="Accounts"
      value={selected === null ? 'All accounts' : included.length === selectable.length ? accountScope.label
        : included.map(account => account.name).join(', ')}>
      {() => <AccountScopeMenu accounts={selectable} scope={accountScope} excluded={selected === null ? null : excluded}
        range={range} redacted={redacted} onChange={setExcluded} />}
    </ConsoleMenu>}
    {changed && <ConsoleButton variant="link" onClick={reset}>Reset filters</ConsoleButton>}
  </div>

  const sourceRow = categories.find(row => row.category === activeSource)
  const series = pace && current.data ? [
    { label: 'Income', data: pace.buckets.map(bucket => bucket.total), color: 'var(--console-chart-ink)' },
  ] : []
  const labels = pace?.buckets.map(bucket => dayLabel(bucket.from)) ?? []

  return <ConsoleHub id="income" title="Income" onBack={onBack} tabs={tabs} filters={projections ? undefined : filters}
    entry={entry} redacted={redacted}
    period={`${dateRangeLabel(range.from, range.to, true)} · compared with ${dateRangeLabel(comparison.from, comparison.to, true)}`}
    figure={{ label: 'Income', cents: summary ? summary.earned : current.pending ? entry?.headline?.cents : undefined }}
    strip={summary ? [
      { label: `Against ${against}`, text: change === null ? 'Nothing to compare'
        : change === 0 ? 'Level' : `${change! > 0 ? '+' : '−'}${Math.abs(change!)}%` },
      ...balance ? [
        { label: 'Net spending', cents: balance.netSpending },
        { label: 'Income less net spending', cents: balance.left, signed: true },
      ] : [],
      { label: 'Income payments', text: String(summary.payments) },
    ] : []}
    art={balance?.keptPct != null ? { label: 'Kept after net spending', percent: balance.keptPct } : entry?.art}>
    {projections ? <StrategicProjections /> : !ready ? <ConsoleEmpty as="p">Add an account to see your income.</ConsoleEmpty> : <>
      <ReportStatus report={current} label="Income" />
      <ReportStatus report={compared} label="Comparison income" />
      {current.data && <>
        <FocusRow label="Primary modules" className="console-module-grid">
          <ConsoleModule title="Cash flow pacing">
            {labels.length > 0 && <>
              <Area consoleStyle series={series} labels={labels} height={265} ariaLabel="Cumulative income" />
              <ConsoleChartValues labels={labels} series={series} />
            </>}
          </ConsoleModule>
          <div className="console-module-companions">
            <ConsoleModule title="Recent deposits" order={1}>
              <ReportStatus report={deposits} label="Recent deposits" />
              {deposits.data && (deposits.data.length
                ? <Ledger consoleStyle rows={deposits.data} onEdit={row => setEditing(row.parentTransactionId ?? row.id)} />
                : <ConsoleEmpty as="p">No income in the selected range.</ConsoleEmpty>)}
            </ConsoleModule>
          </div>
        </FocusRow>
        <FocusRow label="Secondary modules" className="console-module-secondary">
          <ConsoleModule title="Income sources" order={2}>
            {summary && summary.earned > 0 ? <>
              <AllocationDonut consoleStyle showTotal={false} selectedLabel={activeSource}
                data={categories.filter(row => row.cents > 0).map((row, i) => ({ label: row.category, value: row.cents, glow: (['cyan', 'green', 'blue', 'red', 'amber'] as const)[i % 5] }))}
                onSelect={slice => setSelectedSource(slice.label)} />
              {activeSource && sourceRow && <><ReportStatus report={examples} label="Source deposits" />
                <IncomeSourceActivity category={activeSource} total={sourceRow.cents} periodTotal={summary.earned}
                  transactions={examples.data ?? []} source={{ count: sourceRow.payments, largest: sourceRow.largest, latest: sourceRow.latest ?? '' }}
                  onEdit={row => setEditing(row.parentTransactionId ?? row.id)}
                  onViewAll={() => go('ledger', { state: { source: 'income-source', category: activeSource, accountIds: scope.accounts, from: range.from, to: range.to, incomeOnly: true } })} /></>}
            </> : <ConsoleEmpty as="p">No income for the current filters.</ConsoleEmpty>}
          </ConsoleModule>
        </FocusRow>
      </>}
      {editing && <ReportStatus report={parent} label="Transaction details" />}
      <TransactionCategoryDrawer transaction={parent.data} redacted={redacted} onClose={() => setEditing(null)}
        onChanged={async () => {
          await refreshData()
          toast({ title: 'Transaction updated', sub: 'Income has been refreshed.' })
        }} />
    </>}
  </ConsoleHub>
}
