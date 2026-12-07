import type { CSSProperties } from 'react'
import ReportStatus from '../../components/ReportStatus'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { categoryDisplayName } from '../../data'
import type { cashFlow } from '../../lib/reports'
import { spendingComparison, type CategoryComparison, type DateRange, type SpendingComparison } from '../../lib/overview'
import { useView } from '../../router'

type Flow = Awaited<ReturnType<typeof cashFlow>>
type Report = { data: Flow | null; pending: boolean; error: boolean; retry: () => void }
type Windows = { days: number; current: DateRange; prior: DateRange }

const shownCategories = 6
const money = (cents: number) => consoleMoney(cents, false, true)
const monthName = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleString('en-AU', { month: 'long' })
const dayMonth = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleString('en-AU', { day: 'numeric', month: 'long' })
/** More spending is worse. The amount keeps its own sign; only the tone says which way is good. */
const tone = (delta: number) => delta > 0 ? 'worse' : delta < 0 ? 'better' : undefined

/** This month so far against the same days last month. */
export function OverviewSpending({ current, prior, windows, budgetUsed, redacted }: {
  current: Report; prior: Report; windows: Windows; budgetUsed: number | undefined; redacted: boolean
}) {
  const { go } = useView()
  const { from, to } = windows.current
  const comparison = current.data && prior.data ? spendingComparison(current.data, prior.data, windows.days) : null
  const spending = !!comparison?.categories.some(category => category.current > 0)
  const explore = (category?: string) => go('expenses', { state: { source: 'dashboard-insight', ...(category ? { category } : {}), from, to } })
  const review = () => go('ledger', { state: { source: 'dashboard-insight', review: 'needs-review' } })
  return <ConsoleModule title="Spending insights" kind="flat" order={2}
    tools={spending && !redacted && <button type="button" className="console-overview-link" onClick={() => explore()}>View all spending →</button>}>
    <p className="console-overview-sub">{monthName(from)} so far, against 1 to {dayMonth(windows.prior.to)}</p>
    <ReportStatus report={current} label="Spending insights" />
    <ReportStatus report={prior} label="Last month’s spending" />
    {comparison && (redacted ? <p className="console-overview-note">Spending insight amounts are hidden.</p> : !spending
      ? <div className="console-overview-empty" data-console-empty-state>
        <p>Spending insights appear once this month has settled outflows.</p>
        <button type="button" className="console-overview-link" onClick={review}>Review transactions</button>
      </div>
      : <Insights comparison={comparison} windows={windows} budgetUsed={budgetUsed} explore={explore} review={review} />)}
  </ConsoleModule>
}

function Insights({ comparison, windows, budgetUsed, explore, review }: {
  comparison: SpendingComparison; windows: Windows; budgetUsed: number | undefined
  explore: (category?: string) => void; review: () => void
}) {
  const { spent, priorSpent, changePct, biggestDrop, biggestRise, categories, reviewCount } = comparison
  const priorMonth = monthName(windows.prior.from)
  const rows = categories.filter(category => category.current > 0)
  const shown = rows.slice(0, shownCategories)
  const rest = rows.slice(shownCategories)
  const scale = Math.max(...shown.map(row => Math.max(row.current, row.prior)))
  const against = (row: CategoryComparison) => `${money(row.current)} this month against ${money(row.prior)}`
  return <>
    <div className="console-insight-cards">
      <InsightCard kind="Trend" hue={changePct === null ? 255 : changePct > 0 ? 25 : changePct < 0 ? 152 : 255}
        headline={changePct === null ? 'Nothing to compare yet' : changePct === 0 ? 'Spending is level'
          : `Spending is ${changePct < 0 ? 'down' : 'up'} ${Math.abs(changePct)}%`}
        detail={changePct === null ? `No settled spending in the same days of ${priorMonth}`
          : `${money(spent)} so far against ${money(priorSpent)} by ${dayMonth(windows.prior.to)}`}
        onClick={() => explore()} />
      <InsightCard kind="Biggest drop" hue={200}
        headline={biggestDrop ? `${categoryDisplayName(biggestDrop.category)} fell ${money(-biggestDrop.delta)}`
          : changePct === null ? 'Nothing to compare yet' : 'No category fell'}
        detail={biggestDrop ? against(biggestDrop) : `Every category is at or above ${priorMonth}`}
        onClick={() => explore(biggestDrop?.category)} />
      <InsightCard kind="Biggest rise" hue={25}
        headline={biggestRise ? `${categoryDisplayName(biggestRise.category)} is up ${money(biggestRise.delta)}`
          : changePct === null ? 'Nothing to compare yet' : 'No category rose'}
        detail={biggestRise ? against(biggestRise) : `Every category is at or below ${priorMonth}`}
        onClick={() => explore(biggestRise?.category)} />
    </div>
    <div className="console-spending-split">
      <div className="console-spending-summary">
        <div>
          <p className="console-overview-label">Spent in {monthName(windows.current.from)}</p>
          <p className="console-spending-figure tabular-nums">{money(spent)}</p>
          <p className="console-spending-change" data-tone={changePct ? tone(changePct) : undefined}>
            {changePct === null ? `Nothing spent in the same days of ${priorMonth}`
              : changePct === 0 ? `Level with the same days in ${priorMonth} (${money(priorSpent)})`
              : `${changePct > 0 ? '+' : '−'}${Math.abs(changePct)}% against the same days in ${priorMonth} (${money(priorSpent)})`}
          </p>
        </div>
        <dl className="console-spending-facts">
          <div><dt>Daily average</dt><dd className="tabular-nums">{money(comparison.dailyAverage)}</dd></div>
          {budgetUsed !== undefined && <div><dt>Everyday budget used</dt><dd className="tabular-nums">{budgetUsed}%</dd></div>}
        </dl>
        {budgetUsed !== undefined && <span aria-hidden="true" className="console-overview-meter">
          <i style={{ inlineSize: `${Math.min(100, budgetUsed)}%` }} /></span>}
        {reviewCount > 0 && <button type="button" className="console-overview-link" onClick={review}>
          {reviewCount} {reviewCount === 1 ? 'transaction needs' : 'transactions need'} review →</button>}
      </div>
      <div className="console-spending-categories">
        <p className="console-spending-legend" aria-hidden="true"><span data-key="current">This month</span><span data-key="prior">Same days last month</span></p>
        <ul aria-label="Categories this month">
          {shown.map((row, i) => <li key={row.category} style={{ '--row': i } as CSSProperties}>
            <span className="console-spending-name" data-console-record-label>{categoryDisplayName(row.category)}</span>
            <span aria-hidden="true" className="console-spending-track">
              <i style={{ inlineSize: `${row.current / scale * 100}%` }} />
              {row.prior > 0 && <u style={{ insetInlineStart: `${row.prior / scale * 100}%` }} />}
            </span>
            <span className="tabular-nums">{money(row.current)}</span>
            <span className="console-spending-delta tabular-nums" data-tone={tone(row.delta)}>
              {row.delta ? consoleMoney(row.delta, true, true) : 'Same'}
            </span>
            <span className="sr-only">, {money(row.prior)} in the same days last month</span>
          </li>)}
        </ul>
        {rest.length > 0 && <p className="console-overview-sub">
          +{rest.length} more {rest.length === 1 ? 'category' : 'categories'} · {money(rest.reduce((sum, row) => sum + row.current, 0))}
        </p>}
      </div>
    </div>
  </>
}

function InsightCard({ kind, headline, detail, hue, onClick }: {
  kind: string; headline: string; detail: string; hue: number; onClick: () => void
}) {
  return <button type="button" className="console-insight-card" style={{ '--insight-hue': hue } as CSSProperties} onClick={onClick}>
    <span>{kind}</span>
    <strong>{headline}</strong>
    <span>{detail}</span>
  </button>
}
