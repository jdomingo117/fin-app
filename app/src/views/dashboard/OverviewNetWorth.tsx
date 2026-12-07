import { useState } from 'react'
import ReportStatus from '../../components/ReportStatus'
import { ConsoleBarChart, ConsoleLineChart } from '../../components/console/ConsoleCharts'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { ConsoleEmpty } from '../../components/console/ConsoleParts'
import { ConsolePills } from '../../components/console/ConsolePills'
import type { ChartMode } from '../../lib/consoleChart'
import type { MonthValue } from '../../lib/overview'
import { monthAxisLabels, monthLabel } from '../../lib/period'

type Report<T> = { data: T | null; pending: boolean; error: boolean; retry: () => void }
type Range = '6' | '12'

const modes = [{ value: 'line', label: 'Line' }, { value: 'bar', label: 'Bar' }] as const
const ranges = [{ value: '6', label: '6M' }, { value: '12', label: '12M' }] as const
const longMonth = (iso: string, year = true) =>
  new Date(`${iso}T00:00:00`).toLocaleString('en-AU', year ? { month: 'long', year: 'numeric' } : { month: 'long' })

function rangeText(points: MonthValue[]) {
  const first = points[0]
  const last = points.at(-1)!
  const months = first.month.slice(0, 4) === last.month.slice(0, 4)
    ? `${longMonth(first.month, false)} to ${longMonth(last.month)}` : `${monthLabel(first.month)} to ${monthLabel(last.month)}`
  if (points.length < 2) return longMonth(last.month)
  const change = last.value - first.value
  const percent = first.value ? ` (${(change / Math.abs(first.value) * 100).toFixed(1)}%)` : ''
  return `${months} · ${consoleMoney(change, true, true)}${percent}`
}

/** Net worth by month, with a readout that follows the pointer and the arrow keys. */
export function OverviewNetWorth({ history, redacted }: { history: Report<MonthValue[]>; redacted: boolean }) {
  const [mode, setMode] = useState<ChartMode>('line')
  const [range, setRange] = useState<Range>('12')
  const all = history.data ?? []
  const points = all.slice(-Number(range))
  const axisLabels = monthAxisLabels(points.map(point => point.month))
  const chartPoints = points.map((point, index) => ({
    cents: point.value, label: longMonth(point.month), axisLabel: axisLabels[index], tableLabel: monthLabel(point.month),
  }))
  const Chart = mode === 'line' ? ConsoleLineChart : ConsoleBarChart
  return <ConsoleModule title="Cumulative net worth" kind="chart"
    tools={!redacted && all.length > 0 && <div className="console-overview-tools">
      <ConsolePills label="Chart type" options={modes} value={mode} onChange={setMode} />
      <ConsolePills label="Range" options={ranges} value={range} onChange={setRange} />
    </div>}>
    <ReportStatus report={history} label="Net worth history" />
    {history.data && !history.data.length && <ConsoleEmpty as="p" className="console-overview-note">No monthly history yet.</ConsoleEmpty>}
    {points.length > 0 && (redacted ? <p className="console-overview-note">Net worth values are hidden.</p> : <>
      <p className="console-overview-sub">{rangeText(points)}</p>
      <Chart key={range} points={chartPoints} label="Net worth by month" seriesLabel="Net worth" showChange />
    </>)}
  </ConsoleModule>
}
