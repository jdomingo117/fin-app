import { ConsoleButton, ConsoleSelect } from '../../components/console/ConsoleControls'
import { ConsolePills } from '../../components/console/ConsolePills'
import { budgetViews, savedPeriodName, useBudgetPeriodNav, type BudgetView } from '../../components/budget/BudgetPageHeader'
import type { BudgetPresentation } from '../../lib/budgetPresentation'

/** Overview, My plan and Look back, in the hub's dock. */
export function BudgetViewPills({ view, onView }: { view: BudgetView; onView: (view: BudgetView) => void }) {
  const { b, s } = useBudgetPeriodNav()
  if (!s?.plan) return null
  return <ConsolePills label="Budget views" options={budgetViews} value={view} onChange={onView} disabled={!!b.editing} />
}

/** The saved period, the way to the ones either side and back to the current one, settings and refresh. */
export function BudgetPeriodControls({ presentation: p, onSettings }: { presentation: BudgetPresentation; onSettings: () => void }) {
  const { b, s, l, locked, go } = useBudgetPeriodNav()
  return <div className="console-filters console-budget-period" role="toolbar" aria-label="Budget period">
    {p.period && l && <fieldset disabled={locked} aria-label="Budget period navigation">
      <ConsoleSelect ariaLabel="Saved budget period" value={p.period.id} onChange={go}>
        {l.periods.map(period => <option key={period.id} value={period.id}>{savedPeriodName(period)}</option>)}
      </ConsoleSelect>
      <ConsoleButton aria-label="Previous saved budget" disabled={!l.previous_id} onClick={() => go(l.previous_id)}><span aria-hidden="true">←</span></ConsoleButton>
      <ConsoleButton aria-label="Next saved budget" disabled={!l.next_id} onClick={() => go(l.next_id)}><span aria-hidden="true">→</span></ConsoleButton>
      <ConsoleButton aria-label="Return to current budget" onClick={() => go(null)}>Current</ConsoleButton>
    </fieldset>}
    <span className="console-budget-period-actions">
      {s?.plan && <ConsoleButton disabled={!!b.editing} onClick={event => { event.currentTarget.focus({ preventScroll: true }); onSettings() }}>Accounts & settings</ConsoleButton>}
      <ConsoleButton aria-label="Refresh saved data" disabled={b.loading || b.busy} onClick={() => void b.refresh()}>Refresh</ConsoleButton>
    </span>
  </div>
}
