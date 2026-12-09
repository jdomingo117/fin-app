import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useResponsiveChartSize } from '../../hooks/useResponsiveChartSize'
import { formatConsoleTick } from '../../lib/consoleAxis'
import { chartAxis, monotonePath, type ChartMode } from '../../lib/consoleChart'
import { ConsoleChartValues, consoleMoney } from './ConsoleHub'
import { SignedAmount } from './ConsoleParts'
import { useConsolePreferences } from './ConsolePreferences'
import './console-chart.css'

export type ConsoleChartPoint = {
  label: string
  axisLabel?: string
  tableLabel?: string
  cents: number
}

type ChartProps = {
  points: readonly ConsoleChartPoint[]
  label: string
  seriesLabel: string
  showChange?: boolean
  /** Words for the change instead of a signed amount, where up is not good, such as an amount owed. */
  changeLabel?: (cents: number, since: string) => string
  /** A dashed reference line, such as the average bar. */
  average?: { cents: number; label: string }
  /** More columns for the values table only, such as contributions beside a value. */
  tableSeries?: readonly { label: string; data: number[] }[]
  redacted?: boolean
}

const margin = { right: 12, top: 12, bottom: 30 }

export function ConsoleLineChart(props: ChartProps) {
  return <ConsoleChart {...props} mode="line" />
}

export function ConsoleBarChart(props: ChartProps) {
  return <ConsoleChart {...props} mode="bar" />
}

function ConsoleChart(props: ChartProps & { mode: ChartMode }) {
  if (props.redacted) return <p className="console-chart-hidden">Chart values are hidden.</p>
  if (!props.points.length) return null
  return <ConsolePlot {...props} />
}

function ConsolePlot({ points, mode, label, seriesLabel, showChange, changeLabel, average, tableSeries = [] }: ChartProps & { mode: ChartMode }) {
  const id = useId()
  const audio = useConsolePreferences()
  const [active, setActive] = useState<number | null>(null)
  const { ref, width, height, ready } = useResponsiveChartSize({ aspectRatio: 640 / 250, minHeight: 190, maxHeight: 270 })
  const values = points.map(point => point.cents)
  const n = points.length
  const index = Math.min(active ?? n - 1, n - 1)
  const axis = chartAxis(average ? [...values, average.cents] : values, mode)
  const tickLabels = axis.ticks.map(formatConsoleTick)
  const left = 14 + 7 * Math.max(...tickLabels.map(label => label.length))
  const plotWidth = Math.max(1, width - left - margin.right)
  const plotHeight = Math.max(1, height - margin.top - margin.bottom)
  const x = (i: number) => left + (i + .5) / n * plotWidth
  const y = (value: number) => margin.top + (1 - (value - axis.min) / (axis.max - axis.min || 1)) * plotHeight
  const base = y(Math.max(axis.min, Math.min(axis.max, 0)))
  const floor = y(axis.min)
  const labels = points.map(point => point.axisLabel ?? point.label)
  // Thin the axis labels until the widest one fits its slot, always keeping the latest.
  const every = Math.max(1, Math.ceil((12 + 6.5 * Math.max(...labels.map(text => text.length))) / (plotWidth / n)))
  const value = values[index]
  const change = value - values[0]

  function step(next: number, cue: 'move' | 'hover') {
    const clamped = Math.max(0, Math.min(n - 1, next))
    if (clamped === index) return
    setActive(clamped)
    audio?.play(cue, clamped)
  }
  function fromPointer(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    step(Math.floor((event.clientX - box.left - left) / plotWidth * n), 'hover')
  }
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = {
      ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1,
      Home: 0, End: n - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    step(next, 'move')
  }

  const path = mode === 'line' ? monotonePath(points.map((point, i) => [x(i), y(point.cents)])) : ''
  const barWidth = Math.min(34, plotWidth / n * .55)

  return <>
    <div className="console-plot-readout">
      <span>{points[index].label}</span>
      <strong className="tabular-nums">{consoleMoney(value, false, true)}</strong>
      {showChange && (index === 0 ? <span>Start of range</span> : change === 0
        ? <span>No change since {labels[0]}</span>
        : changeLabel ? <span className="tabular-nums">{changeLabel(change, labels[0])}</span>
        : <SignedAmount cents={change} whole> since {labels[0]}</SignedAmount>)}
    </div>
    <div ref={ref} className="console-plot-scrubber" role="slider" tabIndex={0} aria-label={label}
      aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={index}
      aria-valuetext={`${points[index].label}: ${consoleMoney(value)}`}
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
        {axis.ticks.map((tick, i) => <g key={tick} className="console-plot-grid" data-base={tick === axis.min || undefined}>
          <line x1={left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} />
          <text x={left - 10} y={y(tick)} dy="4" textAnchor="end">{tickLabels[i]}</text>
        </g>)}
        {labels.map((label, i) => i !== n - 1 && (i % every || n - 1 - i < every) ? null :
          <text key={i} className="console-plot-label" data-active={i === index || undefined}
            x={x(i)} y={height - 9} textAnchor="middle">{label}</text>)}
        {mode === 'line' ? <>
          <g className="console-plot-reveal">
            <path d={`${path} L${x(n - 1)} ${floor} L${x(0)} ${floor} Z`} fill={`url(#${id}-fill)`} />
            <path className="console-plot-line" d={path} filter={`url(#${id}-glow)`} />
          </g>
          <line className="console-plot-marker" x1={x(index)} x2={x(index)} y1={margin.top} y2={floor} />
          <circle className="console-plot-ping" cx={x(index)} cy={y(value)} r="7" />
          <circle className="console-plot-point" cx={x(index)} cy={y(value)} r="5" filter={`url(#${id}-glow)`} />
        </> : points.map((point, i) => <rect key={i} className="console-plot-bar" data-active={i === index || undefined}
          style={{ animationDelay: `${i * 30}ms` }} x={x(i) - barWidth / 2} width={barWidth} rx={Math.min(6, barWidth / 2)}
          y={Math.min(base, y(point.cents))} height={Math.max(1, Math.abs(base - y(point.cents)))}
          fill={i === index ? 'var(--console-ink)' : `url(#${id}-bar)`} />)}
        {average && <g className="console-plot-average">
          <line x1={left} x2={width - margin.right} y1={y(average.cents)} y2={y(average.cents)} />
          <text x={width - margin.right} y={y(average.cents)} dy="-6" textAnchor="end">{average.label}</text>
        </g>}
      </svg>}
    </div>
    <ConsoleChartValues labels={points.map(point => point.tableLabel ?? point.label)} series={[{ label: seriesLabel, data: values }, ...tableSeries]} />
  </>
}
