import type { CSSProperties } from 'react'
import { ConsoleLineChart } from '../../components/console/ConsoleCharts'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleMeter, ConsoleRow, ConsoleStat } from '../../components/console/ConsoleParts'
import { budgetCategoryLook } from '../../components/console/IconChip'
import { categoryDisplayName } from '../../data'
import type { IncomeCategory, IncomePace } from '../../lib/incomeView'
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

/** More income is better. The amount keeps its sign; the tone says which way is good. */
const tone = (delta: number) => delta > 0 ? 'better' : delta < 0 ? 'worse' : undefined

export function IncomeByCategory({ rows, against, focus, redacted, onFocus }: {
  rows: readonly IncomeCategory[] | null; against: string; focus: string | null; redacted: boolean
  onFocus: (category: string) => void
}) {
  const scale = Math.max(1, ...(rows ?? []).map(row => Math.max(row.cents, row.prior)))
  return <ConsoleModule title="By category" order={2}>
    <p className="console-module-sub">This range against {against}. Choose a category to focus the page on it.</p>
    {rows && !rows.length && <ConsoleEmpty as="p">No income in this range.</ConsoleEmpty>}
    {redacted && !!rows?.length && <p className="console-module-note">Category amounts are hidden.</p>}
    <ul className="console-rows console-category-rows" aria-label="Income by category">
      {rows?.map((row, i) => <ConsoleRow key={row.category} lead={{ look: budgetCategoryLook(row.category) }}
        name={categoryDisplayName(row.category)} recordLabel
        meta={[
          row.payments ? `${row.payments} ${row.payments === 1 ? 'payment' : 'payments'}` : null,
          redacted ? null : row.prior > 0 ? `${money(row.prior)} in ${against}` : `Nothing in ${against}`,
        ].filter(Boolean).join(' · ') || undefined}
        detail={<ConsoleMeter variant="comparison" redacted={redacted} percent={row.cents / scale * 100}
          comparison={row.prior > 0 ? row.prior / scale * 100 : undefined} />}
        amount={{ cents: row.cents, signed: false, whole: true, colour: 'neutral', redacted }}
        trailing={redacted ? undefined : <span className="console-category-delta tabular-nums" data-tone={tone(row.delta)}>
          {row.delta ? consoleMoney(row.delta, true, true) : 'Same'}
        </span>}
        button={{ 'aria-pressed': focus === row.category, onClick: () => onFocus(row.category),
          'data-income-category': row.category, style: { '--row': i } as CSSProperties }} />)}
    </ul>
  </ConsoleModule>
}
