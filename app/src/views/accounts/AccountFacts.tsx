import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleMeter, ConsoleStat, SignedAmount } from '../../components/console/ConsoleParts'
import ReportStatus from '../../components/ReportStatus'
import type { Account } from '../../data'
import { accountFacts, thirtyDayFlow } from '../../lib/accountView'
import type { useReport } from '../../hooks/useReport'
import type { accountFlow } from '../../lib/reports'

type FlowReport = ReturnType<typeof useReport<Awaited<ReturnType<typeof accountFlow>>>>

/** The figures that matter for this kind of account. A card shows how much of its limit is used. */
export function AccountFacts({ account, recent, redacted }: {
  account: Pick<Account, 'type' | 'balance' | 'credit_limit'>; recent: FlowReport; redacted: boolean
}) {
  const facts = accountFacts(account, recent.data ? thirtyDayFlow(recent.data.periods.current) : undefined)
  if (!facts) return null
  const { meter } = facts
  return <ConsoleModule title={facts.title} order={1}>
    <ReportStatus report={recent} label="Last 30 days" />
    {meter && <div className="console-account-meter">
      <ConsoleStat label="Of the credit limit">{redacted ? 'Hidden' : `${meter.percent}%`}</ConsoleStat>
      <ConsoleMeter percent={meter.percent} comparison={30} redacted={redacted} />
      {!redacted && <p className="console-account-note">The tick marks 30% of the limit.</p>}
    </div>}
    <dl className="console-account-facts">
      {facts.facts.map(fact => <div key={fact.label}>
        <dt>{fact.label}</dt>
        <dd>{'text' in fact ? fact.text : <SignedAmount cents={fact.cents} signed={!!fact.signed}
          colour={fact.signed ? 'signed' : 'neutral'} redacted={redacted} hiddenLabel="Hidden" />}</dd>
      </div>)}
    </dl>
  </ConsoleModule>
}
