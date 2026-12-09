import { QueueNavigation } from './QueueNavigation'
import ReportStatus from './ReportStatus'
import { fmtCents, glowColor } from '../data'
import Tile from './Tile'
import Area from './charts/Area'
import InvestmentTaxAwareness from './InvestmentTaxAwareness'
import { InlineActivity } from './OperationStatus'
import { useInvestmentActivity } from '../hooks/useInvestmentActivity'
import type { useInvestmentOverview } from '../hooks/useInvestmentOverview'

/** The Classic Invest-account detail. Console builds its own modules in views/accounts/InvestmentModules.tsx. */
export default function InvestmentAccountActivity({ accountId, overview, redacted = false }: {
  accountId: string; overview: ReturnType<typeof useInvestmentOverview>; redacted?: boolean
}) {
  // With balances hidden, every amount, unit count, price and chart line is hidden too.
  const shown = (value: string) => redacted ? 'Hidden' : value
  const { page: activityPage, funding, activities, cashMovement, refreshPrice, refreshing, error } = useInvestmentActivity(accountId)
  const summary = overview.data?.summary
  const monthly = overview.data?.monthly ?? []
  const loading = overview.pending || activityPage.pending || funding.pending

  const failed = [overview,activityPage,funding].find(report => report.error)
  if (failed) return <ReportStatus label="Investment activity" report={failed} />
  if (loading) return <Tile title="Investment holding"><div className="flex min-h-20 items-center gap-2 py-5 text-[13px] text-muted" role="status"><InlineActivity label="Loading investment activity" size="compact" />Loading investment activity…</div></Tile>
  if (error) return <Tile title="Investment holding"><p role="alert" className="py-5 text-[13px] text-neg">{error}</p></Tile>
  if (!summary) return <Tile title="Investment holding"><div className="py-6 text-center"><p className="text-[13px] text-muted">No investment activity has been imported yet.</p><p className="mt-1 text-[12px] text-muted">Open Ingestion and upload a supported investment transaction export.</p></div></Tile>

  const totalReturn = (summary.value_cents ?? 0) + Number(summary.cash_distributions_cents ?? 0) - Number(summary.net_external_contributions_cents)
  const returnPct = Number(summary.net_external_contributions_cents) === 0 ? 0 : totalReturn / Number(summary.net_external_contributions_cents) * 100
  const series = [
    { data: monthly.map(point => Number(point.value_cents)), color: glowColor.green, label: 'Value' },
    { data: monthly.map(point => Number(point.cumulative_contributions_cents)), color: glowColor.blue, fill: false, label: 'Contributions' },
  ]
  return <Tile title={summary.instrument_name} tag={`${summary.identifier} · ${summary.reconciliation_status}`}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--hair)] bg-black/[0.02] px-3 py-2">
      <p className="text-[12.5px] text-muted">Daily managed-fund NAV is refreshed from Vanguard and retains its real publication date. {summary.price_date && (Date.now() - new Date(`${summary.price_date}T00:00:00Z`).getTime() > 4 * 86400_000) ? <strong className="text-warn">Price may be stale.</strong> : null}</p>
      <button type="button" onClick={refreshPrice} disabled={refreshing} className="micro inline-flex items-center gap-2 rounded-lg border border-[var(--hair)] px-3 py-1.5 text-ink transition hover:bg-black/[0.04] disabled:opacity-50">{refreshing && <InlineActivity label="Refreshing price" size="compact" />}{refreshing ? 'Refreshing price…' : 'Refresh price'}</button>
    </div>
    <div className="grid grid-cols-2 gap-3 border-b border-[var(--hair-soft)] pb-5 sm:grid-cols-3 xl:grid-cols-6">
      <Metric label="Current value" value={summary.value_cents === null ? 'Awaiting price' : shown(fmtCents(summary.value_cents))} />
      <Metric label="Units held" value={shown(summary.calculated_units)} />
      <Metric label="Net contributions" value={shown(fmtCents(summary.net_external_contributions_cents))} />
      <Metric label="Reinvested distributions" value={shown(fmtCents(summary.reinvested_distributions_cents))} />
      <Metric label="Investment return" value={shown(`${totalReturn >= 0 ? '+' : '-'}${fmtCents(Math.abs(totalReturn))} · ${returnPct.toFixed(1)}%`)} />
      <Metric label={summary.price_date ? `NAV · ${summary.price_date}` : 'NAV'} value={summary.nav_price ? shown(`$${summary.nav_price}`) : 'Not priced'} />
    </div>
    {monthly.length > 0 && <div className="mt-5 rounded-[10px] border border-[var(--hair-soft)] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div><p className="text-[13px] font-semibold">Value vs contributions</p><p className="text-[11.5px] text-muted">Market movement is separated from money you added.</p></div><div className="flex gap-3 text-[11px] text-muted"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-accent" />Value</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-muted" />Contributions</span></div></div>
      {redacted ? <p className="console-chart-hidden">Chart values are hidden.</p>
        : <Area series={series} labels={monthly.map(point => point.valuation_date.slice(0, 7))}
          height={220} ariaLabel="Investment value compared with cumulative contributions" />}
    </div>}
    <p>{activityPage.data?.count ?? 0} activities</p>
    <QueueNavigation label="Investment activity pages" queue={activityPage} />
    <InvestmentTaxAwareness accountId={accountId} redacted={redacted} />
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-[12.5px]">
        <thead className="text-muted"><tr><th className="pb-2">Trade date</th><th>Activity</th><th>Units</th><th>Unit price</th><th>Value</th><th>Brokerage</th><th>Cash movement</th></tr></thead>
        <tbody>{activities.map((activity) => { const cash = cashMovement(activity); return <tr key={activity.id} className="border-t border-[var(--hair-soft)]">
          <td className="py-3">{activity.trade_date}</td><td className="capitalize">{activity.activity_type.replaceAll('_', ' ')}</td>
          <td className="font-mono">{shown(String(activity.quantity_delta))}</td><td className="font-mono">{activity.unit_price ? shown(`$${activity.unit_price}`) : '—'}</td>
          <td className="font-mono">{shown(fmtCents(activity.value_cents))}</td><td className="font-mono">{shown(fmtCents(activity.brokerage_cents))}</td>
          <td>{cash ? <span className="text-[11.5px] text-muted">{cash.direction} {cash.name} · <span className="capitalize">{cash.state}</span></span> : '—'}</td>
        </tr> })}</tbody>
      </table>
    </div>
  </Tile>
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div><p className="micro text-muted">{label}</p><p className="mt-1 text-[15px] font-semibold tabular-nums">{value}</p></div>
}
