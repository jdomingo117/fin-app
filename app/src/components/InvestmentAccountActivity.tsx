import { useView } from '../router'
import { dayLabel, monthLabel, monthAxisLabels } from '../lib/period'
import { useQueuePage } from '../lib/queuePage'
import { useReport } from '../hooks/useReport'
import { QueueNavigation } from './QueueNavigation'
import ReportStatus from './ReportStatus'
import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { fmtCents, glowColor } from '../data'
import Tile from './Tile'
import { useData } from '../contexts/DataContext'
import Area from './charts/Area'
import { ConsoleChartValues, ConsoleModule, consoleMoney } from './console/ConsoleHub'
import InvestmentTaxAwareness from './InvestmentTaxAwareness'
import { InlineActivity } from './OperationStatus'
import type { useInvestmentOverview } from '../hooks/useInvestmentOverview'

interface Activity {
  id: string
  trade_date: string
  activity_type: string
  quantity_delta: string
  unit_price: string | null
  value_cents: number
  brokerage_cents: number
  source_label: string
}

interface CashLink {
  state: 'auto' | 'suggested' | 'confirmed'
  activity_id: string
  transaction: { account_id: string; date: string; amount: number } | null
}

export default function InvestmentAccountActivity({ accountId, overview, redacted = false }: {
  accountId: string; overview: ReturnType<typeof useInvestmentOverview>; redacted?: boolean
}) {
  // With balances hidden, every amount, unit count, price and chart line is hidden too.
  const shown = (value: string) => redacted ? 'Hidden' : value
  const { theme } = useView()
  const { accounts, refreshData } = useData()
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  const activityPage = useQueuePage<Activity>('investment_activities','trade_date',{ account_id:accountId },refreshKey)
  const activities = activityPage.data?.rows ?? []
  const ids = activities.map(a => a.id)
  const funding = useReport(['activity funding',accountId,ids,refreshKey],async tenant => {
    if (!ids.length) return []
    const { data,error } = await supabase.from('investment_cash_links')
      .select('state,activity_id,transaction:transactions!investment_cash_links_transaction_id_fkey(account_id,date,amount)')
      .eq('tenant_id',tenant).in('activity_id',ids).in('state',['confirmed','auto','suggested'])
    if (error) throw error
    return data as unknown as CashLink[]
  })
  const summary = overview.data?.summary
  const monthly = overview.data?.monthly ?? []
  const cashLinks = funding.data ?? []
  const loading = overview.pending || activityPage.pending || funding.pending

  const refreshPrice = async () => {
    setRefreshing(true); setError('')
    try {
      const { error: fnError } = await supabase.functions.invoke('sync-investment-prices', {
        body: { account_id: accountId, trigger: 'manual' },
      })
      if (fnError) throw fnError
      await refreshData()
      setRefreshKey((value) => value + 1)
    } catch {
      setError('The latest verified Vanguard price could not be refreshed. Your last good valuation is unchanged.')
    } finally {
      setRefreshing(false)
    }
  }

  const failed = [overview,activityPage,funding].find(report => report.error)
  if (failed) return <ReportStatus label="Investment activity" report={failed} />
  if (loading) return <Tile title="Investment holding"><div className="flex min-h-20 items-center gap-2 py-5 text-[13px] text-muted" role="status"><InlineActivity label="Loading investment activity" size="compact" />Loading investment activity…</div></Tile>
  if (error) return <Tile title="Investment holding"><p role="alert" className="py-5 text-[13px] text-neg">{error}</p></Tile>
  if (!summary) return <Tile title="Investment holding"><div data-console-empty-state className="py-6 text-center"><p className="text-[13px] text-muted">No investment activity has been imported yet.</p><p className="mt-1 text-[12px] text-muted">Open Ingestion and upload a supported investment transaction export.</p></div></Tile>

  const totalReturn = (summary.value_cents ?? 0) + Number(summary.cash_distributions_cents ?? 0) - Number(summary.net_external_contributions_cents)
  const returnPct = Number(summary.net_external_contributions_cents) === 0 ? 0 : totalReturn / Number(summary.net_external_contributions_cents) * 100
  const cashLinkByActivity = new Map(cashLinks.map((link) => [link.activity_id, link]))
  const accountName = (id?: string) => accounts.find((account) => account.id === id)?.name ?? 'Bank account'

  const consoleStyle = theme === 'console'
  const series = [
    { data: monthly.map(point => Number(point.value_cents)), color: consoleStyle ? 'var(--console-chart-ink)' : glowColor.green, label: 'Value' },
    { data: monthly.map(point => Number(point.cumulative_contributions_cents)), color: consoleStyle ? 'var(--console-chart-net)' : glowColor.blue, fill: false, label: 'Contributions' },
  ]
  const description = `${summary.identifier} · ${summary.reconciliation_status}`
  const summaryContent = <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--hair)] bg-black/[0.02] px-3 py-2">
      <p className="text-[12.5px] text-muted">Daily managed-fund NAV is refreshed from Vanguard and retains its real publication date. {summary.price_date && (Date.now() - new Date(`${summary.price_date}T00:00:00Z`).getTime() > 4 * 86400_000) ? <strong className="text-warn">Price may be stale.</strong> : null}</p>
      <button type="button" onClick={refreshPrice} disabled={refreshing} className="micro inline-flex items-center gap-2 rounded-lg border border-[var(--hair)] px-3 py-1.5 text-ink transition hover:bg-black/[0.04] disabled:opacity-50">{refreshing && <InlineActivity label="Refreshing price" size="compact" />}{refreshing ? 'Refreshing price…' : 'Refresh price'}</button>
    </div>
    <div className="grid grid-cols-2 gap-3 border-b border-[var(--hair-soft)] pb-5 sm:grid-cols-3 xl:grid-cols-6">
      <Metric label="Current value" value={summary.value_cents === null ? 'Awaiting price' : shown(fmtCents(summary.value_cents))} />
      <Metric label="Units held" value={shown(summary.calculated_units)} />
      <Metric label="Net contributions" value={shown(fmtCents(summary.net_external_contributions_cents))} />
      <Metric label="Reinvested distributions" value={shown(fmtCents(summary.reinvested_distributions_cents))} />
      <Metric label="Investment return"
        sign={consoleStyle && totalReturn && !redacted ? (totalReturn > 0 ? 'positive' : 'negative') : undefined}
        value={shown(`${consoleStyle ? consoleMoney(totalReturn, true) : `${totalReturn >= 0 ? '+' : '-'}${fmtCents(Math.abs(totalReturn))}`} · ${returnPct.toFixed(1)}%`)} />
      <Metric label={summary.price_date ? `NAV · ${consoleStyle ? dayLabel(summary.price_date) : summary.price_date}` : 'NAV'} value={summary.nav_price ? shown(`$${summary.nav_price}`) : 'Not priced'} />
    </div>
  </>
  const chart = monthly.length > 0 && <div className={consoleStyle ? undefined : 'mt-5 rounded-[10px] border border-[var(--hair-soft)] p-3'}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div><p className="text-[13px] font-semibold">Value vs contributions</p><p className="text-[11.5px] text-muted">Market movement is separated from money you added.</p></div><div className="flex gap-3 text-[11px] text-muted"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-accent" />Value</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-muted" />Contributions</span></div></div>
      {redacted ? <p className="console-chart-hidden">Chart values are hidden.</p> : <>
        <Area consoleStyle={consoleStyle} series={series}
          labels={consoleStyle ? monthAxisLabels(monthly.map(point => point.valuation_date)) : monthly.map(point => point.valuation_date.slice(0, 7))}
          height={220} ariaLabel="Investment value compared with cumulative contributions" />
        {consoleStyle && <ConsoleChartValues labels={monthly.map(point => monthLabel(point.valuation_date))} series={series} />}
      </>}
    </div>
  const activityContent = <>
    <p>{activityPage.data?.count ?? 0} activities</p>
    <QueueNavigation label="Investment activity pages" queue={activityPage} />
    <InvestmentTaxAwareness accountId={accountId} redacted={redacted} />
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-[12.5px]">
        <thead className="text-muted"><tr><th className="pb-2">Trade date</th><th>Activity</th><th>Units</th><th>Unit price</th><th>Value</th><th>Brokerage</th><th>Cash movement</th></tr></thead>
        <tbody>{activities.map((activity) => { const cashLink = cashLinkByActivity.get(activity.id); return <tr key={activity.id} className="border-t border-[var(--hair-soft)]">
          <td className="py-3">{consoleStyle ? dayLabel(activity.trade_date) : activity.trade_date}</td><td className="capitalize">{activity.activity_type.replaceAll('_', ' ')}</td>
          <td className="font-mono">{shown(String(activity.quantity_delta))}</td><td className="font-mono">{activity.unit_price ? shown(`$${activity.unit_price}`) : '—'}</td>
          <td className="font-mono">{shown(fmtCents(activity.value_cents))}</td><td className="font-mono">{shown(fmtCents(activity.brokerage_cents))}</td>
          <td>{cashLink ? <span className="text-[11.5px] text-muted">{activity.activity_type === 'redemption' ? 'To' : 'From'} {accountName(cashLink.transaction?.account_id)} · <span className="capitalize">{cashLink.state}</span></span> : '—'}</td>
        </tr> })}</tbody>
      </table>
    </div>
  </>
  return consoleStyle ? <>
    <ConsoleModule title={summary.instrument_name} tools={<span>{description}</span>}>{summaryContent}</ConsoleModule>
    {chart && <ConsoleModule title="Value and contributions" order={1}>{chart}</ConsoleModule>}
    <ConsoleModule title="Investment activity" order={2}>{activityContent}</ConsoleModule>
  </> : <Tile title={summary.instrument_name} tag={description}>{summaryContent}{chart}{activityContent}</Tile>
}

function Metric({ label, value, sign }: { label: string; value: string; sign?: 'positive' | 'negative' }) {
  return <div><p className="micro text-muted">{label}</p><p data-sign={sign} className="mt-1 text-[15px] font-semibold tabular-nums">{value}</p></div>
}
