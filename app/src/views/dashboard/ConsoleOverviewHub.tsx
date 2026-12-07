import ReportStatus from '../../components/ReportStatus'
import ConsoleHub from '../../components/console/ConsoleHub'
import { dashboardWindow, useCachedDashboardReports, useDashboardCashFlow } from '../../components/console/DashboardReports'
import type { ConsoleOutlet } from '../../components/console/ConsoleViewport'
import { FocusRow } from '../../components/console/FocusRow'
import { useBudget } from '../../contexts/BudgetContext'
import { useData } from '../../contexts/DataContext'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { budgetPresentation } from '../../lib/budgetPresentation'
import { everydayBudgetUsed } from '../../lib/consoleHome'
import { monthToDateWindows, overviewStats } from '../../lib/overview'
import { useDashboardTransaction } from './DashboardActivity'
import { OverviewAllocation } from './OverviewAllocation'
import { OverviewActivity, OverviewHoldings } from './OverviewLists'
import { OverviewNetWorth } from './OverviewNetWorth'
import { OverviewSpending } from './OverviewSpending'
import './console-overview.css'

export default function ConsoleOverviewHub({ route }: { route: ConsoleOutlet }) {
  const { accounts } = useData()
  const redacted = useRedactBalances()
  const editor = useDashboardTransaction(redacted)
  const { today } = dashboardWindow()
  const windows = monthToDateWindows(today)
  const { summary, activity, history } = useCachedDashboardReports()
  // The report's own prior window is the previous equal span, so last month's same days need their own read.
  const current = useDashboardCashFlow(windows.current.from, windows.current.to)
  const prior = useDashboardCashFlow(windows.prior.from, windows.prior.to)
  const { snapshot, readState, pending } = useBudget()
  const budgetUsed = snapshot?.plan ? everydayBudgetUsed(budgetPresentation(snapshot, readState, { pendingWrite: !!pending })) : undefined
  const stats = overviewStats(summary.data, history.data, today)
  const entry = route.entry?.id === 'dashboard' ? route.entry : undefined
  const month = new Date(`${today}T00:00:00`).toLocaleString('en-AU', { month: 'long' })
  return <ConsoleHub id="dashboard" title="Overview" entry={entry} onBack={route.back} redacted={redacted}
    stats={{ eyebrow: `Money · ${month}`, tiles: [
      { label: 'Net worth', cents: stats.netWorth ?? entry?.headline?.cents },
      { label: stats.change.basis === 'month' ? 'This month' : 'Last 30 days', cents: stats.change.cents, signed: true },
      { label: 'Cash on hand', cents: stats.cash },
      { label: 'Liabilities', cents: stats.liabilities, signed: true },
    ] }}>
    <ReportStatus report={summary} label="Portfolio" />
    <div className="console-overview">
      <FocusRow label="Primary modules" className="console-overview-primary">
        <OverviewNetWorth history={history} redacted={redacted} />
        <OverviewAllocation accounts={accounts} liabilities={stats.liabilities} netWorth={stats.netWorth} redacted={redacted} />
      </FocusRow>
      <FocusRow label="Spending" className="console-overview-spending">
        <OverviewSpending current={current} prior={prior} windows={windows} budgetUsed={budgetUsed} redacted={redacted} />
      </FocusRow>
      <FocusRow label="Secondary modules" className="console-overview-secondary">
        <OverviewActivity report={activity} onEdit={editor.edit} redacted={redacted} />
        <OverviewHoldings accounts={accounts} redacted={redacted} />
      </FocusRow>
    </div>
    {editor.drawer}
  </ConsoleHub>
}
