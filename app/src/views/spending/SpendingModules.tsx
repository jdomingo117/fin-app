import type { CSSProperties } from 'react'
import { ConsoleBarChart } from '../../components/console/ConsoleCharts'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleMeter, ConsoleRow } from '../../components/console/ConsoleParts'
import { budgetCategoryLook } from '../../components/console/IconChip'
import { categoryDisplayName } from '../../data'
import { dayLabel } from '../../lib/period'
import {
  bucketAverage, busiestWeekday, spendingBuckets, weekdayAverages,
  type DayTotal, type SpendingSummary,
} from '../../lib/spending'
import type { DateRange } from '../../lib/overview'

const money = (cents: number) => consoleMoney(cents, false, true)
/** More spending is worse. The amount keeps its sign; the tone says which way is good. */
const tone = (delta: number) => delta > 0 ? 'worse' : delta < 0 ? 'better' : undefined

export function SpendingOverTime({ days, range, redacted }: { days: readonly DayTotal[]; range: DateRange; redacted: boolean }) {
  const buckets = spendingBuckets(days, range)
  const weekly = buckets.length > 1 && buckets[0].from !== buckets[0].to
  const average = bucketAverage(buckets)
  const spent = buckets.some(bucket => bucket.cents > 0)
  return <ConsoleModule title="Spending over time" order={1}>
    <p className="console-spending-sub">{weekly ? 'Each week from the first day of the range' : 'Each day'}, with the {weekly ? 'weekly' : 'daily'} average dashed</p>
    {!days.length ? null : !spent ? <ConsoleEmpty as="p">No spending matches these filters.</ConsoleEmpty>
      : <ConsoleBarChart redacted={redacted} label={`Spending by ${weekly ? 'week' : 'day'}. Use the arrow keys to move between ${weekly ? 'weeks' : 'days'}.`}
        seriesLabel="Spent" average={{ cents: average, label: `Average ${money(average)}` }}
        points={buckets.map(bucket => ({
          label: weekly ? dateRangeOf(bucket) : dayLabel(bucket.from),
          axisLabel: dayLabel(bucket.from),
          cents: bucket.cents,
        }))} />}
  </ConsoleModule>
}

const dateRangeOf = ({ from, to }: DateRange) => from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`

export function SpendingByCategory({ summary, against, focus, redacted, onFocus }: {
  summary: SpendingSummary | null; against: string; focus: string | null; redacted: boolean
  onFocus: (category: string) => void
}) {
  const rows = summary?.categories.filter(row => row.current > 0 || row.prior > 0) ?? []
  const scale = Math.max(1, ...rows.map(row => Math.max(row.current, row.prior)))
  return <ConsoleModule title="By category" order={2}>
    <p className="console-spending-sub">This range against {against}. Choose a category to focus the page on it.</p>
    {summary && !rows.length && <ConsoleEmpty as="p">No spending in this range.</ConsoleEmpty>}
    {redacted && rows.length > 0 && <p className="console-spending-note">Category amounts are hidden.</p>}
    <ul className="console-rows console-spending-by-category" aria-label="Spending by category">
      {rows.map((row, i) => <ConsoleRow key={row.category} lead={{ look: budgetCategoryLook(row.category) }}
        name={categoryDisplayName(row.category)} recordLabel
        meta={redacted ? undefined : row.prior > 0 ? `${money(row.prior)} in ${against}` : `Nothing in ${against}`}
        detail={<ConsoleMeter variant="comparison" redacted={redacted} percent={row.current / scale * 100}
          comparison={row.prior > 0 ? row.prior / scale * 100 : undefined} />}
        amount={{ cents: row.current, signed: false, whole: true, colour: 'neutral', redacted }}
        trailing={redacted ? undefined : <span className="console-category-delta tabular-nums" data-tone={tone(row.delta)}>
          {row.delta ? consoleMoney(row.delta, true, true) : 'Same'}
        </span>}
        button={{ 'aria-pressed': focus === row.category, onClick: () => onFocus(row.category),
          'data-spending-category': row.category, style: { '--row': i } as CSSProperties }} />)}
    </ul>
  </ConsoleModule>
}

export function SpendingByWeekday({ days, range, dailyAverage, redacted }: {
  days: readonly DayTotal[]; range: DateRange; dailyAverage: number | undefined; redacted: boolean
}) {
  const averages = weekdayAverages(days, range)
  const top = busiestWeekday(averages, dailyAverage ?? 0)
  const scale = Math.max(1, ...averages.map(day => day.cents))
  return <ConsoleModule title="By day of week" order={3}>
    <p className="console-spending-sub">Average spend on each weekday in this range</p>
    {days.length > 0 && (redacted ? <p className="console-spending-note">Weekday amounts are hidden.</p> : !top
      ? <ConsoleEmpty as="p">No spending in this range.</ConsoleEmpty>
      : <>
        <p className="console-spending-sentence">
          {top.weekday}s are your biggest spending day, at {money(top.cents)} on average
          {top.abovePct !== null && top.abovePct > 0 ? `, ${top.abovePct}% above your daily average.` : '.'}
        </p>
        <ul className="console-spending-weekdays" aria-label="Average spend by weekday">
          {averages.map(day => <li key={day.weekday} data-top={day.weekday === top.weekday || undefined}>
            <span className="tabular-nums">{money(day.cents)}</span>
            <span className="console-spending-column" aria-hidden="true"><i style={{ blockSize: `${day.cents / scale * 100}%` }} /></span>
            <span><abbr title={day.weekday}>{day.weekday.slice(0, 3)}</abbr></span>
          </li>)}
        </ul>
      </>)}
  </ConsoleModule>
}
