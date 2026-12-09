import { fmtCents } from '../data'
import { statusLabels, useInvestmentTaxRecords, yearLabel, type AmmaStatus } from '../hooks/useInvestmentTaxRecords'
import { InlineActivity } from './OperationStatus'

export default function InvestmentTaxAwareness({ accountId, redacted = false }: { accountId: string; redacted?: boolean }) {
  const shown = (cents: number) => redacted ? 'Hidden' : fmtCents(cents)
  const { summaries, statusOf, loading, savingYear, error, updateStatus, downloadSummary } = useInvestmentTaxRecords(accountId)

  return <section className="mt-5 rounded-[10px] border border-[var(--hair-soft)] p-3" aria-labelledby="investment-tax-heading">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 id="investment-tax-heading" className="text-[13px] font-semibold">Tax-time records</h3>
        <p className="mt-1 max-w-3xl text-[11.5px] leading-relaxed text-muted">These totals organise your records; they are not a tax return or CGT calculation. Managed-fund tax components and cost-base adjustments can differ from cash or reinvested distributions, so use the final AMMA statement and professional advice where appropriate.</p>
      </div>
      <button type="button" onClick={downloadSummary} disabled={loading || summaries.length === 0} className="micro rounded-lg border border-[var(--hair)] px-3 py-1.5 text-ink transition hover:bg-black/[0.04] disabled:opacity-50">Download summary</button>
    </div>
    {error && <p role="alert" className="mt-3 text-[12px] text-neg">{error}</p>}
    {loading ? <div className="flex min-h-14 items-center gap-2 py-4 text-[12px] text-muted" role="status"><InlineActivity label="Loading financial-year records" size="compact" />Loading financial-year records…</div> : summaries.length === 0 ? <p className="py-4 text-[12px] text-muted">No activity is available to summarise.</p> : <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-[12px]">
        <thead className="text-muted"><tr><th className="pb-2">Financial year</th><th>Purchases</th><th>Distributions</th><th>Disposals</th><th>Fees + brokerage</th><th>AMMA statement</th></tr></thead>
        <tbody>{summaries.map((summary) => {
          const status = statusOf(summary.financial_year)
          return <tr key={summary.financial_year} className="border-t border-[var(--hair-soft)]">
            <td className="py-3 font-semibold">{yearLabel(summary.financial_year)}</td>
            <td className="font-mono">{shown(summary.purchases_cents)}</td>
            <td className="font-mono">{shown(summary.reinvested_distributions_cents + summary.cash_distributions_cents)}</td>
            <td><span className={summary.disposal_count > 0 ? 'text-warn' : 'text-muted'}>{summary.disposal_count > 0 ? `${summary.disposal_count} to review` : 'None recorded'}</span></td>
            <td className="font-mono">{shown(summary.fees_cents + summary.brokerage_cents)}</td>
            <td><label className="sr-only" htmlFor={`amma-${summary.financial_year}`}>AMMA statement status for {yearLabel(summary.financial_year)}</label><select id={`amma-${summary.financial_year}`} value={status} disabled={savingYear === summary.financial_year} onChange={(event) => void updateStatus(summary.financial_year, event.target.value as AmmaStatus)} className="rounded-lg border border-[var(--hair)] bg-transparent px-2 py-1.5 text-[12px] disabled:opacity-50">{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></td>
          </tr>
        })}</tbody>
      </table>
    </div>}
  </section>
}
