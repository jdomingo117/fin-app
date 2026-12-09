import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleMeter, ConsoleRow } from '../../components/console/ConsoleParts'
import { billAmount } from '../../components/console/HomeCards'
import { budgetCategoryLook } from '../../components/console/IconChip'
import { usePlanReports } from '../../components/console/PlanReports'
import ReportStatus from '../../components/ReportStatus'
import { categoryDisplayName } from '../../data'
import type { useReport } from '../../hooks/useReport'
import { whereItWent } from '../../lib/accountView'
import { billWhen, cadenceText, planBills } from '../../lib/consolePlan'
import type { accountFlow } from '../../lib/reports'

type FlowReport = ReturnType<typeof useReport<Awaited<ReturnType<typeof accountFlow>>>>
const COMING_UP = 5

/** Last 30 days of spending by category, then the bills Halcyon expects to draw on this account. */
export function WhereItWent({ accountId, recent, today, redacted }: {
  accountId: string; recent: FlowReport; today: string; redacted: boolean
}) {
  const { recurrence } = usePlanReports({ recurrence: true })
  const shares = recent.data ? whereItWent(recent.data.categories) : []
  const bills = recurrence.data ? planBills(recurrence.data.active, today).upcoming.filter(series => series.accountId === accountId) : []
  return <ConsoleModule title="Where it went" order={3}>
    <p className="console-account-note">Spending by category · last 30 days</p>
    <ReportStatus report={recent} label="Where it went" />
    {recent.data && !shares.length && <ConsoleEmpty as="p">No spending from this account in the last 30 days.</ConsoleEmpty>}
    {redacted && shares.length > 0 && <p className="console-account-note">Category amounts are hidden.</p>}
    {shares.length > 0 && <ul className="console-rows" aria-label="Spending by category">
      {shares.map(share => <ConsoleRow key={share.category ?? 'other'} recordLabel
        lead={{ look: budgetCategoryLook(share.category ?? 'Other') }}
        name={share.category ? categoryDisplayName(share.category) : 'Other'}
        meta={redacted ? undefined : `${share.percent}% of spending`}
        detail={<ConsoleMeter variant="share" percent={share.width} redacted={redacted} />}
        amount={{ cents: share.cents, signed: false, whole: true, colour: 'neutral', redacted, hiddenLabel: 'Hidden' }} />)}
    </ul>}
    {bills.length > 0 && <section className="console-account-coming" aria-label="Coming up from this account">
      <h3>Coming up from this account</h3>
      <ul className="console-rows">
        {bills.slice(0, COMING_UP).map(series => <ConsoleRow key={series.id} recordLabel name={series.label}
          meta={`${billWhen(series.nextExpected, today)} · ${cadenceText[series.cadence]}`}
          trailing={<span className={`console-row-amount${redacted ? '' : ' tabular-nums'}`}>{redacted ? 'Hidden' : billAmount(series)}</span>} />)}
      </ul>
      {bills.length > COMING_UP && <p className="console-account-note">And {bills.length - COMING_UP} more in Bills.</p>}
    </section>}
  </ConsoleModule>
}
