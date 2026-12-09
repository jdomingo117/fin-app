import { ConsoleLineChart } from '../../components/console/ConsoleCharts'
import { ConsoleButton, ConsoleSelect } from '../../components/console/ConsoleControls'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleRow, ConsoleStat, SignedAmount } from '../../components/console/ConsoleParts'
import { FocusRow } from '../../components/console/FocusRow'
import ReportStatus from '../../components/ReportStatus'
import { useInvestmentActivity, type InvestmentActivity } from '../../hooks/useInvestmentActivity'
import type { useInvestmentOverview } from '../../hooks/useInvestmentOverview'
import { statusLabels, useInvestmentTaxRecords, yearLabel, type AmmaStatus } from '../../hooks/useInvestmentTaxRecords'
import { dayLabel, monthAxisLabels, monthLabel } from '../../lib/period'

type Overview = ReturnType<typeof useInvestmentOverview>
type Activity = ReturnType<typeof useInvestmentActivity>

/** "reinvested_distribution" reads "Reinvested distribution". */
const activityName = (type: string) => {
  const words = type.replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** An Invest account's holding, value history, activity and tax-time records. With balances hidden,
 * every amount, unit count, price, chart line and tax total reads Hidden. */
export function InvestmentModules({ accountId, overview, redacted }: { accountId: string; overview: Overview; redacted: boolean }) {
  const activity = useInvestmentActivity(accountId)
  const summary = overview.data?.summary
  if (!summary) return <ConsoleModule title="Investment holding">
    <ReportStatus report={overview} label="Investment holding" />
    {overview.data && <ConsoleEmpty>
      <p>No investment activity has been imported yet.</p>
      <p>Open Ingestion and upload a supported investment transaction export.</p>
    </ConsoleEmpty>}
  </ConsoleModule>
  const holding = <InvestmentHolding activity={activity} summary={summary} redacted={redacted} />
  const monthly = overview.data?.monthly ?? []
  return <>
    {monthly.length ? <FocusRow label="Investment analysis" className="console-module-grid">
      <InvestmentValue monthly={monthly} redacted={redacted} />
      {holding}
    </FocusRow> : holding}
    <InvestmentActivityModule activity={activity} redacted={redacted} />
    <InvestmentTaxRecords accountId={accountId} redacted={redacted} />
  </>
}

type Summary = NonNullable<NonNullable<Overview['data']>['summary']>
type Monthly = NonNullable<Overview['data']>['monthly']

function InvestmentHolding({ activity, summary, redacted }: { activity: Activity; summary: Summary; redacted: boolean }) {
  const { refreshPrice, refreshing, error } = activity
  const shown = (value: string) => redacted ? 'Hidden' : value
  const amount = (cents: number) => <SignedAmount cents={cents} signed={false} colour="neutral" redacted={redacted} hiddenLabel="Hidden" />
  const contributions = Number(summary.net_external_contributions_cents)
  const totalReturn = (summary.value_cents ?? 0) + Number(summary.cash_distributions_cents ?? 0) - contributions
  const returnPct = contributions === 0 ? 0 : totalReturn / contributions * 100
  const stale = !!summary.price_date && Date.now() - new Date(`${summary.price_date}T00:00:00Z`).getTime() > 4 * 86400_000
  return <ConsoleModule title={summary.instrument_name} order={1} tools={<span className="console-account-note">{`${summary.identifier} · ${summary.reconciliation_status}`}</span>}>
    <div className="console-investment-stats">
      <ConsoleStat size="small" label="Current value">{summary.value_cents === null ? 'Awaiting price' : amount(summary.value_cents)}</ConsoleStat>
      <ConsoleStat size="small" label="Units held">{shown(summary.calculated_units)}</ConsoleStat>
      <ConsoleStat size="small" label="Net contributions">{amount(contributions)}</ConsoleStat>
      <ConsoleStat size="small" label="Reinvested distributions">{amount(Number(summary.reinvested_distributions_cents))}</ConsoleStat>
      <ConsoleStat size="small" label="Investment return">
        <SignedAmount cents={totalReturn} redacted={redacted} hiddenLabel="Hidden" />{!redacted && <small className="console-investment-pct">{returnPct.toFixed(1).replace('-', '−')}%</small>}
      </ConsoleStat>
      <ConsoleStat size="small" label={summary.price_date ? `NAV · ${dayLabel(summary.price_date)}` : 'NAV'}>
        {summary.nav_price ? shown(`$${summary.nav_price}`) : 'Not priced'}
      </ConsoleStat>
    </div>
    <div className="console-investment-price">
      <p className="console-account-note">Daily managed-fund NAV is refreshed from Vanguard and keeps its real publication date.
        {stale && <> <strong className="text-warn">Price may be stale.</strong></>}</p>
      <ConsoleButton onClick={() => void refreshPrice()} disabled={refreshing}>{refreshing ? 'Refreshing price…' : 'Refresh price'}</ConsoleButton>
    </div>
    {error && <p role="alert" className="console-account-note">{error}</p>}
  </ConsoleModule>
}

/** Value at each month end. Contributions to date sit beside it in the chart values. */
function InvestmentValue({ monthly, redacted }: { monthly: Monthly; redacted: boolean }) {
  const axis = monthAxisLabels(monthly.map(point => point.valuation_date))
  const points = monthly.map((point, i) => ({ label: monthLabel(point.valuation_date), axisLabel: axis[i], cents: Number(point.value_cents) }))
  return <ConsoleModule title="Value and contributions">
    <p className="console-account-note">Value at each month end. The chart values list your contributions to date beside it.</p>
    <ConsoleLineChart points={points} showChange redacted={redacted}
      label="Investment value at each month end" seriesLabel="Value"
      tableSeries={[{ label: 'Contributions', data: monthly.map(point => Number(point.cumulative_contributions_cents)) }]} />
  </ConsoleModule>
}

function InvestmentActivityModule({ activity, redacted }: { activity: Activity; redacted: boolean }) {
  const { page, funding, activities, cashMovement } = activity
  const count = page.data?.count ?? 0
  const next = page.data?.next
  const meta = (row: InvestmentActivity) => [
    dayLabel(row.trade_date),
    !redacted && `${row.quantity_delta} units${row.unit_price ? ` at $${row.unit_price}` : ''}`,
    !redacted && row.brokerage_cents !== 0 && `${consoleMoney(row.brokerage_cents)} brokerage`,
  ].filter(Boolean).join(' · ')
  return <ConsoleModule title="Investment activity" order={2}>
    {count > 0 && <p className="console-account-note tabular-nums">{count} {count === 1 ? 'activity' : 'activities'}</p>}
    <ReportStatus report={page} label="Investment activity" />
    <ReportStatus report={funding} label="Cash movements" />
    {page.data && !activities.length && <ConsoleEmpty as="p">No activity has been imported yet.</ConsoleEmpty>}
    <ul className="console-rows">
      {activities.map(row => {
        const cash = cashMovement(row)
        return <ConsoleRow key={row.id} name={activityName(row.activity_type)} meta={meta(row)}
          detail={cash && <small>{cash.direction} {cash.name} · {cash.state}</small>}
          amount={{ cents: row.value_cents, signed: false, colour: 'neutral', redacted, hiddenLabel: 'Hidden' }} />
      })}
    </ul>
    {(page.page > 1 || next) && <footer className="console-list-pager">
      <ConsoleButton disabled={page.page === 1} onClick={page.previous}>Previous</ConsoleButton>
      <span className="tabular-nums">Page {page.page}</span>
      <ConsoleButton disabled={!next} onClick={() => next && page.next(next)}>Next</ConsoleButton>
    </footer>}
  </ConsoleModule>
}

function InvestmentTaxRecords({ accountId, redacted }: { accountId: string; redacted: boolean }) {
  const { summaries, statusOf, loading, savingYear, error, updateStatus, downloadSummary } = useInvestmentTaxRecords(accountId)
  const totals = (year: (typeof summaries)[number]) => redacted ? 'Totals hidden' : [
    `Purchases ${consoleMoney(year.purchases_cents)}`,
    `distributions ${consoleMoney(year.reinvested_distributions_cents + year.cash_distributions_cents)}`,
    `fees and brokerage ${consoleMoney(year.fees_cents + year.brokerage_cents)}`,
  ].join(' · ')
  return <ConsoleModule title="Tax-time records" order={3}
    tools={<ConsoleButton onClick={downloadSummary} disabled={loading || summaries.length === 0}>Download summary</ConsoleButton>}>
    <p className="console-account-note">These totals organise your records; they are not a tax return or CGT calculation. Managed-fund tax components and cost-base adjustments can differ from cash or reinvested distributions, so use the final AMMA statement and professional advice where appropriate.</p>
    {error && <p role="alert" className="console-account-note">{error}</p>}
    {loading ? <p role="status" className="console-account-note">Loading financial-year records…</p>
      : summaries.length === 0 ? <ConsoleEmpty as="p">No activity is available to summarise.</ConsoleEmpty>
      : <ul className="console-rows">
        {summaries.map(year => <ConsoleRow key={year.financial_year} name={yearLabel(year.financial_year)} meta={totals(year)}
          detail={<small className={year.disposal_count > 0 ? 'text-warn' : undefined}>
            {year.disposal_count > 0 ? `${year.disposal_count} ${year.disposal_count === 1 ? 'disposal' : 'disposals'} to review` : 'No disposals recorded'}
          </small>}
          action={<ConsoleSelect className="console-investment-status" value={statusOf(year.financial_year)}
            ariaLabel={`AMMA statement status for ${yearLabel(year.financial_year)}`} disabled={savingYear === year.financial_year}
            onChange={value => void updateStatus(year.financial_year, value as AmmaStatus)}>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </ConsoleSelect>} />)}
      </ul>}
  </ConsoleModule>
}
