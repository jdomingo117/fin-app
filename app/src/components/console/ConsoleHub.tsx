import { animate, motion, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { fmt, fmtCents } from '../../data'
import { consoleProjection, useConsoleReducedMotion } from './motion'
import { enabledSections, type SectionId } from './sections'
import { GlassSurface } from './GlassSurface'
import './console-hub.css'

export type ConsoleFigure = {
  label: string; cents?: number; signed?: boolean
  /** Text shown instead of a figure when there's no amount to show, such as a source this session hasn't read. Never a zero. */
  placeholder?: string
}
export type ConsoleArt = {
  label: string; values?: number[]; comparison?: number[]; percent?: number; value?: number
  /** A short visible name under a percent ring, such as the tracked goal. */
  caption?: string
}
const sharedParts = ['label', 'figure', 'art'] as const
type SharedPart = (typeof sharedParts)[number]
type ProjectionBox = Pick<DOMRect, 'x' | 'y' | 'width' | 'height'>
export type ConsoleEntry = {
  id: SectionId
  headline?: ConsoleFigure
  art?: ConsoleArt
  origin?: Partial<Record<SharedPart, ProjectionBox>>
}

export function captureConsoleOrigin(root: HTMLElement | null): ConsoleEntry['origin'] {
  const origin: ConsoleEntry['origin'] = {}
  for (const part of sharedParts) {
    const node = root?.querySelector(`.console-home [data-console-shared="${part}"]`)
    if (node) {
      const { x, y, width, height } = node.getBoundingClientRect()
      if (width && height) origin[part] = { x, y, width, height }
    }
  }
  return origin
}

export function consoleMoney(cents: number, signed = false, whole = false) {
  const amount = (whole ? fmt : fmtCents)(cents)
  return signed && cents > 0 ? '+' + amount : amount.replace(/^-/, '−')
}

export function cumulativeValues(values: number[]) {
  let total = 0
  return values.map(value => (total += value))
}

export function ConsoleHandoff({ box, children }: { box?: ProjectionBox; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const wrapper = ref.current
    const target = wrapper?.firstElementChild
    if (!wrapper || !target || !box) return
    const targetBox = target.getBoundingClientRect()
    if (!targetBox.width || !targetBox.height) return

    // Layout IDs work within a route layer. When the new layer owns a scroll
    // container, its first frame needs the viewport coordinates of the source.
    const dx = box.x - targetBox.x
    const dy = box.y - targetBox.y
    const sx = box.width / targetBox.width
    const sy = box.height / targetBox.height
    const motion = animate(wrapper, { x: [dx, 0], y: [dy, 0], scaleX: [sx, 1], scaleY: [sy, 1] }, consoleProjection)
    return () => motion.stop()
  }, [box])

  return box ? <div ref={ref} className="console-handoff">{children}</div> : <>{children}</>
}

export function ConsoleHeadline({ id, label, figure, reduced, title, period, origin, home, redacted }: {
  id: SectionId; label: string; figure?: ConsoleFigure; reduced?: boolean; title?: string; period?: string; origin?: ConsoleEntry['origin']; home?: boolean; redacted?: boolean
}) {
  const showBudgetPrompt = home && id === 'budget' && figure?.cents === undefined && !(redacted && figure)
  return <div className="console-headline">
    {title && <h1 className="console-hub-title">{title}</h1>}
    {!showBudgetPrompt && <ConsoleHandoff box={reduced ? undefined : origin?.label}>
      <motion.p layoutId={reduced || home ? undefined : `console-${id}-label`} transition={{ layout: consoleProjection }}
        className="console-hero-label" data-console-shared="label">{label}</motion.p>
    </ConsoleHandoff>}
    {period && <p className="console-period">{period}</p>}
    <ConsoleHandoff box={reduced ? undefined : origin?.figure}>
      <motion.p
        layoutId={reduced || home ? undefined : `console-${id}-figure`}
        transition={{ layout: consoleProjection }}
        className={`console-hero-amount${redacted ? '' : ' tabular-nums'}`}
        data-console-shared="figure"
      >
        {redacted && figure && !figure.placeholder ? <span className="console-hero-placeholder">Hidden</span> :
          figure?.cents === undefined ? <span className="console-hero-placeholder">{showBudgetPrompt ? 'Open to see this period' : figure?.placeholder ?? 'Unavailable'}</span> : <>
          <span aria-hidden="true">{consoleMoney(figure.cents, figure.signed, true)}</span>
          <span className="sr-only">{consoleMoney(figure.cents, figure.signed)}</span>
        </>}
      </motion.p>
    </ConsoleHandoff>
  </div>
}

export function ConsoleFigureStrip({ figures, redacted }: { figures: ConsoleFigure[]; redacted?: boolean }) {
  return <dl className="console-figures">
    {figures.map(({ label, cents, signed }) => <div key={label}>
      <dt>{label}</dt>
      <dd className={redacted ? undefined : 'tabular-nums'} data-sign={!redacted && signed && cents ? (cents > 0 ? 'positive' : 'negative') : undefined}>
        {redacted ? 'Hidden' : cents === undefined ? 'Unavailable' : consoleMoney(cents, signed)}
      </dd>
    </div>)}
  </dl>
}

export function ConsoleHeroArt({ id, art, reduced, origin, home, redacted }: {
  id: SectionId; art?: ConsoleArt; reduced?: boolean; origin?: ProjectionBox; home?: boolean; redacted?: boolean
}) {
  const values = redacted ? [] : art?.values ?? []
  const comparison = redacted ? undefined : art?.comparison
  const range = comparison ? [...values, ...comparison] : values
  const low = Math.min(...range)
  const span = Math.max(...range) - low
  const toPoints = (series: number[]) => series.map((value, i) => {
    const x = (comparison ? 40 : 22) + i * (comparison ? 80 : 116) / Math.max(1, series.length - 1)
    const y = span ? 99 - (value - low) * 42 / span : 79
    return `${x},${y}`
  }).join(' ')
  const points = values.length ? toPoints(values) : undefined
  const percent = redacted ? undefined : art?.percent
  const value = redacted ? undefined : art?.value
  const valueText = value === undefined ? undefined : consoleMoney(value, false, true)
  if (!points && percent === undefined && value === undefined && !redacted) {
    if (id === 'accounts') return <p className="console-art-empty">Holdings appear here when accounts have a cash or investment balance.</p>
    if (id === 'dashboard') return <div aria-hidden="true" className="console-orb" />
    return null
  }
  return (
    <ConsoleHandoff box={reduced ? undefined : origin}>
    <motion.figure layoutId={reduced || home ? undefined : `console-${id}-art`} transition={{ layout: consoleProjection }}
      className="console-orb" data-console-shared="art">
      <div className="console-orb-core" aria-hidden="true" />
      <svg aria-hidden="true" viewBox="0 0 160 160" fill="none">
        <circle cx="80" cy="80" r="75" stroke="currentColor" strokeOpacity=".45" strokeDasharray="1 4" />
        <circle cx="80" cy="80" r="68" stroke="currentColor" strokeOpacity=".25" />
        <circle cx="80" cy="80" r="63" stroke="currentColor" strokeOpacity=".5" strokeWidth="2" />
        {percent !== undefined ? <circle className="console-orb-progress" cx="80" cy="80" r="63" pathLength="100"
          stroke="currentColor" strokeWidth="3" strokeLinecap="round" transform="rotate(-90 80 80)"
          strokeDasharray={`${Math.min(100, Math.max(0, percent))} 100`} /> : points && <>
          {comparison ? <polyline className="console-orb-line console-orb-comparison" points={toPoints(comparison)} />
            : <path className="console-orb-area" d={`M22,110 L${points.replaceAll(' ', ' L')} L138,110 Z`} />}
          <polyline className="console-orb-line" points={points} />
        </>}
      </svg>
      {redacted ? <figcaption className="sr-only">Trend hidden</figcaption> :
        comparison ? <figcaption className="console-orb-legend">
          <span aria-hidden="true"><span>Value</span><span>Contributions</span></span>
          <span className="sr-only">{art?.label}. Value {fmtCents(values.at(-1)!)}. Contributions {fmtCents(comparison.at(-1)!)}.</span>
        </figcaption> :
        value !== undefined && valueText ? <figcaption className="console-orb-stat console-orb-value"
          style={{ '--console-orb-value-length': valueText.length } as React.CSSProperties}>
          <strong className="tabular-nums" aria-hidden="true">{valueText}</strong>
          <span className="sr-only">{art?.label}: {consoleMoney(value)}</span>
        </figcaption> :
        percent !== undefined ? <>
          <div className="console-orb-stat tabular-nums" aria-hidden="true"><strong>{percent}%</strong>
            {art?.caption && <span className="console-orb-caption">{art.caption}</span>}</div>
          <figcaption className="sr-only">{art?.label}: {percent}%</figcaption>
        </> :
        <figcaption className="sr-only">{art?.label}. First value {fmtCents(values[0])}. Last value {fmtCents(values[values.length - 1])}.</figcaption>}
    </motion.figure>
    </ConsoleHandoff>
  )
}

export function ConsoleModule({ title, tools, children, kind, order = 0 }: {
  title: string; tools?: ReactNode; children: ReactNode; kind?: 'flat' | 'chart'; order?: number
}) {
  return <GlassSurface as="section" material={kind === 'flat' ? 'opaque' : 'hub'} className="console-module" data-focus-ring data-console-row-item tabIndex={0}
    aria-label={title} style={{ '--console-module-order': order } as React.CSSProperties}>
    <header><h2 data-module-title className="console-module-title">{title}</h2>{tools}</header>
    {children}
  </GlassSurface>
}

export function ConsoleChartValues({ labels, series }: { labels: string[]; series: { label: string; data: number[] }[] }) {
  return <details className="console-chart-values">
    <summary>View chart values</summary>
    <div className="console-values-scroll"><table>
      <thead><tr><th scope="col">Date</th>{series.map(item => <th scope="col" key={item.label}>{item.label}</th>)}</tr></thead>
      <tbody>{labels.map((label, i) => <tr key={i}><th scope="row">{label}</th>{series.map(item =>
        <td key={item.label} className="tabular-nums">{fmtCents(item.data[i])}</td>)}</tr>)}</tbody>
    </table></div>
  </details>
}

const phoneFilters = '(max-width: 600px)'
function subscribeToPhoneFilters(notify: () => void) {
  const query = window.matchMedia(phoneFilters)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

export function ConsoleHomeButton({ onBack }: { onBack: () => void }) {
  return <button type="button" className="console-hub-back" onClick={onBack} aria-label="Back to Home">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 12H5m7-7-7 7 7 7" /></svg><span>Home</span>
  </button>
}

type HubFrame = {
  id: 'income' | 'dashboard' | 'accounts' | 'expenses' | 'goals' | 'bills'
  title: string
  entry?: ConsoleEntry
  onBack: () => void
  children: ReactNode
  redacted?: boolean
}
type HeroHeader = {
  /** Names the figure in the compact dock when the title alone wouldn't. */
  compactLabel?: string
  period: string
  figure: ConsoleFigure
  strip: ConsoleFigure[]
  art?: ConsoleArt
  filters?: ReactNode
  tabs?: ReactNode
  stats?: never
}
/** A compact header: the title and a row of stat tiles in place of the hero. The first tile receives Home's figure. */
type StatsHeader = { stats: { eyebrow: string; tiles: ConsoleFigure[] } }

export default function ConsoleHub(props: HubFrame & (HeroHeader | StatsHeader)) {
  return props.stats ? <CompactHub {...props} stats={props.stats} /> : <HeroHub {...props} />
}

function CompactHub({ id, title, stats, entry, onBack, children, redacted }: HubFrame & StatsHeader) {
  const reduce = useConsoleReducedMotion()
  const heading = useRef<HTMLHeadingElement>(null)
  const icon = enabledSections.find(section => section.id === id)?.icon
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  return <div className="console-designed-scroll" data-section={id} data-hero-state="compact" data-hub-header="compact">
    <header className="console-hub-header">
      <div className="console-hub-heading-row">
        <ConsoleHomeButton onBack={onBack} />
        <div className="console-hub-identity">
          {icon && <span aria-hidden="true" className="console-hub-icon"><svg viewBox="0 0 24 24"><path d={icon} /></svg></span>}
          <div>
            <p className="console-hub-eyebrow">{stats.eyebrow}</p>
            <h1 className="console-hub-title">{title}</h1>
          </div>
        </div>
      </div>
      <h2 ref={heading} tabIndex={-1} className="sr-only">{title} hub</h2>
      <dl className="console-stat-tiles">
        {stats.tiles.map(({ label, cents, signed, placeholder }, index) => {
          const origin = reduce || index ? undefined : entry?.origin
          return <div key={label} className="console-stat-tile">
            <dt><ConsoleHandoff box={origin?.label}><span>{label}</span></ConsoleHandoff></dt>
            <dd className={redacted ? undefined : 'tabular-nums'} data-sign={!redacted && signed && cents ? (cents > 0 ? 'positive' : 'negative') : undefined}>
              <ConsoleHandoff box={origin?.figure}><span>
                {redacted ? 'Hidden' : cents === undefined ? placeholder ?? 'Unavailable' : <>
                  <span aria-hidden="true">{consoleMoney(cents, signed, true)}</span>
                  <span className="sr-only">{consoleMoney(cents, signed)}</span>
                </>}
              </span></ConsoleHandoff>
            </dd>
          </div>
        })}
      </dl>
    </header>
    <div className="console-hub-body">{children}</div>
  </div>
}

function HeroHub({ id, title, compactLabel = title, period, figure, strip, art, filters, tabs, entry, onBack, children, redacted }: HubFrame & HeroHeader) {
  const reduce = useConsoleReducedMotion()
  const filtersBelowHero = useSyncExternalStore(subscribeToPhoneFilters,
    () => window.matchMedia(phoneFilters).matches, () => false)
  const scroll = useRef<HTMLDivElement>(null)
  const hero = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const height = useMotionValue(280)
  const { scrollY } = useScroll({ container: scroll })
  const collapseProgress = () => {
    const end = Math.max(90, height.get() - 26)
    const value = Math.max(0, Math.min(1, (scrollY.get() - 20) / end))
    return reduce ? +(value >= .58) : value
  }
  const progress = useTransform(collapseProgress)
  const heroOpacity = useTransform(progress, [0, .3, .75, 1], [1, 1, 0, 0])
  const heroShift = useTransform(() => reduce ? 0 : -22 * collapseProgress())
  const heroMask = useTransform(() => {
    const scrolled = scrollY.get()
    if (scrolled <= 0) return 'none'
    // Translate the fixed dock edge into the moving hero's coordinates.
    const edge = scrolled + (reduce ? 0 : 22 * collapseProgress())
    return `linear-gradient(to bottom, transparent ${edge}px, black ${edge + 20}px)`
  })
  const headerOpacity = useTransform(progress, [0, .30, .75, 1], [0, 0, 1, 1])
  const headerShift = useTransform(progress, [0, 1], [12, 0])
  const [compact, setCompact] = useState(false)
  useMotionValueEvent(progress, 'change', value => {
    const next = value >= .6
    setCompact(current => current === next ? current : next)
  })

  useLayoutEffect(() => {
    const element = hero.current
    if (!element) return
    const measure = () => height.set(element.offsetHeight)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    heading.current?.focus({ preventScroll: true })
    return () => observer.disconnect()
  }, [height])

  return (
    <motion.div ref={scroll} layoutScroll className="console-designed-scroll" data-section={id} data-hero-state={compact ? 'compact' : 'expanded'}>
      <header className="console-hub-dock">
        <motion.div className="console-dock-material" style={{ opacity: compact ? 1 : headerOpacity }} aria-hidden="true" />
        <div className="console-dock-top">
          <ConsoleHomeButton onBack={onBack} />
          <h2 ref={heading} tabIndex={-1} className="sr-only">{title} hub</h2>
          <motion.div className="console-compact-title" style={{ opacity: headerOpacity, y: reduce ? 0 : headerShift }} aria-hidden={!compact}>
            <span>{compactLabel}</span>
            <strong className={redacted ? undefined : 'tabular-nums'}>{figure.cents === undefined ? figure.placeholder ?? (redacted ? 'Hidden' : 'Unavailable') : redacted ? 'Hidden' : consoleMoney(figure.cents, figure.signed)}</strong>
          </motion.div>
          {tabs && <div className="console-hub-tabs">{tabs}</div>}
        </div>
        {filters && !filtersBelowHero && <div className="console-hub-filters">{filters}</div>}
      </header>
      <motion.section ref={hero} className="console-expanded-hero" style={{ opacity: heroOpacity, y: reduce ? 0 : heroShift, maskImage: heroMask }} aria-hidden={compact}>
        <div className="console-expanded-copy">
          <ConsoleHeadline id={id} label={figure.label} figure={figure} reduced={reduce} title={title} period={period} origin={entry?.origin} redacted={redacted} />
          {strip.length > 0 && <ConsoleFigureStrip figures={strip} redacted={redacted} />}
        </div>
        <ConsoleHeroArt id={id} art={art} reduced={reduce} origin={entry?.origin?.art} redacted={redacted} />
      </motion.section>
      {filters && filtersBelowHero && <div className="console-hub-filters console-hub-filters-mobile">{filters}</div>}
      <div className="console-hub-body">{children}</div>
    </motion.div>
  )
}
