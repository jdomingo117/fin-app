import { ConsoleLineChart } from '../../components/console/ConsoleCharts'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleStat } from '../../components/console/ConsoleParts'
import type { IncomePace } from '../../lib/incomeView'
import type { DateRange } from '../../lib/overview'
import { dayLabel } from '../../lib/period'

const money = (cents: number) => consoleMoney(cents, false, true)
const spanLabel = ({ from, to }: DateRange) => from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`

/** The running total of income through the range, with the per-day or per-week amounts in its values table. */
export function IncomeOverTime({ pace, redacted }: { pace: IncomePace | null; redacted: boolean }) {
  const unit = pace?.weekly ? 'week' : 'day'
  return <ConsoleModule title="Income over time" order={1}>
    <p className="console-module-sub">Running total at the end of each {pace?.weekly ? 'week from the first day of the range' : 'day'}</p>
    {!pace ? null : !pace.peak ? <ConsoleEmpty as="p">No income matches these filters.</ConsoleEmpty> : <>
      <ConsoleLineChart redacted={redacted} label={`Income so far, by ${unit}. Use the arrow keys to move between ${unit}s.`}
        seriesLabel="Income so far" tableSeries={[{ label: `Income that ${unit}`, data: pace.buckets.map(bucket => bucket.cents) }]}
        points={pace.buckets.map(bucket => ({ label: spanLabel(bucket), axisLabel: dayLabel(bucket.from), cents: bucket.total }))} />
      <div className="console-income-stats">
        <ConsoleStat size="small" label={`Average a ${unit}${pace.weekly ? ', whole weeks' : ''}`}>{redacted ? 'Hidden' : money(pace.average)}</ConsoleStat>
        <ConsoleStat size="small" label={`Highest ${unit} · ${spanLabel(pace.peak)}`}>{redacted ? 'Hidden' : money(pace.peak.cents)}</ConsoleStat>
        <ConsoleStat size="small" label={`${unit === 'week' ? 'Weeks' : 'Days'} with income`}>{`${pace.withIncome} of ${pace.buckets.length}`}</ConsoleStat>
      </div>
    </>}
  </ConsoleModule>
}
