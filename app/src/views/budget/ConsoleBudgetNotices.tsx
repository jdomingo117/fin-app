import { OperationProgress } from '../../components/OperationStatus'
import { ConsoleButton, ConsoleDialogButton } from '../../components/console/ConsoleControls'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleRow, ConsoleWarning } from '../../components/console/ConsoleParts'
import { WorkflowSkeleton } from '../../components/console/WorkflowHub'
import type { BudgetWorkspace } from './useBudgetWorkspace'

export function ConsoleBudgetNotices({ workspace, unavailable }: {
  workspace: BudgetWorkspace
  unavailable: string | false
}) {
  const { budget, tenantId, refreshMembership, role } = workspace
  const { snapshot, loading, busy, error, notice, pending, errorKind, preparation, impactPreparation, refreshRateLimit } = budget
  const editorSaveFailed = !!budget.editing && errorKind === 'save' && !pending
  const refreshing = loading && !preparation
  const retrySeconds = Math.ceil(refreshRateLimit?.retryAfter ?? 0)
  const retryWhen = retrySeconds
    ? `Try again in about ${retrySeconds} second${retrySeconds === 1 ? '' : 's'}.`
    : 'Wait a moment, then refresh.'
  return <>
    {!tenantId && <ConsoleModule title="Your workspace isn’t available yet">
      <ConsoleWarning>We haven’t loaded a workspace membership, so no Budget information has been read or changed.</ConsoleWarning>
      <ConsoleButton onClick={() => void refreshMembership()}>Retry workspace connection</ConsoleButton>
    </ConsoleModule>}
    {loading && refreshRateLimit
      ? <p role="status" className="console-plan-note">Budget refresh is temporarily limited. Budget will retry automatically.</p>
      : refreshing && (snapshot
      ? <p role="status" className="console-plan-note">Loading your saved budget. Reading your saved plan and account scope.</p>
      : <WorkflowSkeleton label="Loading your saved budget" />)}
    {preparation && <ConsoleModule title="Preparing budget history">
      <div aria-busy={loading}>
        <p role="status" className="console-plan-note">{preparation.completed} of {preparation.total} saved budgets checked. We’ll show updated balances when the full history is ready. Your plan and transactions are unchanged.</p>
        <OperationProgress label="Saved budgets checked" progress={{ kind: 'determinate', current: preparation.completed, total: preparation.total }} />
        {!loading && <ConsoleButton onClick={() => void budget.refresh()}>Continue loading history</ConsoleButton>}
        {snapshot && <ConsoleWarning>Previously loaded figures below may be out of date. Changes are paused until this check finishes.</ConsoleWarning>}
      </div>
    </ConsoleModule>}
    {unavailable ? <div role="alert" className="console-budget-actions">
      <ConsoleWarning>{refreshRateLimit ? `Budget refresh is temporarily limited. ${retryWhen}` : unavailable}{snapshot && ' Previously loaded figures may be out of date.'}</ConsoleWarning>
      <ConsoleDialogButton className="console-budget-retry" disabled={loading || busy} onClick={() => void budget.refresh()}>Refresh</ConsoleDialogButton>
    </div> : error && !editorSaveFailed && <ConsoleWarning role="alert">
      {errorKind === 'save' && 'Budget changes could not be saved. '}{error}
    </ConsoleWarning>}
    {impactPreparation && <ConsoleModule title="Checking the budget effects">
      <div aria-busy="true">
        <p className="console-plan-note" role="status">We’re checking the complete budget before and after your choices. No budget change has been saved.</p>
        <OperationProgress label="Complete checks saved" progress={{ kind: 'determinate', current: impactPreparation.completed, total: impactPreparation.total }} />
        <p className="console-plan-note">If interrupted, reopen your choices and review the effects again. Completed checks will resume while your budget and activity are unchanged.</p>
      </div>
    </ConsoleModule>}
    {notice && !editorSaveFailed && <div role="status" className="console-budget-save-result" tabIndex={-1}>
      <ul className="console-rows"><ConsoleRow name={busy ? 'Saving your budget' : 'Budget update'} meta={notice} /></ul>
    </div>}
    {pending && <ConsoleModule title="Let’s check that save first">
      <ConsoleWarning>The connection ended before we could confirm the result. Your original request is kept in this tab, including after a reload. We’ll check the saved result, then retry that same request only if needed.</ConsoleWarning>
      <ConsoleButton disabled={busy} onClick={() => void budget.recover()}>Check saved result</ConsoleButton>
    </ConsoleModule>}
    {snapshot && !snapshot.write_enabled && <ConsoleWarning>Budget changes are currently paused. Saved information and result checks are still available.</ConsoleWarning>}
    {role && role !== 'owner' && <ConsoleWarning>You can view this budget. Only its owner can change the plan or view setup drafts.</ConsoleWarning>}
  </>
}
