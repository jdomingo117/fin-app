import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ConsoleChartValues, ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleEmpty, ConsoleRow, SignedAmount } from '../../components/console/ConsoleParts'
import { ConsolePills } from '../../components/console/ConsolePills'
import { useConsolePreferences } from '../../components/console/ConsolePreferences'
import { FocusRow } from '../../components/console/FocusRow'
import { budgetCategoryLook } from '../../components/console/IconChip'
import { billWhen, cadenceText, daysUntil } from '../../lib/consolePlan'
import { dayLabel } from '../../lib/period'
import { shiftedDay } from '../../lib/recurrenceScope'
import type { RecurringCandidate, Series } from '../../lib/recurring'
import {
  RECURRING_HORIZON_DAYS, priceNotice, priceStep, recentCharges, recurringType, recurringTypes, reminderDue,
  type ProjectedCharge, type RecurringMonth, type RecurringScope, type RecurringType,
} from '../../lib/recurringView'

const typeHue: Record<RecurringType, number> = { Housing: 255, Bills: 60, Subscriptions: 290, Transport: 200 }
const hue = (type: RecurringType) => ({ '--recurring-hue': typeHue[type] }) as CSSProperties
const money = (cents: number) => consoleMoney(cents)
const long = (date: string, part: 'weekday' | 'month') =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-AU', { [part]: 'long', timeZone: 'UTC' })
const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`
const inDays = (date: string, today: string) => {
  const days = daysUntil(date, today)
  return days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`
}

/** One focus stop that moves through items with the arrow keys, Home and End, as the Console charts do. */
function useScrub(count: number, initial: number) {
  const audio = useConsolePreferences()
  const [picked, setPicked] = useState<number | null>(null)
  const index = Math.min(picked ?? initial, Math.max(0, count - 1))
  function pick(next: number, cue: 'move' | 'hover') {
    const clamped = Math.max(0, Math.min(count - 1, next))
    if (clamped === index) return
    setPicked(clamped)
    audio?.play(cue, clamped)
  }
  function onKeyDown(event: KeyboardEvent) {
    const next = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, Home: 0, End: count - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    pick(next, 'move')
  }
  return { index, pick, onKeyDown }
}

export function ConsoleRecurring({ scope, charges, months, today, redacted, onManage }: {
  scope: RecurringScope; charges: ProjectedCharge[]; months: RecurringMonth[]; today: string; redacted: boolean
  onManage: (series: Series) => void
}) {
  const notice = priceNotice(scope.active)
  const counted = scope.series.length > 0
  return <div className="console-spending console-recurring">
    {notice && <div className="console-recurring-notice" role="note" data-console-record-label>
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d={notice.change > 0 ? 'M3 17l6-6 4 4 8-8M15 7h6v6' : 'M3 7l6 6 4-4 8 8M15 17h6v-6'} /></svg>
      <p>
        <strong>{redacted ? `${notice.series.label}’s price went ${notice.change > 0 ? 'up' : 'down'}`
          : `${notice.series.label} went ${notice.change > 0 ? 'up' : 'down'} ${money(Math.abs(notice.change))} a charge`}</strong>
        <span>{redacted ? `Since ${dayLabel(notice.since)}` : `${money(notice.from)} to ${money(notice.to)} since ${dayLabel(notice.since)}, about ${consoleMoney(Math.abs(notice.yearly), false, true)} ${notice.change > 0 ? 'more' : 'less'} a year`} · {notice.series.fundingAccount}</span>
      </p>
      <ConsoleButton onClick={() => onManage(notice.series)}>Review {notice.series.label}</ConsoleButton>
    </div>}
    {!counted && !scope.untracked.length && !scope.candidates.length
      ? <ConsoleModule title="Recurring charges">
        <ConsoleEmpty as="p">No recurring charges found. Halcyon finds one once a merchant has charged an account at a steady interval at least three times.</ConsoleEmpty>
      </ConsoleModule>
      : <>
        <FocusRow label="Recurring timing" className="console-recurring-timing">
          <NextThirtyDays charges={charges} today={today} redacted={redacted} />
        </FocusRow>
        <FocusRow label="Recurring detail" className="console-spending-secondary">
          <RecurringByMonth months={months} redacted={redacted} />
          <RecurringCharges active={scope.active} today={today} redacted={redacted} onManage={onManage} />
        </FocusRow>
        {(scope.dormant.length > 0 || scope.untracked.length > 0 || scope.candidates.length > 0) &&
          <FocusRow label="Recurring review" className="console-recurring-timing">
            <NotCounted scope={scope} redacted={redacted} onManage={onManage} />
          </FocusRow>}
      </>}
  </div>
}

function TypeLegend({ types }: { types: readonly RecurringType[] }) {
  return <ul className="console-recurring-legend" aria-label="Types">
    {types.map(type => <li key={type} style={hue(type)}><i aria-hidden="true" />{type}</li>)}
  </ul>
}

function NextThirtyDays({ charges, today, redacted }: { charges: ProjectedCharge[]; today: string; redacted: boolean }) {
  const until = shiftedDay(today, RECURRING_HORIZON_DAYS - 1)
  const { index, pick, onKeyDown } = useScrub(charges.length, 0)
  const selected = charges[index]
  const total = charges.reduce((sum, charge) => sum + charge.cents, 0)
  const largest = Math.max(1, ...charges.map(charge => charge.cents))
  const stacked = new Map<string, number>()
  const types = recurringTypes.filter(type => charges.some(charge => charge.type === type))
  const describe = (charge: ProjectedCharge) => `${long(charge.date, 'weekday')} ${dayLabel(charge.date)}: ${charge.series.label}${redacted ? '' : `, ${money(charge.cents)}${charge.estimated ? ' (estimate)' : ''}`}`
  return <ConsoleModule title="Next 30 days" tools={types.length > 0 ? <TypeLegend types={types} /> : undefined}>
    <p className="console-spending-sub">
      {dayLabel(today)} – {dayLabel(until)} · {plural(charges.length, 'charge')}{redacted ? '' : ` · ${money(total)}`}
    </p>
    {!selected ? <ConsoleEmpty as="p">Nothing is expected in the next 30 days.</ConsoleEmpty> : <>
      <div className="console-recurring-readout" aria-hidden="true">
        <span>{long(selected.date, 'weekday')} {dayLabel(selected.date)} · {inDays(selected.date, today)}</span>
        <strong>{selected.series.label}</strong>
        {!redacted && <b className="tabular-nums">{money(selected.cents)}</b>}
        <small>{cadenceText[selected.series.cadence]} · {selected.series.fundingAccount} · {selected.type}{selected.estimated ? ' · estimate' : ''}</small>
      </div>
      <div className="console-recurring-track" role="slider" tabIndex={0} data-focus-ring
        aria-label="Upcoming charges. Use the arrow keys to move between charges."
        aria-valuemin={0} aria-valuemax={charges.length - 1} aria-valuenow={index} aria-valuetext={describe(selected)}
        onKeyDown={onKeyDown}>
        {charges.map((charge, i) => {
          const day = daysUntil(charge.date, today)
          const level = stacked.get(charge.date) ?? 0
          stacked.set(charge.date, level + 1)
          const size = redacted ? 18 : Math.round(14 + 26 * Math.sqrt(charge.cents / largest))
          return <i key={`${charge.series.id}-${charge.date}`} aria-hidden="true" data-active={i === index || undefined}
            onPointerEnter={() => pick(i, 'hover')} onPointerDown={() => pick(i, 'hover')}
            style={{ ...hue(charge.type), '--day': day / (RECURRING_HORIZON_DAYS - 1), '--level': level, '--size': `${size}px` } as CSSProperties} />
        })}
        {[0, 7, 14, 21, 28].map(offset => <span key={offset} aria-hidden="true" className="console-recurring-tick"
          style={{ '--day': offset / (RECURRING_HORIZON_DAYS - 1) } as CSSProperties}>{dayLabel(shiftedDay(today, offset))}</span>)}
      </div>
    </>}
  </ConsoleModule>
}

function RecurringByMonth({ months, redacted }: { months: RecurringMonth[]; redacted: boolean }) {
  const { index, pick, onKeyDown } = useScrub(months.length, months.length - 1)
  const selected = months[index]
  const scale = Math.max(1, ...months.map(month => month.total))
  const types = recurringTypes.filter(type => months.some(month => month.byType[type] > 0))
  const label = (month: RecurringMonth) => `${long(month.month, 'month')}${month.current ? ' so far' : ''}`
  const split = (month: RecurringMonth) => types.filter(type => month.byType[type] > 0).map(type => `${type} ${money(month.byType[type])}`).join(' · ')
  return <ConsoleModule title="Recurring spend by month" order={1} tools={types.length > 0 ? <TypeLegend types={types} /> : undefined}>
    <p className="console-spending-sub">Paid each month, split by type</p>
    {redacted ? <p className="console-chart-hidden">Chart values are hidden.</p>
      : !types.length ? <ConsoleEmpty as="p">No recurring charges in the last six months.</ConsoleEmpty> : <>
        <div className="console-recurring-readout" aria-hidden="true">
          <span>{label(selected)}</span>
          <b className="tabular-nums">{money(selected.total)}</b>
          <small>{split(selected) || 'Nothing paid'}</small>
        </div>
        <div className="console-recurring-months" role="slider" tabIndex={0} data-focus-ring
          aria-label="Recurring spend by month. Use the arrow keys to move between months."
          aria-valuemin={0} aria-valuemax={months.length - 1} aria-valuenow={index}
          aria-valuetext={`${label(selected)}: ${money(selected.total)}${split(selected) ? `, ${split(selected)}` : ''}`}
          onKeyDown={onKeyDown}>
          {months.map((month, i) => <span key={month.month} aria-hidden="true" data-active={i === index || undefined}
            onPointerEnter={() => pick(i, 'hover')} onPointerDown={() => pick(i, 'hover')}>
            <span className="console-recurring-stack" style={{ blockSize: `${month.total / scale * 100}%` }}>
              {types.filter(type => month.byType[type] > 0).map(type =>
                <i key={type} style={{ ...hue(type), flexGrow: month.byType[type] }} />)}
            </span>
            <small>{dayLabel(month.month).split(' ')[1]}</small>
          </span>)}
        </div>
        <ConsoleChartValues labels={months.map(label)}
          series={[...types.map(type => ({ label: type, data: months.map(month => month.byType[type]) })),
            { label: 'Total', data: months.map(month => month.total) }]} />
      </>}
  </ConsoleModule>
}

type TypeFilter = RecurringType | 'all'

function RecurringCharges({ active, today, redacted, onManage }: {
  active: Series[]; today: string; redacted: boolean; onManage: (series: Series) => void
}) {
  const [filter, setFilter] = useState<TypeFilter>('all')
  const types = recurringTypes.filter(type => active.some(series => recurringType(series) === type))
  const shown = filter === 'all' || !types.includes(filter) ? active : active.filter(series => recurringType(series) === filter)
  const monthly = Math.round(shown.reduce((sum, series) => sum + series.monthly, 0))
  return <ConsoleModule title="Recurring charges" order={2}>
    <p className="console-spending-sub">
      {plural(shown.length, 'active charge')} found from your history{redacted ? '' : ` · ${money(monthly)} a month`}
    </p>
    {types.length > 1 && <ConsolePills label="Show" value={filter === 'all' || types.includes(filter) ? filter : 'all'}
      onChange={setFilter} options={[{ value: 'all', label: 'All' }, ...types.map(type => ({ value: type, label: type }))]} />}
    {!shown.length ? <ConsoleEmpty as="p">No active recurring charges.</ConsoleEmpty> :
      <ul className="console-rows console-recurring-rows" aria-label="Recurring charges">
        {shown.map((series, i) => {
          const step = priceStep(series)
          const history = recentCharges(series)
          const peak = Math.max(1, ...history)
          const type = recurringType(series)
          return <ConsoleRow key={series.id} lead={{ look: budgetCategoryLook(series.cat) }} recordLabel
            name={<>{series.label}{step && <span className="console-recurring-badge">
              {redacted ? 'Price changed' : `${consoleMoney(step.to - step.from, true)} since ${dayLabel(step.since)}`}
            </span>}</>}
            meta={`${cadenceText[series.cadence]} · ${series.fundingAccount} · ${type}${reminderDue(series, today) ? ' · Reminder due' : ''}`}
            trailing={<>
              {!redacted && <span className="console-recurring-spark" aria-hidden="true" style={hue(type)}>
                {history.map((cents, j) => <i key={j} data-latest={j === history.length - 1 || undefined}
                  style={{ blockSize: `${Math.max(12, cents / peak * 100)}%` }} />)}
              </span>}
              <span className="console-recurring-when"><small>Next</small>{billWhen(series.nextExpected, today).replace(/^Due /, '')}</span>
              <span className="console-recurring-amount">
                <SignedAmount cents={series.expected} signed={false} colour="neutral" redacted={redacted} />
                {!redacted && <small>{series.cadence === 'Monthly' ? 'a month' : `about ${money(Math.round(series.monthly))} a month`}{series.kind === 'variable' ? ' · varies' : ''}</small>}
              </span>
            </>}
            button={{ onClick: () => onManage(series), 'aria-label': `Manage ${series.label}`, 'data-recurring-series': series.id,
              style: { '--row': i } as CSSProperties }} />
        })}
      </ul>}
  </ConsoleModule>
}

const CANDIDATES_SHOWN = 6

function NotCounted({ scope, redacted, onManage }: { scope: RecurringScope; redacted: boolean; onManage: (series: Series) => void }) {
  const [allCandidates, setAllCandidates] = useState(false)
  const candidates = allCandidates ? scope.candidates : scope.candidates.slice(0, CANDIDATES_SHOWN)
  const managed = (series: Series, meta: string) => <ConsoleRow key={series.id} lead={{ look: { ...budgetCategoryLook(series.cat), muted: true } }}
    name={series.label} meta={meta} recordLabel amount={{ cents: series.expected, signed: false, colour: 'neutral', redacted }}
    button={{ onClick: () => onManage(series), 'aria-label': `Manage ${series.label}`, 'data-recurring-series': series.id }} />
  const candidate = (item: RecurringCandidate) => {
    const last = item.charges[item.charges.length - 1]
    return <ConsoleRow key={item.id} lead={{ look: { ...budgetCategoryLook(item.cat), muted: true } }} name={item.label} recordLabel
      meta={item.source === 'annual_evidence' ? `Possibly annual · 2 charges so far · one more renewal confirms it`
        : `${item.suggestedCadence ? `Possibly ${cadenceText[item.suggestedCadence].toLowerCase()}` : 'Possibly recurring'} · ${plural(item.charges.length, 'charge')} so far · last ${dayLabel(item.lastCharged)}`}
      amount={{ cents: last.amount, signed: false, colour: 'neutral', redacted }} />
  }
  return <ConsoleModule title="Not in your totals">
    <p className="console-spending-sub">Charges that stopped, that you stopped tracking, or that need more history before Halcyon counts them</p>
    <ul className="console-rows" aria-label="Not in your totals">
      {scope.dormant.map(series => managed(series, `Stopped charging · last ${dayLabel(series.lastCharged)} · ${cadenceText[series.cadence]}`))}
      {scope.untracked.map(series => managed(series, `${series.trackingState === 'dismissed' ? 'Dismissed' : 'Stopped tracking'} · open to resume`))}
      {candidates.map(candidate)}
    </ul>
    {scope.candidates.length > CANDIDATES_SHOWN && <ConsoleButton variant="link" aria-expanded={allCandidates}
      onClick={() => setAllCandidates(value => !value)}>
      {allCandidates ? 'Show fewer possible charges' : `Show all ${scope.candidates.length} possible charges`}
    </ConsoleButton>}
  </ConsoleModule>
}
