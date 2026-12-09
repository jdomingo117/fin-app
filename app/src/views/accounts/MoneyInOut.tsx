import { useRef, useState, type KeyboardEvent } from 'react'
import { ConsoleChartValues, ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, SignedAmount } from '../../components/console/ConsoleParts'
import { useConsolePreferences } from '../../components/console/ConsolePreferences'
import type { MoneyInOut as Flow } from '../../lib/accountView'
import { monthAxisLabels, monthLabel } from '../../lib/period'

const money = (cents: number) => consoleMoney(cents, false, true)

/** Paired monthly bars of every movement in and out, transfers included. Arrow keys move between months. */
export function MoneyInOut({ flow, today, redacted }: { flow: Flow; today: string; redacted: boolean }) {
  const audio = useConsolePreferences()
  const { months } = flow
  const [active, setActive] = useState<number | null>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const index = Math.min(active ?? months.length - 1, months.length - 1)
  const thisMonth = `${today.slice(0, 7)}-01`
  const labels = months.map(month => monthLabel(month.month) + (month.month === thisMonth ? ' so far' : ''))
  const axis = monthAxisLabels(months.map(month => month.month))
  const scale = Math.max(1, ...months.flatMap(month => [month.inCents, month.outCents]))
  const moved = months.some(month => month.inCents || month.outCents)
  const selected = months[index]

  function pick(next: number, cue: 'move' | 'hover') {
    if (next === index) return
    setActive(next)
    audio?.play(cue, next)
  }
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: months.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const clamped = Math.max(0, Math.min(months.length - 1, next))
    pick(clamped, 'move')
    buttons.current[clamped]?.focus()
  }

  return <ConsoleModule title={flow.title} order={2} tools={<span className="console-flow-legend" aria-hidden="true">
    <span data-flow="in">{flow.inLabel}</span><span data-flow="out">{flow.outLabel}</span>
  </span>}>
    <p className="console-account-note">{axis[0]} – {axis.at(-1)}, by month · transfers included</p>
    {!moved ? <ConsoleEmpty as="p">Nothing moved in or out in these six months.</ConsoleEmpty>
      : redacted ? <p className="console-chart-hidden">Chart values are hidden.</p> : <>
        <div className="console-flow-readout" aria-live="polite">
          <span>{labels[index]}</span>
          <strong className="tabular-nums">{money(selected.inCents)}<small>in</small></strong>
          <strong className="tabular-nums">{money(selected.outCents)}<small>out</small></strong>
          <span>Net <SignedAmount cents={selected.netCents} whole /></span>
        </div>
        <div className="console-flow-bars" role="group" aria-label="Months. Use the arrow keys to move between months." onKeyDown={onKey}>
          {months.map((month, i) => <button key={month.month} type="button" ref={button => { buttons.current[i] = button }}
            tabIndex={i === index ? 0 : -1} data-active={i === index || undefined}
            aria-label={`${labels[i]}: ${flow.inLabel} ${money(month.inCents)}, ${flow.outLabel} ${money(month.outCents)}`}
            onFocus={() => pick(i, 'hover')} onPointerEnter={() => pick(i, 'hover')}>
            <span className="console-flow-pair" aria-hidden="true">
              <i data-flow="in" style={{ blockSize: `${month.inCents / scale * 100}%` }} />
              <i data-flow="out" style={{ blockSize: `${month.outCents / scale * 100}%` }} />
            </span>
            <span className="console-flow-month" aria-hidden="true">{axis[i]}</span>
          </button>)}
        </div>
        <ConsoleChartValues labels={labels} series={[
          { label: flow.inLabel, data: months.map(month => month.inCents) },
          { label: flow.outLabel, data: months.map(month => month.outCents) },
          { label: 'Net', data: months.map(month => month.netCents) },
        ]} />
      </>}
  </ConsoleModule>
}
