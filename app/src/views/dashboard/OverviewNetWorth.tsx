import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ReportStatus from '../../components/ReportStatus'
import { ConsoleChartValues, ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { useConsolePreferences } from '../../components/console/ConsolePreferences'
import { ConsolePills } from '../../components/console/ConsolePills'
import { useResponsiveChartSize } from '../../hooks/useResponsiveChartSize'
import { formatConsoleTick } from '../../lib/consoleAxis'
import { monotonePath, netWorthAxis, type MonthValue, type NetWorthMode } from '../../lib/overview'
import { monthAxisLabels, monthLabel } from '../../lib/period'

type Report<T> = { data: T | null; pending: boolean; error: boolean; retry: () => void }
type Range = '6' | '12'

const modes = [{ value: 'line', label: 'Line' }, { value: 'bar', label: 'Bar' }] as const
const ranges = [{ value: '6', label: '6M' }, { value: '12', label: '12M' }] as const
const longMonth = (iso: string, year = true) =>
  new Date(`${iso}T00:00:00`).toLocaleString('en-AU', year ? { month: 'long', year: 'numeric' } : { month: 'long' })
const margin = { right: 12, top: 12, bottom: 30 }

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
  const [mode, setMode] = useState<NetWorthMode>('line')
  const [range, setRange] = useState<Range>('12')
  const all = history.data ?? []
  const points = all.slice(-Number(range))
  return <ConsoleModule title="Cumulative net worth" kind="chart"
    tools={!redacted && all.length > 0 && <div className="console-overview-tools">
      <ConsolePills label="Chart type" options={modes} value={mode} onChange={setMode} />
      <ConsolePills label="Range" options={ranges} value={range} onChange={setRange} />
    </div>}>
    <ReportStatus report={history} label="Net worth history" />
    {history.data && !history.data.length && <p className="console-overview-note">No monthly history yet.</p>}
    {points.length > 0 && (redacted ? <p className="console-overview-note">Net worth values are hidden.</p> : <>
      <p className="console-overview-sub">{rangeText(points)}</p>
      <NetWorthPlot key={`${mode}-${range}`} points={points} mode={mode} />
      <ConsoleChartValues labels={points.map(point => monthLabel(point.month))} series={[{ label: 'Net worth', data: points.map(point => point.value) }]} />
    </>)}
  </ConsoleModule>
}

/** Keyed by mode and range, so the line reveals and the bars grow on those changes and never on a scrub. */
function NetWorthPlot({ points, mode }: { points: MonthValue[]; mode: NetWorthMode }) {
  const id = useId()
  const audio = useConsolePreferences()
  const [active, setActive] = useState<number | null>(null)
  const { ref, width, height, ready } = useResponsiveChartSize({ aspectRatio: 640 / 250, minHeight: 190, maxHeight: 270 })
  const values = points.map(point => point.value)
  const n = points.length
  const index = active ?? n - 1
  const axis = netWorthAxis(values, mode)
  const tickLabels = axis.ticks.map(formatConsoleTick)
  const left = 14 + 7 * Math.max(...tickLabels.map(label => label.length))
  const plotWidth = Math.max(1, width - left - margin.right)
  const plotHeight = Math.max(1, height - margin.top - margin.bottom)
  const x = (i: number) => left + (i + .5) / n * plotWidth
  const y = (value: number) => margin.top + (1 - (value - axis.min) / (axis.max - axis.min || 1)) * plotHeight
  const base = y(Math.max(axis.min, Math.min(axis.max, 0)))
  const floor = y(axis.min)
  const labels = monthAxisLabels(points.map(point => point.month))
  const sparse = width < 520 && n > 6
  const value = values[index]
  const change = value - values[0]

  function step(next: number, cue: 'move' | 'hover') {
    const clamped = Math.max(0, Math.min(n - 1, next))
    if (clamped === index && active !== null) return
    setActive(clamped)
    audio?.play(cue, clamped)
  }
  function fromPointer(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    step(Math.floor((event.clientX - box.left - left) / plotWidth * n), 'hover')
  }
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: n - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    step(next, 'move')
  }

  const line = points.map((point, i) => [x(i), y(point.value)] as const)
  const path = monotonePath(line)
  const barWidth = Math.min(34, plotWidth / n * .55)

  return <>
    <div className="console-networth-readout">
      <span>{longMonth(points[index].month)}</span>
      <strong className="tabular-nums">{consoleMoney(value, false, true)}</strong>
      {index === 0 ? <span>Start of range</span> : change === 0
        ? <span>No change since {labels[0]}</span>
        : <span className="tabular-nums" data-sign={change > 0 ? 'positive' : 'negative'}>{consoleMoney(change, true, true)} since {labels[0]}</span>}
    </div>
    <div ref={ref} className="console-networth-plot" role="slider" tabIndex={0} aria-label="Net worth by month"
      aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={index}
      aria-valuetext={`${longMonth(points[index].month)}: ${consoleMoney(value)}`}
      onKeyDown={onKey} onPointerMove={fromPointer} onPointerDown={fromPointer} onPointerLeave={() => setActive(null)}>
      {ready && <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--console-chart-tint)" stopOpacity=".42" />
            <stop offset="1" stopColor="var(--console-chart-tint)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}-bar`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--console-chart-net)" />
            <stop offset="1" stopColor="var(--console-chart-tint)" stopOpacity=".55" />
          </linearGradient>
          <filter id={`${id}-glow`} x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {axis.ticks.map((tick, i) => <g key={tick} className="console-networth-grid" data-base={tick === axis.min || undefined}>
          <line x1={left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} />
          <text x={left - 10} y={y(tick)} dy="4" textAnchor="end">{tickLabels[i]}</text>
        </g>)}
        {labels.map((label, i) => (sparse && i % 2 && i !== n - 1) ? null :
          <text key={i} className="console-networth-month" data-active={i === index || undefined}
            x={x(i)} y={height - 9} textAnchor="middle">{label}</text>)}
        {mode === 'line' ? <>
          <g className="console-networth-reveal">
            <path d={`${path} L${x(n - 1)} ${floor} L${x(0)} ${floor} Z`} fill={`url(#${id}-fill)`} />
            <path className="console-networth-line" d={path} filter={`url(#${id}-glow)`} />
          </g>
          <line className="console-networth-marker" x1={x(index)} x2={x(index)} y1={margin.top} y2={floor} />
          <circle className="console-networth-ping" cx={x(index)} cy={y(value)} r="7" />
          <circle className="console-networth-point" cx={x(index)} cy={y(value)} r="5" filter={`url(#${id}-glow)`} />
        </> : points.map((point, i) => <rect key={point.month} className="console-networth-bar" data-active={i === index || undefined}
          style={{ animationDelay: `${i * 30}ms` }} x={x(i) - barWidth / 2} width={barWidth} rx={Math.min(6, barWidth / 2)}
          y={Math.min(base, y(point.value))} height={Math.max(1, Math.abs(base - y(point.value)))}
          fill={i === index ? 'var(--console-ink)' : `url(#${id}-bar)`} />)}
      </svg>}
    </div>
  </>
}
