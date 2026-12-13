import { Link } from 'react-router-dom'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleButton, consoleButtonClass } from '../../components/console/ConsoleControls'
import { ConsoleEmpty, ConsoleRow, ConsoleWarning } from '../../components/console/ConsoleParts'
import { alertLook } from '../../components/console/IconChip'
import { AttentionReviewForm } from '../../components/BudgetAttention'
import { useBudgetAttention, type AttentionTargets } from '../../components/budget/useBudgetAttention'
import { useConsoleDayLabel } from '../../hooks/useConsoleDayLabel'
import { attentionMessage, type AttentionIssue } from '../../lib/budgetAttention'
import { forecastReadProblem } from '../../lib/budgetForecast'
import type { BudgetPresentation } from '../../lib/budgetPresentation'
import type { BehindAccount } from '../../lib/budgetFreshness'

const consoleTargets: AttentionTargets = { everyday: '[aria-label="Categories"]', tools: '[aria-label="Categories"]', fallback: '.console-module' }
const quietLook = { ...alertLook, muted: true }

function gapLabel(i: AttentionIssue) {
  return i.kind === 'pending_overage' ? 'Pending charges over allowance' : i.kind === 'bill_unmatched' ? 'Still to match'
    : i.kind === 'projected_overspend' || i.kind === 'fixed_projected_overspend' ? 'Projected overage' : 'Plan shortfall'
}

function reopenText(i: AttentionIssue) {
  return i.reopen_reason === 'expired' ? 'Time to check again.' : i.reopen_reason === 'gap_worsened' ? 'This shortfall has grown enough to need another look.'
    : i.reopen_reason === 'due_date_changed' ? 'The date changed, so this needs another look.' : 'The relevant evidence changed, so this needs another look.'
}

/**
 * Everything on the Budget that needs a look, as Console rows: missing account
 * activity, a funding gap, pay with no job yet and each budget check. The checks
 * keep their actions, reminders, review form and undo.
 */
export default function BudgetNeedsAttention({ presentation: p, behind, redacted, onUnplanned }: {
  presentation: BudgetPresentation; behind: BehindAccount[]; redacted: boolean; onUnplanned: () => void
}) {
  const formatDay = useConsoleDayLabel()
  const m = useBudgetAttention<HTMLDivElement>(consoleTargets)
  const unallocated = p.income.unallocated
  const gap = unallocated.availability === 'known' && unallocated.cents < 0
  const unplanned = p.phase !== 'past' && unallocated.availability === 'known' && unallocated.cents > 0
  if (!m && !behind.length && !gap && !unplanned) return null
  const hasImports = behind.some(account => account.source === 'import'), hasSyncs = behind.some(account => account.source === 'sync')
  const amount = (cents: number) => ({ cents, signed: false, colour: 'neutral' as const, redacted, hiddenLabel: 'Hidden' })

  return <div ref={m?.root}><ConsoleModule title="Needs attention">
    {m && <p className="console-plan-note">{m.a.active_count} to check{m.a.total - m.active.length > 0 ? ` · ${m.a.total - m.active.length} done or snoozed` : ''}.</p>}
    {m?.s.details?.controls?.paused && <p className="console-plan-note">Your budget is paused, but real bills and recorded spending can still need attention.</p>}
    <ul className="console-rows console-budget-attention-rows" aria-label="Things to check">
      {behind.length > 0 && <ConsoleRow lead={{ look: alertLook }} name="Recent spending may be missing"
        meta={`Your remaining budget may be overstated. ${behind.map(account => `${account.name} · ${account.last_date
          ? `${account.source === 'import' ? 'last transaction' : 'last sync'} ${formatDay(account.last_date)}` : 'no successful sync yet'}`).join('; ')}.`}
        detail={<span className="console-budget-row-actions">
          {hasImports && <Link className={consoleButtonClass()} to="/ingestion">Import statements</Link>}
          {hasSyncs && <Link className={consoleButtonClass()} to="/accounts">Check bank sync</Link>}
        </span>} />}
      {gap && <ConsoleRow lead={{ look: alertLook }}
        name={unallocated.freshness === 'stale' ? 'Previously loaded funding gap' : p.phase === 'future' ? 'Future plan funding gap' : 'Plan funding gap'}
        meta="Your allocations exceed expected resources by this amount." amount={amount(-unallocated.cents)} />}
      {unplanned && <ConsoleRow lead={{ look: alertLook }} name="Some of your pay isn’t planned yet" meta="Give it a job below"
        amount={amount(unallocated.cents)} button={{ onClick: onUnplanned, 'data-budget-unplanned': true }} />}
      {m?.shown.map(i => <ConsoleRow key={i.key} lead={{ look: i.state === 'active' ? alertLook : quietLook }} name={i.label}
        meta={[i.state === 'active' ? 'Needs a look' : i.state === 'snoozed' ? `Snoozed until ${formatDay(i.until)}` : 'Reviewed',
          i.due_date && `${i.kind === 'bill_unmatched' ? 'Payment date' : 'Target date'} ${formatDay(i.due_date)}`,
          i.gap_cents !== null && gapLabel(i)].filter(Boolean).join(' · ')}
        amount={i.gap_cents === null ? undefined : amount(i.kind === 'pending_overage' ? i.gap_cents : -i.gap_cents)}
        detail={<>
          <small>{i.kind === 'projected_overspend' ? 'Recorded spending and your recent spending history suggest this could go over plan by the end of the period.' : attentionMessage(i)}</small>
          {i.reopened && <ConsoleWarning>{reopenText(i)}</ConsoleWarning>}
          <span className="console-budget-row-actions">
            {i.kind === 'pending_overage' ? <Link className={consoleButtonClass()} to="/ledger">Review pending charges</Link>
              : i.line_id || i.kind === 'overspend' || i.kind === 'projected_overspend'
                ? <ConsoleButton onClick={() => m.inspect(i)}>{(i.kind === 'overspend' || i.kind === 'projected_overspend') && !i.key.startsWith('category:') ? 'Review everyday spending' : `Review ${i.label}`}</ConsoleButton>
              : ['changed_matches', 'unassigned_credits', 'uncategorized'].includes(i.kind) ? <Link className={consoleButtonClass()} to="/ledger">Review in Ledger</Link>
              : i.kind === 'check_data' ? <Link className={consoleButtonClass()} to="/accounts">Check accounts and imports</Link>
              : <ConsoleButton disabled={!m.editable || !m.s.details?.lifecycle?.is_latest} onClick={m.adjustPlan}>Adjust plan</ConsoleButton>}
            {m.a.editable && i.state === 'active' && m.canSnooze && <ConsoleButton variant="link" disabled={!m.editable || !!m.selected} onClick={() => void m.snooze(i)}>
              Remind me on {new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(m.quickDate + 'T00:00:00Z'))}</ConsoleButton>}
            {i.kind === 'pending_overage' && <ConsoleButton variant="link" onClick={() => m.inspect(i)}>Inspect allowance</ConsoleButton>}
            {i.state !== 'active' && <ConsoleButton variant="link" disabled={!m.editable} onClick={() => m.showAgain(i)}>Show this again now</ConsoleButton>}
            <ConsoleButton variant="link" data-issue={i.key} disabled={!m.editable} onClick={() => m.open(i)}>Review this check</ConsoleButton>
          </span>
        </>} />)}
    </ul>
    {m && m.active.length === 0 && <ConsoleEmpty as="p">{!m.a.forecast_available || forecastReadProblem(m.s, m.b.readState, !!m.b.pending)
      ? 'A complete spending estimate is unavailable. Review the estimate’s history and evidence in the overview; no overall Within plan conclusion is available.'
      : m.a.total ? 'Nothing new to review right now. Earlier checks remain available below.'
      : 'No issues detected in the available information. This is not a guarantee that every payment is recorded or that money is available to spend.'}</ConsoleEmpty>}
    {m && m.money.length > 0 && <>
      <p className="console-plan-note">These gaps still remain. Reviewed or snoozed does not mean resolved. Parent and category amounts can overlap, so do not add these together.</p>
      <ul className="console-rows console-budget-attention-rows" aria-label="Gaps that remain">
        {m.money.map(i => <ConsoleRow key={i.key} lead={{ look: quietLook }} name={i.label}
          meta={i.state === 'snoozed' ? `Show again ${formatDay(i.until)}` : 'Reviewed'} amount={amount(-i.gap_cents!)} />)}
      </ul>
    </>}
    {m && (m.all || m.a.total > m.shown.length) && <ConsoleButton variant="link" onClick={() => m.setAll(!m.all)}>{m.all ? 'Show priority check' : `See all ${m.a.total} budget checks`}</ConsoleButton>}
    {m && m.a.editable && m.shown.length > 0 && <p className="console-plan-note">Reminders don’t change your plan or resolve this check.</p>}
    {m && !m.a.editable && <p className="console-plan-note">Earlier and future checks are read-only. Reminder preferences are available for the budget currently in progress.</p>}
    {m?.selected && <AttentionReviewForm model={m} redacted={redacted} />}
    {m?.a.undo_operation_id && <ConsoleButton disabled={!m.editable || !!m.selected} onClick={m.undo}>Undo last review preference</ConsoleButton>}
  </ConsoleModule></div>
}
