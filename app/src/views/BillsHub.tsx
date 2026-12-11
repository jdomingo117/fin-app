import { useState } from 'react'
import { Navigate, useOutletContext } from 'react-router-dom'
import { ConsoleButton } from '../components/console/ConsoleControls'
import ConsoleHub, { ConsoleModule, type ConsoleArt, type ConsoleFigure } from '../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleRow } from '../components/console/ConsoleParts'
import type { ConsoleOutlet } from '../components/console/ConsoleViewport'
import { FocusRow } from '../components/console/FocusRow'
import { billAmount } from '../components/console/HomeCards'
import { budgetCategoryLook } from '../components/console/IconChip'
import { usePlanReports } from '../components/console/PlanReports'
import { useSeriesManager } from '../components/console/SeriesManager'
import ReportStatus from '../components/ReportStatus'
import { fmtCents } from '../data'
import { useRedactBalances } from '../hooks/useRedactBalances'
import { BILLS_WINDOW_DAYS, billWhen, billsPaid, cadenceText, planBills, planDay, type PaidCharge } from '../lib/consolePlan'
import { noticeState } from '../lib/consoleNotices'
import { TODAY, dateRangeLabel } from '../lib/period'
import type { Series } from '../lib/recurring'
import { useView } from '../router'
import '../components/console/console-plan.css'

/**
 * Console's Bills hub: active recurring series from the session's shared
 * recurrence read, soonest first. Managing a bill only changes Halcyon's
 * projection, through manage-recurring-series, with the existing form.
 */
export default function BillsHub() {
  const route = useOutletContext<ConsoleOutlet | null>()
  const { go } = useView()
  const redacted = useRedactBalances()
  const { recurrence } = usePlanReports({ recurrence: true })
  const data = recurrence.data
  const bills = data ? planBills(data.active, TODAY) : undefined
  const paid = data ? billsPaid(data.series, TODAY) : undefined
  const { manage, status, dialog } = useSeriesManager('Bill')

  if (!route) return <Navigate to="/expenses" replace state={noticeState('recurring')} />

  const windowLabel = `Due in the next ${BILLS_WINDOW_DAYS} days`
  // With no bills detected at all, say so rather than report $0 due.
  const figure: ConsoleFigure = bills?.upcoming.length ? { label: windowLabel, cents: bills.dueCents }
    : { label: windowLabel, placeholder: bills ? 'No bills detected' : recurrence.error ? 'Unavailable' : 'Loading…' }
  const strip: ConsoleFigure[] = data && paid && bills?.upcoming.length ? [
    { label: 'Next due', text: bills.next ? `${bills.next.label} · ${billWhen(bills.next.nextExpected, TODAY).replace(/^Due /, '')}` : 'Nothing scheduled' },
    { label: 'Paid this month', cents: paid.monthCents },
    { label: 'Monthly commitment', cents: data.monthlyCommitment },
  ] : []
  const ratio = data?.pressure.ratio
  const art: ConsoleArt | undefined = data && ratio !== null && ratio !== undefined ? {
    label: `Recurring share of the last 30 days’ spending, ${fmtCents(data.pressure.recurring)} of ${fmtCents(data.pressure.total)}`,
    percent: Math.max(0, Math.min(100, Math.round(ratio * 100))), caption: 'Recurring share',
  } : undefined
  const later = bills?.upcoming.filter(series => !bills.due.includes(series)) ?? []

  return <ConsoleHub id="bills" title="Bills" compactLabel={`Due in ${BILLS_WINDOW_DAYS} days`} period={dateRangeLabel(TODAY, bills?.until ?? TODAY, true)} onBack={route.back}
    entry={route.entry?.id === 'bills' ? route.entry : undefined} figure={figure} strip={strip} art={art} redacted={redacted}>
    <div className="console-analysis-modules console-plan">
      {data && (recurrence.error || recurrence.pending) && <div className="console-plan-status"><ReportStatus report={recurrence} label="Bills" /></div>}
      {status}
      {!bills || !paid ? <ConsoleModule title={windowLabel}><ConsoleEmpty><ReportStatus report={recurrence} label="Bills" /></ConsoleEmpty></ConsoleModule>
        : !bills.upcoming.length ? <ConsoleModule title={windowLabel}>
          <ConsoleEmpty as="p">No recurring bills detected yet. Halcyon finds a bill once a merchant has charged an account at a steady interval at least three times.</ConsoleEmpty>
        </ConsoleModule>
        : <FocusRow label="Bill modules" className="console-module-grid">
          <ConsoleModule title={windowLabel}>
            {bills.due.length ? <BillList label={windowLabel} bills={bills.due} redacted={redacted} onManage={manage} />
              : <ConsoleEmpty as="p">Nothing is due in the next {BILLS_WINDOW_DAYS} days.</ConsoleEmpty>}
            {bills.estimated && <p className="console-plan-note">Variable bills show an estimate from their recent charges.</p>}
          </ConsoleModule>
          <div className="console-module-companions">
            <ConsoleModule title="Later" order={1}>
              {later.length ? <BillList label="Later bills" bills={later} redacted={redacted} onManage={manage} />
                : <ConsoleEmpty as="p">No other active bills.</ConsoleEmpty>}
            </ConsoleModule>
            {paid.history.length > 0 && <PaidHistory history={paid.history} redacted={redacted} />}
            <ConsoleModule title="Recurring" order={3}>
              <p className="console-plan-note">The next 30 days, six months of recurring spend and charges Halcyon isn’t sure about yet are in Spending.</p>
              <ConsoleButton onClick={() => go('expenses', { state: noticeState('recurring') })}>Open recurring charges</ConsoleButton>
            </ConsoleModule>
          </div>
        </FocusRow>}
    </div>
    {dialog}
  </ConsoleHub>
}

/** A bill with its due date, cadence and account. The row opens the bill's form. */
function BillList({ label, bills, redacted, onManage }: { label: string; bills: Series[]; redacted: boolean; onManage: (series: Series) => void }) {
  return <ul className="console-rows console-plan-rows" aria-label={label}>
    {bills.map(series => <ConsoleRow key={series.id} lead={{ look: budgetCategoryLook(series.cat) }} recordLabel
      name={<><span className="sr-only">Manage </span>{series.label}</>}
      meta={`${billWhen(series.nextExpected, TODAY)} · ${cadenceText[series.cadence]} · ${series.fundingAccount}`}
      trailing={<span className={`console-plan-figure${redacted ? '' : ' tabular-nums'}`}>{redacted ? 'Hidden' : billAmount(series)}</span>}
      button={{ onClick: () => onManage(series), 'data-plan-bill': series.id }} />)}
  </ul>
}

const PAID_SHOWN = 8

/** What recurring bills charged, newest first: the last few, or every payment on request. */
function PaidHistory({ history, redacted }: { history: PaidCharge[]; redacted: boolean }) {
  const [all, setAll] = useState(false)
  const shown = all ? history : history.slice(0, PAID_SHOWN)
  return <ConsoleModule title="Paid history" order={2}>
    <p className="console-plan-note">Payments Halcyon matched to your recurring bills</p>
    <ul className="console-rows console-plan-rows" aria-label="Paid history">
      {shown.map(charge => <ConsoleRow key={`${charge.series.id}-${charge.date}-${charge.cents}`} recordLabel
        lead={{ look: budgetCategoryLook(charge.series.cat) }} name={charge.series.label}
        meta={`Paid ${planDay(charge.date, TODAY)} · ${charge.series.fundingAccount}`}
        amount={{ cents: -charge.cents, colour: 'neutral', redacted, hiddenLabel: 'Hidden' }} />)}
    </ul>
    {history.length > PAID_SHOWN && <ConsoleButton variant="link" aria-expanded={all} onClick={() => setAll(value => !value)}>
      {all ? 'Show fewer payments' : `Show all ${history.length} payments`}
    </ConsoleButton>}
  </ConsoleModule>
}
