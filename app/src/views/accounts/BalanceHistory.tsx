import { useState } from 'react'
import { ConsoleLineChart } from '../../components/console/ConsoleCharts'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { ConsoleEmpty } from '../../components/console/ConsoleParts'
import { ConsolePills } from '../../components/console/ConsolePills'
import { useConsolePreferences } from '../../components/console/ConsolePreferences'
import ReportStatus from '../../components/ReportStatus'
import type { useReport } from '../../hooks/useReport'
import { balanceRanges, sliceMonths, type BalanceRange } from '../../lib/accountView'
import { monthAxisLabels, monthLabel } from '../../lib/period'
import type { movements } from '../../lib/reports'

type HistoryReport = ReturnType<typeof useReport<Awaited<ReturnType<typeof movements>>>>

/** Closing balances at each month end. Owed accounts plot what they owe, negated here for display only. */
export function BalanceHistory({ owed, report, redacted }: { owed: boolean; report: HistoryReport; redacted: boolean }) {
  const audio = useConsolePreferences()
  const [range, setRange] = useState<BalanceRange>('12M')
  const months = sliceMonths(report.data?.months ?? [], range)
  const axis = monthAxisLabels(months.map(month => month.month))
  const points = months.map((month, i) => ({
    label: monthLabel(month.month), axisLabel: axis[i],
    cents: owed ? -month.account_balance_cents : month.account_balance_cents,
  }))
  const title = owed ? 'Amount owed' : 'Balance history'
  return <ConsoleModule title={title} tools={<ConsolePills label="Balance history range" value={range}
    options={balanceRanges.map(({ value, label }) => ({ value, label }))}
    onChange={next => { audio?.play('tab'); setRange(next) }} />}>
    <p className="console-account-note">{balanceRanges.find(item => item.value === range)!.description} · at each month end</p>
    <ReportStatus report={report} label={title} />
    {report.data && (points.length ? <ConsoleLineChart points={points} showChange redacted={redacted}
      changeLabel={owed ? (cents, since) => `${consoleMoney(Math.abs(cents), false, true)} ${cents < 0 ? 'less' : 'more'} owed than in ${since}` : undefined}
      label={owed ? 'Amount owed at each month end' : 'Monthly closing balances'} seriesLabel={owed ? 'Owed' : 'Closing balance'} />
      : <ConsoleEmpty as="p">No closing balances yet.</ConsoleEmpty>)}
  </ConsoleModule>
}
